import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildAlert,
  deliverAlerts,
  handleSubmit,
  parseContact,
  type ContactStore,
  type StoredMessage,
} from '../../../backend/supabase/functions/_shared/contact';
import { sendContactForm } from './contact';

// jsdom lacks this one. Deno and browsers have it, and fetch is replaced in these tests.
AbortSignal.timeout ??= () => new AbortController().signal;

const form = { name: ' Kari Nordmann ', email: 'kari@example.test', phone: '', message: 'Hei!\nEr løypa åpen?', turnstileToken: 'tok' };
const stored: StoredMessage = {
  id: 'id-1',
  created_at: '2026-12-29T10:05:00Z',
  name: 'Kari Nordmann',
  email: 'kari@example.test',
  phone: null,
  message: 'Hei!\nEr løypa åpen?',
};

/** In-memory copy of the table, with the same rule as claim_contact_alerts. */
function memoryStore(rows: StoredMessage[] = []) {
  const state = { rows, alerted: [] as string[], failed: {} as Record<string, string> };
  const store: ContactStore = {
    add: async (input) => {
      state.rows.push({ ...input, id: `id-${state.rows.length + 1}`, created_at: stored.created_at });
      return state.rows.at(-1)!.id;
    },
    claim: async (id) => state.rows.filter((r) => !state.alerted.includes(r.id) && (!id || r.id === id)),
    alerted: async (id) => void state.alerted.push(id),
    failed: async (id, error) => void (state.failed[id] = error),
  };
  return { state, store };
}

/** Answers Cloudflare and Resend by host, and records what was sent. */
function services(turnstile: () => Response, ...resend: (() => Response)[]) {
  const mails: { body: Record<string, unknown>; key: string }[] = [];
  const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).includes('challenges.cloudflare.com')) return turnstile();
    mails.push({
      body: JSON.parse(String(init!.body)),
      key: (init!.headers as Record<string, string>)['Idempotency-Key'],
    });
    return (resend.length > 1 ? resend.shift()! : resend[0])();
  });
  return { mails, fetcher: fetcher as unknown as typeof fetch };
}
const passed = () => Response.json({ success: true });
const accepted = () => Response.json({ id: 'mail' });

async function submit(body: unknown, opts: Partial<Parameters<typeof handleSubmit>[1]> & { fetcher: typeof fetch; store: ContactStore }) {
  const work: Promise<unknown>[] = [];
  const res = await handleSubmit(
    new Request('https://example.test/submit-contact', { method: 'POST', body: JSON.stringify(body) }),
    { turnstileSecret: 'secret', resendKey: 'key', background: (w) => void work.push(w), ...opts },
  );
  const answeredBeforeMail = res.status;
  await Promise.all(work);
  return { status: answeredBeforeMail, body: await res.json() };
}

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('contact form limits', () => {
  it('trims the fields and treats an empty phone as not given', () => {
    expect(parseContact(form)).toEqual({
      input: { name: 'Kari Nordmann', email: 'kari@example.test', phone: null, message: 'Hei!\nEr løypa åpen?' },
      token: 'tok',
    });
    expect(parseContact({ ...form, email: "k.o'brien+ski@example.co.uk" })).not.toBeNull();
  });

  it.each([
    ['no body', null],
    ['blank name', { ...form, name: '   ' }],
    ['long name', { ...form, name: 'x'.repeat(101) }],
    ['bad e-mail', { ...form, email: 'kari@example' }],
    ['two addresses', { ...form, email: 'a@b.no,c@d.no' }],
    ['line break in e-mail', { ...form, email: 'a@b.no\nBcc: c@d.no' }],
    ['long phone', { ...form, phone: '1'.repeat(31) }],
    ['blank message', { ...form, message: '' }],
    ['long message', { ...form, message: 'x'.repeat(2001) }],
    ['no robot check', { ...form, turnstileToken: '' }],
  ])('refuses %s', (_, body) => expect(parseContact(body)).toBeNull());
});

describe('submitting a message', () => {
  it('stores the message and sends one e-mail that can be answered directly', async () => {
    const { state, store } = memoryStore();
    const { mails, fetcher } = services(passed, accepted);
    expect(await submit(form, { store, fetcher })).toEqual({ status: 200, body: { ok: true } });
    expect(state.rows).toHaveLength(1);
    expect(state.alerted).toEqual(['id-1']);
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({
      key: 'contact-id-1',
      body: { to: ['skisenter@bjorli.no'], reply_to: 'kari@example.test', subject: 'Kontaktskjema: Kari Nordmann' },
    });
  });

  it.each([
    ['Resend is down', () => Response.json({}, { status: 500 }), 'key', /resend_500/],
    ['the key is missing', accepted, undefined, /RESEND_API_KEY/],
  ])('keeps the message and tells the visitor it was sent when %s', async (_, answer, resendKey, reason) => {
    const { state, store } = memoryStore();
    const { fetcher } = services(passed, answer);
    expect((await submit(form, { store, fetcher, resendKey })).status).toBe(200);
    expect(state.rows).toHaveLength(1);
    expect(state.alerted).toEqual([]);
    expect(state.failed['id-1']).toMatch(reason);

    const later = services(passed, accepted);
    await deliverAlerts(store, 'key', undefined, later.fetcher);
    await deliverAlerts(store, 'key', undefined, later.fetcher);
    expect(state.alerted).toEqual(['id-1']);
    expect(later.mails).toHaveLength(1);
  });

  it('stores nothing when the robot check fails', async () => {
    const { state, store } = memoryStore();
    const { mails, fetcher } = services(() => Response.json({ success: false, 'error-codes': ['timeout-or-duplicate'] }), accepted);
    expect(await submit(form, { store, fetcher })).toEqual({ status: 400, body: { ok: false, error: 'turnstile-failed' } });
    expect(state.rows).toEqual([]);
    expect(mails).toEqual([]);
  });

  it('does not blame the visitor when our own setup is wrong', async () => {
    const { store } = memoryStore();
    const wrongSecret = services(() => Response.json({ success: false, 'error-codes': ['invalid-input-secret'] }), accepted);
    expect((await submit(form, { store, fetcher: wrongSecret.fetcher })).body.error).toBe('turnstile-unavailable');
    expect((await submit(form, { store, fetcher: wrongSecret.fetcher, turnstileSecret: undefined })).body.error).toBe('not-configured');
  });

  it('reports a failure when the message could not be stored', async () => {
    const { store } = memoryStore();
    const { mails, fetcher } = services(passed, accepted);
    const broken = { ...store, add: async () => Promise.reject(new Error('db down')) };
    expect(await submit(form, { store: broken, fetcher })).toEqual({ status: 500, body: { ok: false, error: 'store-failed' } });
    expect(mails).toEqual([]);
  });

  it('answers the browser preflight and refuses other methods', async () => {
    const { store } = memoryStore();
    const deps = { store, turnstileSecret: 's', resendKey: 'k', background: () => {} };
    const preflight = await handleSubmit(new Request('https://example.test', { method: 'OPTIONS' }), deps);
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-headers')).toContain('content-type');
    expect((await handleSubmit(new Request('https://example.test'), deps)).status).toBe(405);
  });
});

describe('the e-mail', () => {
  it('shows Oslo time and never runs content from the visitor', () => {
    const mail = buildAlert({ ...stored, name: 'Kari\r\nBcc: x@y.no', message: '<img src=x onerror=alert(1)> & "hei"' });
    expect(mail.subject).toBe('Kontaktskjema: Kari Bcc: x@y.no');
    expect(mail.html).not.toContain('<img');
    expect(mail.html).toContain('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;hei&quot;');
    expect(mail.text).toMatch(/29\. desember 2026.*11:05/);
  });

  it('is sent without reply-to when Resend refuses the address', async () => {
    const { state, store } = memoryStore([{ ...stored, email: 'kåri@example.test' }]);
    const { mails, fetcher } = services(passed, () => Response.json({}, { status: 422 }), accepted);
    await deliverAlerts(store, 'key', undefined, fetcher);
    expect(state.alerted).toEqual(['id-1']);
    expect(mails[1].body).not.toHaveProperty('reply_to');
    expect(mails[1].body.text).toContain('kåri@example.test');
    expect(mails[1].key).not.toBe(mails[0].key);
  });
});

describe('site -> own backend', () => {
  const answer = (res: () => Promise<Response>) => vi.stubGlobal('fetch', vi.fn(res));

  it('tells sent, robot check and failure apart', async () => {
    answer(async () => Response.json({ ok: true }));
    expect(await sendContactForm({ ...form, phone: null })).toBe('sent');
    answer(async () => Response.json({ ok: false, error: 'turnstile-failed' }, { status: 400 }));
    expect(await sendContactForm({ ...form, phone: null })).toBe('robot-check');
    answer(async () => Response.json({ ok: false, error: 'store-failed' }, { status: 500 }));
    expect(await sendContactForm({ ...form, phone: null })).toBe('failed');
    answer(async () => new Response('<html>', { status: 502 }));
    expect(await sendContactForm({ ...form, phone: null })).toBe('failed');
    answer(async () => Promise.reject(new TypeError('offline')));
    expect(await sendContactForm({ ...form, phone: null })).toBe('failed');
  });
});

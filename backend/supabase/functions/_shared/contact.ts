// The contact form: checks, storage order and the e-mail alert.
// No Deno or npm imports, so the tests in src/lib/backend run the same code.

export const ALERT_TO = 'skisenter@bjorli.no';
export const ALERT_FROM = 'Bjorli.no <varsling@bjorli.no>';

export interface ContactInput {
  name: string;
  email: string;
  phone: string | null;
  message: string;
}

export interface StoredMessage extends ContactInput {
  id: string;
  created_at: string;
}

export interface ContactStore {
  add(input: ContactInput): Promise<string>;
  /** Reserves messages without an alert: one by id, or all that are waiting. */
  claim(id?: string): Promise<StoredMessage[]>;
  alerted(id: string): Promise<void>;
  failed(id: string, error: string): Promise<void>;
}

const text = (value: unknown, min: number, max: number): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null;
};

/** The same limits as the form on the site. Null when something is wrong. */
export function parseContact(body: unknown): { input: ContactInput; token: string } | null {
  if (typeof body !== 'object' || body === null) return null;
  const b = body as Record<string, unknown>;
  const name = text(b.name, 1, 100);
  const email = text(b.email, 3, 255);
  const message = text(b.message, 1, 2000);
  const phone = b.phone === undefined || b.phone === null ? '' : text(b.phone, 0, 30);
  const token = text(b.turnstileToken, 1, 4096);
  if (!name || !email || !message || phone === null || !token) return null;
  if (!/^[^\s@<>",;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(email)) return null;
  return { input: { name, email, phone: phone || null, message }, token };
}

/** Asks Cloudflare whether the visitor passed the robot check. */
export async function checkTurnstile(
  token: string,
  secret: string,
  ip: string | null,
  fetcher: typeof fetch = fetch,
): Promise<'passed' | 'failed' | 'unavailable'> {
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set('remoteip', ip);
  try {
    const res = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(10_000),
    });
    const data = await res.json();
    if (data?.success === true) return 'passed';
    const codes: string[] = data?.['error-codes'] ?? [];
    // A wrong secret is our mistake, not the visitor's.
    if (!res.ok || codes.some((c) => c.endsWith('-input-secret') || c === 'internal-error')) {
      console.error(`turnstile check unavailable: ${res.status} ${codes.join(' ')}`);
      return 'unavailable';
    }
    return 'failed';
  } catch {
    console.error('turnstile check unreachable');
    return 'unavailable';
  }
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function buildAlert(m: StoredMessage) {
  const when = new Intl.DateTimeFormat('nb-NO', {
    timeZone: 'Europe/Oslo',
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(m.created_at));
  const rows: [string, string][] = [
    ['Navn', m.name],
    ['E-post', m.email],
    ['Telefon', m.phone ?? 'Ikke oppgitt'],
    ['Sendt', when],
  ];
  const footer = 'Sendt fra kontaktskjemaet på bjorli.no. Svar på denne e-posten, så går svaret til avsenderen.';
  return {
    from: ALERT_FROM,
    to: [ALERT_TO],
    reply_to: m.email,
    subject: `Kontaktskjema: ${m.name.replace(/\s+/g, ' ')}`,
    text: `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${m.message}\n\n${footer}\n`,
    html: [
      '<div style="font-family:sans-serif;max-width:600px;font-size:15px;color:#1a1a1a">',
      '<table style="border-collapse:collapse">',
      ...rows.map(
        ([k, v]) => `<tr><td style="padding:3px 16px 3px 0;color:#555">${k}</td><td style="padding:3px 0">${escapeHtml(v)}</td></tr>`,
      ),
      '</table>',
      `<p style="white-space:pre-wrap;margin:20px 0;padding:16px;background:#f3f5f8;border-radius:6px">${escapeHtml(m.message)}</p>`,
      `<p style="color:#666;font-size:13px">${footer}</p>`,
      '</div>',
    ].join(''),
  };
}

/** Sends one alert. Returns the reason when it was not accepted. */
export async function sendAlert(
  m: StoredMessage,
  apiKey: string | undefined,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  if (!apiKey) return 'RESEND_API_KEY is not configured';
  const post = (body: unknown, key: string) =>
    fetcher('https://api.resend.com/emails', {
      method: 'POST',
      // Resend ignores a repeated key for 24 hours, so a retry cannot give two e-mails.
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  try {
    const alert = buildAlert(m);
    let res = await post(alert, `contact-${m.id}`);
    if (res.status === 422) {
      // An unusual sender address can be refused as reply-to. It is still shown in the text.
      const { reply_to: _, ...withoutReply } = alert;
      res = await post(withoutReply, `contact-${m.id}-no-reply`);
    }
    return res.ok ? null : `resend_${res.status}: ${(await res.text()).slice(0, 200)}`;
  } catch {
    return 'resend_unreachable';
  }
}

/** Sends the alerts that are waiting, or only the one for `id`. */
export async function deliverAlerts(
  store: ContactStore,
  apiKey: string | undefined,
  id?: string,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  for (const m of await store.claim(id)) {
    const error = await sendAlert(m, apiKey, fetcher);
    if (error) {
      console.error(`contact alert ${m.id} failed: ${error}`);
      await store.failed(m.id, error);
    } else {
      await store.alerted(m.id);
    }
  }
}

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const reply = (status: number, error?: string) =>
  new Response(JSON.stringify(error ? { ok: false, error } : { ok: true }), { status, headers });

export interface SubmitDeps {
  store: ContactStore;
  turnstileSecret: string | undefined;
  resendKey: string | undefined;
  /** Keeps the function alive for work after the visitor has got the answer. */
  background(work: Promise<unknown>): void;
  fetcher?: typeof fetch;
}

/** The message is stored first. The visitor never waits for, or loses it to, the e-mail. */
export async function handleSubmit(req: Request, deps: SubmitDeps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return reply(405, 'method-not-allowed');
  if (!deps.turnstileSecret) {
    console.error('TURNSTILE_SECRET_KEY is not configured');
    return reply(503, 'not-configured');
  }

  const parsed = parseContact(await req.json().catch(() => null));
  if (!parsed) return reply(400, 'validation');

  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
  const check = await checkTurnstile(parsed.token, deps.turnstileSecret, ip, deps.fetcher);
  if (check === 'failed') return reply(400, 'turnstile-failed');
  if (check === 'unavailable') return reply(503, 'turnstile-unavailable');

  let id: string;
  try {
    id = await deps.store.add(parsed.input);
  } catch (e) {
    console.error(`contact message not stored: ${e instanceof Error ? e.message : e}`);
    return reply(500, 'store-failed');
  }
  deps.background(
    deliverAlerts(deps.store, deps.resendKey, id, deps.fetcher).catch((e) =>
      console.error(`contact alert ${id} will be retried: ${e instanceof Error ? e.message : e}`),
    ),
  );
  return reply(200);
}

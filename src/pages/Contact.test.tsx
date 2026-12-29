import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { functionUrl } from '@/lib/backend/config';

const mocks = vi.hoisted(() => ({ toast: vi.fn(), track: vi.fn(), verify: (_: string) => {} }));
vi.hoisted(() => vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key'));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/lib/analytics', () => ({ trackContactSubmit: mocks.track, trackPhoneClick: vi.fn(), trackEmailClick: vi.fn() }));
vi.mock('@/components/PageHero', () => ({ default: () => null }));
vi.mock('@/components/Turnstile', async () => {
  const { forwardRef } = await import('react');
  return {
    default: forwardRef(({ onVerify }: { onVerify: (t: string) => void }, _ref) => {
      mocks.verify = onVerify;
      return null;
    }),
  };
});
vi.mock('framer-motion', async () => {
  const { createElement } = await import('react');
  const plain = (tag: string) => ({ initial: _i, whileInView: _w, viewport: _v, ...rest }: Record<string, unknown>) => createElement(tag, rest);
  return { motion: { div: plain('div'), form: plain('form') } };
});
vi.mock('@/i18n/LanguageContext', async () => {
  const { translations } = (await import('@/i18n/legacyTranslations')) as unknown as { translations: Record<string, unknown> };
  return { useLanguage: () => ({ t: translations.no, d: { footer: { address: 'Bjorli' } } }) };
});

import Contact from './Contact';

const NOW = Date.parse('2026-12-29T10:00:00Z');
const field = (id: string) => document.getElementById(id) as HTMLInputElement;

async function fillAndSend() {
  const { container } = render(<Contact />);
  fireEvent.change(field('name'), { target: { value: 'Kari' } });
  fireEvent.change(field('email'), { target: { value: 'kari@example.test' } });
  fireEvent.change(field('message'), { target: { value: 'Hei' } });
  act(() => mocks.verify('tok'));
  vi.spyOn(Date, 'now').mockReturnValue(NOW + 5000);
  await act(async () => void fireEvent.submit(container.querySelector('form')!));
  await waitFor(() => expect(mocks.toast).toHaveBeenCalledTimes(1));
  return mocks.toast.mock.calls[0][0].title;
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.spyOn(Date, 'now').mockReturnValue(NOW);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('contact page', () => {
  it('sends the form to the own backend and clears it', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await fillAndSend()).toBe('Melding sendt!');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(functionUrl('submit-contact'));
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({
      name: 'Kari', email: 'kari@example.test', phone: null, message: 'Hei', turnstileToken: 'tok',
    });
    expect(field('message').value).toBe('');
    expect(mocks.track).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('...')).toBeNull();
  });

  it.each([
    ['turnstile-failed', 400, 'Vi kunne ikke bekrefte at innsendingen er ekte. Prøv igjen.'],
    ['store-failed', 500, 'Feil'],
  ])('keeps the text and explains the problem on %s', async (error, status, title) => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: false, error }, { status })));
    expect(await fillAndSend()).toBe(title);
    expect(field('message').value).toBe('Hei');
    expect(mocks.track).not.toHaveBeenCalled();
  });
});

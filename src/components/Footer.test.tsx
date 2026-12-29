import { act, cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from '@/i18n/LanguageContext';
import Footer from './Footer';

const CONTACT = {
  no: ['/', '/kontakt/', 'Kontakt', 'Send melding'],
  en: ['/en/', '/en/contact/', 'Contact', 'Send message'],
  de: ['/de/', '/de/kontakt/', 'Kontakt', 'Nachricht senden'],
  nl: ['/nl/', '/nl/contact/', 'Contact', 'Verstuur bericht'],
  da: ['/da/', '/da/kontakt/', 'Kontakt', 'Send besked'],
  sv: ['/sv/', '/sv/kontakt/', 'Kontakt', 'Skicka meddelande'],
} as const;

afterEach(cleanup);

describe('contact column', () => {
  it.each(Object.entries(CONTACT))('%s links to its own contact page', async (_locale, [url, href, heading, label]) => {
    window.history.replaceState({}, '', url);
    await act(async () => void render(
      <MemoryRouter initialEntries={[url]}>
        <LanguageProvider><Footer /></LanguageProvider>
      </MemoryRouter>,
    ));
    const column = screen.getByRole('heading', { name: heading }).parentElement!;
    expect(within(column).getByRole('link', { name: label }).getAttribute('href')).toBe(href);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { dictionaries } from '@/i18n/translations';
import { normalizeFnuggPost } from '@/lib/integrations/fnugg';
import LiveAlertBanner from './LiveAlertBanner';

const mocks = vi.hoisted(() => ({ post: null as unknown, alerts: [] as unknown[] }));
vi.mock('@/hooks/useBjorliFnuggPosts', () => ({
  useBjorliFnuggPosts: () => ({ latest: mocks.post, hasLoaded: true, state: 'success' }),
}));
vi.mock('@/i18n/LanguageContext', async () => {
  const { dictionaries: dict } = await import('@/i18n/translations');
  return { useLanguage: () => ({ locale: 'no', d: dict.no }) };
});
vi.mock('@/i18n/useLocalizedPath', () => ({ useLocalizedPath: () => (path: string) => path }));
vi.mock('@/lib/cms', () => ({ getAlerts: async () => mocks.alerts }));
vi.mock('@/integrations/supabase/lazy', () => ({
  loadSupabase: async () => ({
    channel: () => ({
      on: () => ({ subscribe: () => ({}) }),
    }),
    removeChannel: () => {},
  }),
}));

const sourceUrl = 'https://fnugg.no/bjorli/';
const movie = 'https://fnugg.no/content/uploads/sites/177/2026/12/IMG_2294.mov';
const live = dictionaries.no.live;
async function showPost(video: unknown, image?: string) {
  mocks.post = normalizeFnuggPost({
    _id: '177_2390', _source: {
      site_id: 177, id: 2390, title: 'Dagens melding', description: 'Viktig driftsinformasjon.', video,
      images: image ? { image_full: image } : undefined,
    },
  });
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <LiveAlertBanner fallback={{ message: 'Fallback' }} />
    </MemoryRouter>);
  });
  return view;
}

afterEach(() => { cleanup(); mocks.alerts = []; mocks.post = null; vi.restoreAllMocks(); });

describe('LiveAlertBanner media', () => {
  it('renders video and full existing post text, with explicit Fnugg attribution', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const { container } = await showPost(movie);
    expect(screen.getByText('Viktig driftsinformasjon.')).toBeInTheDocument();
    expect(container.querySelector('video')).toBeNull();
    expect(screen.getByRole('link', { name: /Kilde: Fnugg/ })).toHaveAttribute('href', sourceUrl);
    fireEvent.click(screen.getByRole('button', { name: live.videoPlay }));
    expect(container.querySelector('video')).toHaveAttribute('src', movie);
    fireEvent.error(container.querySelector('video')!);
    expect(screen.getByText('Viktig driftsinformasjon.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: live.videoOnFnugg })).toHaveAttribute('href', sourceUrl);
    expect(screen.getByText('Dagens melding')).toBeInTheDocument();
  });

  it('preserves image-only posts without inserting a video button', async () => {
    const photo = 'https://fnugg.no/content/uploads/sites/177/2026/12/photo.jpg';
    const { container } = await showPost(null, photo);
    expect(screen.getByRole('img')).toHaveAttribute('src', photo);
    expect(container.querySelector('video')).toBeNull();
    expect(screen.queryByRole('button', { name: live.videoPlay })).toBeNull();
  });

  it('links to Fnugg rather than embedding an unrecognized provider', async () => {
    const { container } = await showPost({ url: 'https://www.youtube.com/watch?v=example', provider: 'youtube' });
    expect(screen.getByRole('link', { name: live.videoOnFnugg })).toHaveAttribute('href', sourceUrl);
    expect(container.querySelector('iframe,video')).toBeNull();
  });

  it('does not override a critical CMS alert', async () => {
    mocks.alerts = [{ level: 'critical', message: 'Driftsstans' }];
    await showPost(movie);
    await screen.findByText('Driftsstans');
    expect(screen.queryByRole('button', { name: live.videoPlay })).toBeNull();
    expect(screen.queryByText('Viktig driftsinformasjon.')).toBeNull();
  });
});

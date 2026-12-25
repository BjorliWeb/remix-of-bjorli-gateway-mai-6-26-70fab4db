import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import FnuggPostVideoPlayer from './FnuggPostVideoPlayer';
import { dictionaries } from '@/i18n/translations';

const src = 'https://fnugg.no/content/uploads/sites/177/2026/12/IMG_2294.mov';
const sourceUrl = 'https://fnugg.no/bjorli/';
const live = dictionaries.no.live;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('FnuggPostVideoPlayer', () => {
  it('does not mount a media element until a guest clicks Play', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const { container } = render(<FnuggPostVideoPlayer src={src} live={live} sourceUrl={sourceUrl} />);
    expect(container.querySelector('video')).toBeNull();
    expect(play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: live.videoPlay }));
    const video = container.querySelector('video')!;
    expect(video).toHaveAttribute('src', src);
    expect(video).toHaveAttribute('controls');
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('preload', 'none');
    expect(video).not.toHaveAttribute('autoplay');
    expect(play).toHaveBeenCalledTimes(1);
    expect(video).toHaveFocus();
  });

  it('offers the original source if decoding or loading fails', () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const { container } = render(<FnuggPostVideoPlayer src={src} live={live} sourceUrl={sourceUrl} />);
    fireEvent.click(screen.getByRole('button', { name: live.videoPlay }));
    fireEvent.error(container.querySelector('video')!);
    expect(screen.getByRole('status')).toHaveTextContent(live.videoUnavailable);
    expect(screen.getByRole('link', { name: live.videoOnFnugg })).toHaveAttribute('href', sourceUrl);
    expect(screen.getByRole('link', { name: live.videoOnFnugg })).toHaveFocus();
    expect(container.querySelector('video')).toBeNull();
  });

  it('retains native controls if browser rejects play()', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('Not allowed', 'NotAllowedError'));
    const { container } = render(<FnuggPostVideoPlayer src={src} live={live} sourceUrl={sourceUrl} />);
    fireEvent.click(screen.getByRole('button', { name: live.videoPlay }));
    await Promise.resolve();
    expect(play).toHaveBeenCalledOnce();
    expect(container.querySelector('video')).toHaveAttribute('controls');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it.each(['no', 'en', 'de', 'nl', 'da', 'sv'] as const)('provides localized labels for %s', (locale) => {
    const labels = dictionaries[locale].live;
    const { container } = render(<FnuggPostVideoPlayer src={src} live={labels} sourceUrl={sourceUrl} />);
    expect(screen.getByRole('button', { name: labels.videoPlay })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: labels.videoOnFnugg })).toBeInTheDocument();
    expect(container.querySelector('video')).toBeNull();
  });
});

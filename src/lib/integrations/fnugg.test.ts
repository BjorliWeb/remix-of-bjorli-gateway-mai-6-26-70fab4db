import { describe, expect, it } from 'vitest';
import { normalizeFnuggPost } from './fnugg';

const post = (description: string) =>
  normalizeFnuggPost({ _id: '177_1', _source: { site_id: 177, title: 'Høst', description } } as never);

describe('fnugg post text', () => {
  it('rejoins a word split after its first letter', () => {
    expect(post('kommer. H\r\n\r\nøstfargene er fine')?.descriptionText).toBe('kommer. Høstfargene er fine');
  });
  it('keeps real paragraphs', () => {
    expect(post('<p>Første avsnitt.</p><p>Andre avsnitt.</p>')?.descriptionText).toBe('Første avsnitt.\nAndre avsnitt.');
  });
});

describe('Fnugg video normalization', () => {
  const mov = 'https://fnugg.no/content/uploads/sites/177/2026/12/IMG_2294.mov';
  function normalize(video: unknown) {
    return normalizeFnuggPost({
      _id: '177_2390',
      _source: {
        site_id: '177', id: 2390, title: 'Dagens melding', description: 'Tekst beholdes.',
        video,
      },
    });
  }

  it('keeps the live 25 December MOV URL and post text', () => {
    expect(normalize(mov)).toMatchObject({
      video: { kind: 'direct', url: mov }, descriptionText: 'Tekst beholdes.',
    });
  });

  it('supports Fnugg-hosted MP4 and a same-origin URL object', () => {
    const url = 'https://fnugg.no/content/uploads/sites/177/2026/12/clip.mp4';
    expect(normalize({ url })?.video).toEqual({ kind: 'direct', url });
  });

  it('leaves hosted providers and unknown HTTPS files as source-page links', () => {
    expect(normalize({ url: 'https://www.youtube.com/watch?v=example', provider: 'youtube' })?.video)
      .toEqual({ kind: 'source-link' });
    expect(normalize('https://example.org/clip.mp4')?.video).toEqual({ kind: 'source-link' });
    expect(normalize('https://fnugg.no/content/uploads/sites/41/clip.mp4')?.video)
      .toEqual({ kind: 'source-link' });
  });

  it.each([null, undefined, '', {}, { url: 123 }, 'javascript:alert(1)', 'http://fnugg.no/a.mov', 'https://user@fnugg.no/content/uploads/sites/177/clip.mov'])(
    'ignores missing, malformed or insecure video metadata (%s)', (video) => {
      expect(normalize(video)?.video).toBeNull();
    },
  );
});

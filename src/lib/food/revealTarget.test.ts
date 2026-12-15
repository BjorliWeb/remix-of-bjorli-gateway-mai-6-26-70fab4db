import { afterEach, describe, expect, it, vi } from 'vitest';
import { revealQuickTarget } from './revealTarget';

const rect = (top: number, height: number) => ({ top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) });

afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });

describe('shortcut buttons move scroll and keyboard focus', () => {
  function page() {
    document.body.innerHTML = `
      <nav style="position:fixed" id="nav"></nav>
      <section data-quick-section="pdf" id="pdf"><h3>Meny-PDF</h3><a href="/x">Åpne publisert meny</a><button data-quick-focus id="upload">Last opp ny meny</button></section>
      <section data-quick-section="hours" id="hours"><h3>Faste åpningstider</h3><input id="first" /></section>
      <div data-sticky-actions style="position:sticky" id="bar"></div>`;
    vi.spyOn(document.getElementById('nav')!, 'getBoundingClientRect').mockReturnValue(rect(0, 72) as DOMRect);
    vi.spyOn(document.getElementById('bar')!, 'getBoundingClientRect').mockReturnValue(rect(700, 64) as DOMRect);
    vi.spyOn(document.getElementById('pdf')!, 'getBoundingClientRect').mockReturnValue(rect(900, 200) as DOMRect);
    vi.spyOn(document.getElementById('upload')!, 'getBoundingClientRect').mockReturnValue(rect(980, 40) as DOMRect);
    vi.spyOn(document.getElementById('hours')!, 'getBoundingClientRect').mockReturnValue(rect(1500, 300) as DOMRect);
    vi.spyOn(document.getElementById('first')!, 'getBoundingClientRect').mockReturnValue(rect(1550, 40) as DOMRect);
    Object.defineProperty(window, 'scrollY', { value: 100, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    return vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  }

  it('places the section below the fixed navigation and focuses the preferred control', () => {
    const scroll = page();
    const focused = revealQuickTarget('pdf');
    expect(focused?.id).toBe('upload');
    expect(document.activeElement?.id).toBe('upload');
    // 900 + 100 (scrollY) - 72 (nav) - 16 (gap)
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 912 }));
  });

  it('accounts for the site navigation that floats below the top edge (top-4 on bjorli.no)', () => {
    const scroll = page();
    vi.spyOn(document.getElementById('nav')!, 'getBoundingClientRect').mockReturnValue(rect(16, 66) as DOMRect);
    revealQuickTarget('pdf');
    // 900 + 100 - 82 (nav bottom) - 16
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 902 }));
  });

  it('falls back to the first field and works again when called twice (same venue and tab)', () => {
    const scroll = page();
    revealQuickTarget('hours');
    (document.activeElement as HTMLElement).blur();
    revealQuickTarget('hours');
    expect(document.activeElement?.id).toBe('first');
    expect(scroll).toHaveBeenCalledTimes(2);
  });

  it('jumps without smooth scrolling when reduced motion is requested', () => {
    const scroll = page();
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    revealQuickTarget('pdf');
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'auto' }));
  });

  it('returns null while the area is not rendered so the caller can retry', () => {
    page();
    expect(revealQuickTarget('menu')).toBeNull();
  });
});

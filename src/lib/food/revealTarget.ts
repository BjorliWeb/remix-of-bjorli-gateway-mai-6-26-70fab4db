/**
 * Moves the page and keyboard focus to an editing area after a shortcut button
 * («Rediger åpningstider», «Rediger meny», «Oppdater meny-PDF», «Forhåndsvis»,
 * «Legg til bilde»). Works the same when the venue and tab are already open.
 *
 * The section's top edge is placed just below the fixed site navigation, so no
 * heading or field hides behind it, and the sticky action bar at the bottom
 * never covers the focused element. Reduced motion jumps instead of scrolling.
 */
export type QuickTarget = 'hours' | 'menu' | 'pdf' | 'preview' | 'image';

const FOCUSABLE = 'input:not([type=hidden]):not([tabindex="-1"]), select, textarea, button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
const GAP = 16;

export function fixedTopOffset(doc: Document = document): number {
  let bottom = 0;
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>('nav, header'))) {
    const style = doc.defaultView?.getComputedStyle(el);
    if (style?.position === 'fixed' || style?.position === 'sticky') {
      const rect = el.getBoundingClientRect();
      // The site navigation floats a little below the top edge (top-4), so accept
      // any fixed bar that starts near the top and does not cover half the screen.
      const viewport = doc.defaultView?.innerHeight ?? 0;
      if (rect.top < 64 && rect.bottom > 0 && rect.height < viewport / 2 && rect.bottom > bottom) bottom = rect.bottom;
    }
  }
  return bottom;
}

function stickyBottomOffset(doc: Document): number {
  const bar = doc.querySelector<HTMLElement>('[data-sticky-actions]');
  if (!bar) return 0;
  const style = doc.defaultView?.getComputedStyle(bar);
  return style?.position === 'sticky' ? bar.getBoundingClientRect().height : 0;
}

/** Returns the focused element, or null when the area is not rendered yet (caller retries next frame). */
export function revealQuickTarget(target: QuickTarget, doc: Document = document): HTMLElement | null {
  const section = doc.querySelector<HTMLElement>(`[data-quick-section="${target}"]`);
  if (!section) return null;
  const focus = section.querySelector<HTMLElement>('[data-quick-focus]') ?? section.querySelector<HTMLElement>(FOCUSABLE) ?? section;
  const win = doc.defaultView ?? window;
  const reduce = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const top = fixedTopOffset(doc);
  let y = section.getBoundingClientRect().top + win.scrollY - top - GAP;
  // Keep the focused control itself above the sticky action bar.
  const focusBottom = focus.getBoundingClientRect().bottom + win.scrollY;
  const visibleBottom = y + win.innerHeight - top - stickyBottomOffset(doc) - GAP;
  if (focusBottom > visibleBottom) y += focusBottom - visibleBottom;
  win.scrollTo({ top: Math.max(0, y), behavior: reduce ? 'auto' : 'smooth' });
  if (!focus.hasAttribute('tabindex') && !focus.matches(FOCUSABLE)) focus.setAttribute('tabindex', '-1');
  focus.focus({ preventScroll: true });
  return focus;
}

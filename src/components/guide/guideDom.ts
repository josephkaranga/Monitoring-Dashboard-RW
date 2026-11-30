// ============================================================
// Virtual Guide: finding anchors on screen and placing the tooltip.
// Screens mark guide anchors with data-guide="name". When the same
// anchor exists twice (desktop and mobile menus), the visible one wins.
// ============================================================

export const SIDEBAR_EVENT = 'nbsap:guide-sidebar';

/** Ask the layout to open or close the mobile side menu. */
export function setGuideSidebar(open: boolean) {
  window.dispatchEvent(new CustomEvent(SIDEBAR_EVENT, { detail: { open } }));
}

export function isVisible(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  // Off to the side (e.g. the closed mobile menu); elements below the fold still count.
  if (r.right <= 0 || r.left >= window.innerWidth) return false;
  const style = window.getComputedStyle(el);
  return style.visibility !== 'hidden' && style.display !== 'none';
}

export function findTarget(anchor: string): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-guide="${anchor}"]`));
  return all.find(isVisible) ?? null;
}

export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface Placement {
  top: number;
  left: number;
  side: 'below' | 'above' | 'right' | 'left' | 'center';
}

const GAP = 14;
const MARGIN = 12;

/**
 * Where to put a tooltip of `size` next to `target` inside a viewport of
 * `vw` × `vh`: below if it fits, else above, else beside, else centred.
 * The result always stays inside the viewport.
 */
export function placeTooltip(
  target: Box | null,
  size: { width: number; height: number },
  vw: number,
  vh: number
): Placement {
  const clampX = (x: number) =>
    Math.min(Math.max(x, MARGIN), Math.max(MARGIN, vw - size.width - MARGIN));
  const clampY = (y: number) =>
    Math.min(Math.max(y, MARGIN), Math.max(MARGIN, vh - size.height - MARGIN));
  const centred: Placement = {
    top: clampY((vh - size.height) / 2),
    left: clampX((vw - size.width) / 2),
    side: 'center',
  };
  if (!target) return centred;

  const midX = target.left + target.width / 2 - size.width / 2;
  const midY = target.top + target.height / 2 - size.height / 2;
  const below = target.top + target.height + GAP;
  const above = target.top - GAP - size.height;
  const right = target.left + target.width + GAP;
  const left = target.left - GAP - size.width;

  if (below + size.height <= vh - MARGIN) return { top: below, left: clampX(midX), side: 'below' };
  if (above >= MARGIN) return { top: above, left: clampX(midX), side: 'above' };
  if (right + size.width <= vw - MARGIN) return { top: clampY(midY), left: right, side: 'right' };
  if (left >= MARGIN) return { top: clampY(midY), left, side: 'left' };
  return centred;
}

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

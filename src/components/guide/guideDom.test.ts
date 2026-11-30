import { describe, it, expect, afterEach, vi } from 'vitest';
import { findTarget, placeTooltip } from './guideDom';

const size = { width: 300, height: 200 };

describe('placeTooltip', () => {
  it('goes below the element when it fits', () => {
    const p = placeTooltip({ top: 100, left: 100, width: 200, height: 40 }, size, 1280, 800);
    expect(p.side).toBe('below');
    expect(p.top).toBe(154);
    expect(p.left).toBe(100 + 100 - 150);
  });

  it('goes above when there is no room below', () => {
    const p = placeTooltip({ top: 600, left: 100, width: 200, height: 150 }, size, 1280, 800);
    expect(p.side).toBe('above');
    expect(p.top).toBe(600 - 14 - 200);
  });

  it('goes beside a tall element', () => {
    const p = placeTooltip({ top: 20, left: 20, width: 300, height: 760 }, size, 1280, 800);
    expect(p.side).toBe('right');
  });

  it('centres when nothing fits, and without a target', () => {
    expect(placeTooltip({ top: 0, left: 0, width: 1280, height: 800 }, size, 1280, 800).side).toBe(
      'center'
    );
    expect(placeTooltip(null, size, 1280, 800)).toEqual({ top: 300, left: 490, side: 'center' });
  });

  it('never leaves the screen', () => {
    for (const left of [-50, 0, 600, 1250]) {
      const p = placeTooltip({ top: 100, left, width: 60, height: 30 }, size, 1280, 800);
      expect(p.left).toBeGreaterThanOrEqual(12);
      expect(p.left + size.width).toBeLessThanOrEqual(1280 - 12);
    }
  });
});

describe('findTarget', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('returns the visible copy of an anchor and skips hidden or off-screen ones', () => {
    document.body.innerHTML = `
      <nav data-guide="sidebar" id="hidden"></nav>
      <nav data-guide="sidebar" id="offscreen"></nav>
      <nav data-guide="sidebar" id="shown"></nav>`;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element
    ) {
      const r = (l: number, w: number) =>
        ({ top: 0, left: l, right: l + w, bottom: 50, width: w, height: 50 }) as DOMRect;
      if (this.id === 'hidden') return r(0, 0);
      if (this.id === 'offscreen') return r(-248, 248);
      return r(0, 248);
    });
    expect(findTarget('sidebar')?.id).toBe('shown');
    expect(findTarget('nothing')).toBeNull();
  });
});

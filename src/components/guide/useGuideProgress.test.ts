import { describe, it, expect, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  parseProgress,
  storageKey,
  tourStatus,
  useGuideProgress,
  EMPTY_PROGRESS,
} from './useGuideProgress';

beforeEach(() => localStorage.clear());

describe('parseProgress', () => {
  it('falls back to empty progress for missing or malformed data', () => {
    expect(parseProgress(null)).toEqual(EMPTY_PROGRESS);
    expect(parseProgress('not json')).toEqual(EMPTY_PROGRESS);
    expect(parseProgress('{"completed":{"a":"x"},"active":{"tourId":1,"step":-2}}')).toEqual(
      EMPTY_PROGRESS
    );
  });

  it('keeps valid values', () => {
    const p = parseProgress(
      JSON.stringify({
        completed: { map: 1 },
        active: { tourId: 'dashboard', step: 3 },
        welcomeSeen: true,
      })
    );
    expect(p).toEqual({
      completed: { map: 1 },
      active: { tourId: 'dashboard', step: 3 },
      welcomeSeen: true,
    });
  });
});

describe('tourStatus', () => {
  const p = {
    completed: { map: 1, dashboard: 1 },
    active: { tourId: 'reports', step: 1 },
    welcomeSeen: true,
  };
  it('reports new, in progress, done and updated', () => {
    expect(tourStatus(p, 'getting-started', 1)).toBe('new');
    expect(tourStatus(p, 'reports', 1)).toBe('in-progress');
    expect(tourStatus(p, 'map', 1)).toBe('done');
    expect(tourStatus(p, 'dashboard', 2)).toBe('updated');
  });
});

describe('useGuideProgress', () => {
  it('saves start, step, completion and end per user', () => {
    const { result } = renderHook(() => useGuideProgress('u1'));
    act(() => result.current.start('dashboard'));
    act(() => result.current.setStep(4));
    expect(result.current.progress.active).toEqual({ tourId: 'dashboard', step: 4 });
    expect(result.current.progress.welcomeSeen).toBe(true);

    // Survives a reload (offline: nothing but the browser is needed).
    const again = renderHook(() => useGuideProgress('u1'));
    expect(again.result.current.progress.active).toEqual({ tourId: 'dashboard', step: 4 });

    act(() => result.current.complete('dashboard', 1));
    expect(result.current.progress.active).toBeNull();
    expect(result.current.progress.completed).toEqual({ dashboard: 1 });

    act(() => result.current.start('map', 2));
    act(() => result.current.end());
    expect(result.current.progress.active).toBeNull();
    expect(result.current.progress.completed).toEqual({ dashboard: 1 });
  });

  it('keeps users apart', () => {
    const a = renderHook(() => useGuideProgress('a'));
    act(() => a.result.current.complete('map', 1));
    const b = renderHook(() => useGuideProgress('b'));
    expect(b.result.current.progress.completed).toEqual({});
    expect(localStorage.getItem(storageKey('a'))).toContain('map');
  });

  it('follows changes made in another tab', () => {
    const { result } = renderHook(() => useGuideProgress('u1'));
    const value = JSON.stringify({ completed: { reports: 1 }, active: null, welcomeSeen: true });
    act(() => {
      localStorage.setItem(storageKey('u1'), value);
      window.dispatchEvent(new StorageEvent('storage', { key: storageKey('u1'), newValue: value }));
    });
    expect(result.current.progress.completed).toEqual({ reports: 1 });
  });

  it('works without a user (nothing stored)', () => {
    const { result } = renderHook(() => useGuideProgress(null));
    act(() => result.current.start('map'));
    expect(result.current.progress.active).toEqual({ tourId: 'map', step: 0 });
    expect(localStorage.length).toBe(0);
  });
});

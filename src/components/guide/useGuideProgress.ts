// ============================================================
// Virtual Guide progress: which tours are finished, which one is in
// progress and at which step, and whether the welcome card was seen.
//
// Kept in the browser per user, so it works offline and needs no new
// table; other open tabs follow along through the storage event.
// Progress is stored by tour and step id, so changing the language never
// resets it.
// ============================================================

import { useCallback, useEffect, useState } from 'react';

export interface ActiveTour {
  tourId: string;
  step: number;
}

export interface GuideProgress {
  /** tourId → version of the tour when it was finished. */
  completed: Record<string, number>;
  active: ActiveTour | null;
  welcomeSeen: boolean;
}

export const EMPTY_PROGRESS: GuideProgress = { completed: {}, active: null, welcomeSeen: false };

export function storageKey(userId: string): string {
  return `nbsap.guide.v1.${userId}`;
}

/** Parse stored progress, ignoring anything malformed. */
export function parseProgress(raw: string | null): GuideProgress {
  if (!raw) return { ...EMPTY_PROGRESS };
  try {
    const v = JSON.parse(raw) as Partial<GuideProgress>;
    const completed: Record<string, number> = {};
    if (v.completed && typeof v.completed === 'object') {
      for (const [k, n] of Object.entries(v.completed)) {
        if (typeof n === 'number' && Number.isFinite(n)) completed[k] = n;
      }
    }
    const a = v.active;
    const active =
      a && typeof a.tourId === 'string' && Number.isInteger(a.step) && a.step >= 0
        ? { tourId: a.tourId, step: a.step }
        : null;
    return { completed, active, welcomeSeen: v.welcomeSeen === true };
  } catch {
    return { ...EMPTY_PROGRESS };
  }
}

function read(userId: string | null | undefined): GuideProgress {
  if (!userId) return { ...EMPTY_PROGRESS };
  try {
    return parseProgress(localStorage.getItem(storageKey(userId)));
  } catch {
    return { ...EMPTY_PROGRESS };
  }
}

function write(userId: string, p: GuideProgress) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(p));
  } catch {
    // Storage blocked (private mode): progress still works for this visit.
  }
}

export type TourStatus = 'new' | 'in-progress' | 'done' | 'updated';

export function tourStatus(p: GuideProgress, tourId: string, version: number): TourStatus {
  if (p.active?.tourId === tourId) return 'in-progress';
  const v = p.completed[tourId];
  if (v === undefined) return 'new';
  return v < version ? 'updated' : 'done';
}

export function useGuideProgress(userId: string | null | undefined) {
  const [progress, setProgress] = useState<GuideProgress>(() => read(userId));

  // Load when the user changes; follow other tabs.
  useEffect(() => {
    setProgress(read(userId));
    if (!userId) return;
    const key = storageKey(userId);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) setProgress(parseProgress(e.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [userId]);

  const update = useCallback(
    (fn: (p: GuideProgress) => GuideProgress) => {
      setProgress(prev => {
        const next = fn(prev);
        if (userId) write(userId, next);
        return next;
      });
    },
    [userId]
  );

  const start = useCallback(
    (tourId: string, step = 0) =>
      update(p => ({ ...p, welcomeSeen: true, active: { tourId, step } })),
    [update]
  );
  const setStep = useCallback(
    (step: number) => update(p => (p.active ? { ...p, active: { ...p.active, step } } : p)),
    [update]
  );
  const complete = useCallback(
    (tourId: string, version: number) =>
      update(p => ({
        ...p,
        completed: { ...p.completed, [tourId]: version },
        active: p.active?.tourId === tourId ? null : p.active,
      })),
    [update]
  );
  /** End the tour without finishing it (no resume point kept). */
  const end = useCallback(() => update(p => ({ ...p, active: null })), [update]);
  const dismissWelcome = useCallback(() => update(p => ({ ...p, welcomeSeen: true })), [update]);

  return { progress, start, setStep, complete, end, dismissWelcome };
}

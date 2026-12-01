// ============================================================
// NBSAP Virtual Guide
//
// Guide button (top bar), welcome card, tour list, step-by-step tour with
// highlighted elements, and a completion card. Follows the interface
// language (English, Kinyarwanda, French) and the user's role.
//
// Informational only: it opens pages and highlights elements, and never
// clicks, submits, approves or changes any record.
// ============================================================

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../services/AuthContext';
import { useMyScopes } from '../../hooks/useInstitutions';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  ROLE_NAMES,
  UI,
  estimatedMinutes,
  onRoute,
  stepBody,
  stepsFor,
  toursFor,
  upcomingTours,
  type GuideContext,
  type GuideTour,
} from './tours';
import { useGuideProgress, tourStatus } from './useGuideProgress';
import {
  findTarget,
  placeTooltip,
  prefersReducedMotion,
  setGuideSidebar,
  type Box,
} from './guideDom';

const AVATAR = '/guide-assistant.png';
const NAVY = '#0f2744';
const SKY = '#38bdf8';
const FIND_TIMEOUT_MS = 4000;

function useMediaQuery(query: string): boolean {
  const get = () => {
    try {
      return window.matchMedia(query).matches;
    } catch {
      return false;
    }
  };
  const [match, setMatch] = useState(get);
  useEffect(() => {
    let mq: MediaQueryList;
    try {
      mq = window.matchMedia(query);
    } catch {
      return;
    }
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, [query]);
  return match;
}

const sameBox = (a: Box | null, b: Box | null) =>
  !!a &&
  !!b &&
  Math.abs(a.top - b.top) < 1 &&
  Math.abs(a.left - b.left) < 1 &&
  Math.abs(a.width - b.width) < 1 &&
  Math.abs(a.height - b.height) < 1;

type FindStatus = 'loading' | 'found' | 'missing' | 'center';
type Panel = 'none' | 'welcome' | 'list' | 'done';

export default function VirtualGuide() {
  const { user, permissions } = useAuth();
  const { isValidator, isInstitutionAdmin } = useMyScopes();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useMediaQuery('(max-width: 768px)');
  const reducedMotion = prefersReducedMotion();

  const ctx: GuideContext = useMemo(
    () => ({ role: user?.role ?? null, permissions, isValidator, isInstitutionAdmin }),
    [user?.role, permissions, isValidator, isInstitutionAdmin]
  );
  const tours = useMemo(() => toursFor(ctx), [ctx]);
  const { progress, start, setStep, complete, end, dismissWelcome } = useGuideProgress(user?.id);

  const [panel, setPanel] = useState<Panel>('none');
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [doneTour, setDoneTour] = useState<GuideTour | null>(null);
  const [status, setStatus] = useState<FindStatus>('loading');
  const [box, setBox] = useState<Box | null>(null);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const reachedRef = useRef<string | null>(null); // step key whose page the user reached

  // ── Current tour and step ──────────────────────────────────
  const activeTour = progress.active
    ? tours.find(x => x.id === progress.active!.tourId)
    : undefined;
  const steps = useMemo(() => (activeTour ? stepsFor(activeTour, ctx) : []), [activeTour, ctx]);
  const stepIndex = Math.min(
    Math.max(progress.active?.step ?? 0, 0),
    Math.max(steps.length - 1, 0)
  );
  const step = running && activeTour ? steps[stepIndex] : undefined;
  const stepKey = step && activeTour ? `${activeTour.id}:${step.id}` : null;

  // A finished, removed or no-longer-available tour cannot keep running.
  useEffect(() => {
    if (running && !activeTour) setRunning(false);
  }, [running, activeTour]);

  // ── Welcome card, once per user ────────────────────────────
  useEffect(() => {
    if (!user?.id || progress.welcomeSeen || running || panel !== 'none') return;
    const id = window.setTimeout(() => setPanel('welcome'), 900);
    return () => window.clearTimeout(id);
  }, [user?.id, progress.welcomeSeen, running, panel]);

  // ── Actions ────────────────────────────────────────────────
  const closeSidebar = useCallback(() => {
    if (isMobile) setGuideSidebar(false);
  }, [isMobile]);

  const startTour = useCallback(
    (tourId: string, fromStep = 0) => {
      setPanel('none');
      setDoneTour(null);
      setPaused(false);
      reachedRef.current = null;
      setStatus('loading');
      setBox(null);
      start(tourId, fromStep);
      setRunning(true);
    },
    [start]
  );

  const exitTour = useCallback(() => {
    setRunning(false);
    setPaused(false);
    closeSidebar();
    toast(t(UI.exitHint), { icon: '🧭' });
    buttonRef.current?.focus();
  }, [closeSidebar, t]);

  const endTour = useCallback(() => {
    setRunning(false);
    setPaused(false);
    end();
    closeSidebar();
    buttonRef.current?.focus();
  }, [end, closeSidebar]);

  const goTo = useCallback(
    (i: number) => {
      reachedRef.current = null;
      setPaused(false);
      setStatus('loading');
      setStep(i);
    },
    [setStep]
  );

  const finishTour = useCallback(() => {
    if (!activeTour) return;
    complete(activeTour.id, activeTour.version);
    setRunning(false);
    closeSidebar();
    setDoneTour(activeTour);
    setPanel('done');
  }, [activeTour, complete, closeSidebar]);

  const next = useCallback(() => {
    if (stepIndex >= steps.length - 1) finishTour();
    else goTo(stepIndex + 1);
  }, [stepIndex, steps.length, finishTour, goTo]);

  // The tour that follows the current one, so the user can go straight on.
  const isDone = useCallback(
    (x: GuideTour) => tourStatus(progress, x.id, x.version) === 'done',
    [progress]
  );
  const nextAfterActive = activeTour ? upcomingTours(tours, activeTour.id, isDone)[0] : undefined;

  const continueToNext = useCallback(() => {
    if (!activeTour || !nextAfterActive) return;
    complete(activeTour.id, activeTour.version);
    closeSidebar();
    startTour(nextAfterActive.id, 0);
  }, [activeTour, nextAfterActive, complete, closeSidebar, startTour]);

  const back = useCallback(() => {
    if (stepIndex > 0) goTo(stepIndex - 1);
  }, [stepIndex, goTo]);

  // ── Run the current step: open its page, then find its anchor ──
  useEffect(() => {
    if (!step || paused) return;

    if (step.route && !onRoute(step.route, location.pathname, location.search)) {
      if (reachedRef.current === stepKey) {
        // The user navigated away on their own: pause, don't pull them back.
        setPaused(true);
        return;
      }
      setStatus('loading');
      setBox(null);
      navigate(step.route);
      return;
    }
    reachedRef.current = stepKey;

    if (step.menu && isMobile) setGuideSidebar(true);
    if (!step.target) {
      setStatus('center');
      setBox(null);
      return;
    }

    let cancelled = false;
    let timer = 0;
    const started = Date.now();
    const tick = () => {
      if (cancelled) return;
      const el = findTarget(step.target!);
      if (el) {
        el.scrollIntoView({
          block: isMobile ? 'start' : 'center',
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
        if (isMobile && !step.menu) window.scrollBy(0, -76);
        setStatus('found');
        return;
      }
      if (Date.now() - started > FIND_TIMEOUT_MS) {
        setStatus('missing');
        setBox(null);
        return;
      }
      timer = window.setTimeout(tick, 150);
    };
    tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (step.menu && isMobile) setGuideSidebar(false);
    };
  }, [stepKey, paused, location.pathname, location.search, isMobile]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Keep the highlight on the element as the page moves ────
  useEffect(() => {
    if (!step?.target || status !== 'found') return;
    let misses = 0;
    const measure = () => {
      const el = findTarget(step.target!);
      if (!el) {
        if (++misses > 4) {
          setStatus('missing');
          setBox(null);
        }
        return;
      }
      misses = 0;
      const r = el.getBoundingClientRect();
      const b = { top: r.top, left: r.left, width: r.width, height: r.height };
      setBox(prev => (sameBox(prev, b) ? prev : b));
    };
    measure();
    const id = window.setInterval(measure, 250);
    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [stepKey, status]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Keyboard: Esc exits or closes ──────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (running && !paused) exitTour();
      else if (panel === 'welcome') {
        dismissWelcome();
        setPanel('none');
      } else if (panel !== 'none') {
        setPanel('none');
        buttonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, paused, panel, exitTour, dismissWelcome]);

  if (!user) return null;

  const role = user.role;
  const interrupted = !running && !!activeTour;
  const htmlLang = lang;

  // ── Guide button (rendered in the top bar) ─────────────────
  const guideButton = (
    <button
      ref={buttonRef}
      type="button"
      data-guide="guide-button"
      className="vg-guide-btn"
      onClick={() => setPanel(p => (p === 'list' ? 'none' : 'list'))}
      aria-label={t(UI.openGuide)}
      aria-haspopup="dialog"
      aria-expanded={panel === 'list'}
      title={t(UI.openGuide)}
    >
      <img src={AVATAR} alt="" width={22} height={22} style={{ display: 'block' }} />
      <span className="vg-guide-label">{t(UI.guide)}</span>
      {interrupted && <span className="vg-dot" aria-hidden="true" />}
    </button>
  );

  // ── Overlay content ────────────────────────────────────────
  let overlay: React.ReactNode = null;

  if (running && step && activeTour && paused) {
    overlay = (
      <div className="vg-card vg-paused" role="status" lang={htmlLang}>
        <img src={AVATAR} alt="" width={28} height={28} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="vg-strong">{t(UI.pausedTitle)}</div>
          <div className="vg-muted">{t(UI.pausedBody)}</div>
        </div>
        <button
          type="button"
          className="vg-btn vg-primary"
          onClick={() => {
            reachedRef.current = null;
            setPaused(false);
          }}
        >
          {t(UI.continueTour)}
        </button>
        <button type="button" className="vg-icon-btn" onClick={exitTour} aria-label={t(UI.exit)}>
          <i className="fa-solid fa-xmark" />
        </button>
      </div>
    );
  } else if (running && step && activeTour) {
    overlay = (
      <StepView
        key={stepKey ?? ''}
        tour={activeTour}
        index={stepIndex}
        total={steps.length}
        title={t(step.title)}
        body={t(stepBody(step, ctx))}
        missingText={step.missing ? t(step.missing) : null}
        status={status}
        box={box}
        isMobile={isMobile}
        reducedMotion={reducedMotion}
        lang={htmlLang}
        onBack={back}
        onNext={next}
        nextTourTitle={nextAfterActive ? t(nextAfterActive.title) : null}
        onNextTour={continueToNext}
        onExit={exitTour}
        onEnd={endTour}
      />
    );
  } else if (panel === 'welcome') {
    overlay = (
      <div
        className={`vg-card ${isMobile ? 'vg-sheet' : 'vg-welcome'}`}
        role="dialog"
        aria-modal="false"
        aria-labelledby="vg-welcome-title"
        lang={htmlLang}
      >
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <img src={AVATAR} alt="" width={48} height={48} style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div className="vg-eyebrow">{t(UI.assistantName)}</div>
            <h2 id="vg-welcome-title" className="vg-title">
              {t(UI.welcomeTitle)}
            </h2>
          </div>
        </div>
        <p className="vg-body">{t(UI.welcomeBody)}</p>
        <div className="vg-role-chip">
          <i className="fa-solid fa-id-badge" aria-hidden="true" />{' '}
          {t(UI.signedInAs, { role: t(ROLE_NAMES[role]) })}
        </div>
        <p className="vg-note">{t(UI.readOnlyNote)}</p>
        <div className="vg-actions">
          <button
            type="button"
            className="vg-btn vg-primary"
            onClick={() => startTour('getting-started')}
          >
            {t(UI.startTour)}
          </button>
          <button
            type="button"
            className="vg-btn"
            onClick={() => {
              dismissWelcome();
              setPanel('list');
            }}
          >
            {t(UI.seeAll)}
          </button>
          <button
            type="button"
            className="vg-btn vg-link"
            onClick={() => {
              dismissWelcome();
              setPanel('none');
            }}
          >
            {t(UI.notNow)}
          </button>
        </div>
      </div>
    );
  } else if (panel === 'list') {
    const resumeTour = interrupted ? activeTour : undefined;
    const resumeSteps = resumeTour ? stepsFor(resumeTour, ctx).length : 0;
    overlay = (
      <Modal
        labelledBy="vg-list-title"
        isMobile={isMobile}
        lang={htmlLang}
        onClose={() => {
          setPanel('none');
          buttonRef.current?.focus();
        }}
        closeLabel={t(UI.close)}
      >
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 6 }}>
          <img src={AVATAR} alt="" width={40} height={40} />
          <div>
            <div className="vg-eyebrow">{t(UI.assistantName)}</div>
            <h2 id="vg-list-title" className="vg-title">
              {t(UI.toursTitle)}
            </h2>
          </div>
        </div>
        <p className="vg-body" style={{ marginTop: 4 }}>
          {t(UI.toursIntro)}
        </p>
        <div className="vg-role-chip" style={{ marginBottom: 12 }}>
          <i className="fa-solid fa-id-badge" aria-hidden="true" />{' '}
          {t(UI.signedInAs, { role: t(ROLE_NAMES[role]) })}
        </div>

        {resumeTour && progress.active && (
          <div className="vg-resume">
            <i
              className="fa-solid fa-circle-pause"
              aria-hidden="true"
              style={{ color: '#0369a1' }}
            />
            <span style={{ flex: 1, minWidth: 0 }}>
              {t(UI.resumeBanner, {
                tour: t(resumeTour.title),
                n: Math.min(progress.active.step + 1, resumeSteps),
                total: resumeSteps,
              })}
            </span>
            <button
              type="button"
              className="vg-btn vg-primary vg-small"
              onClick={() => startTour(resumeTour.id, progress.active!.step)}
            >
              {t(UI.resume)}
            </button>
          </div>
        )}

        <ul className="vg-list" aria-label={t(UI.toursTitle)}>
          {tours.map(tour => {
            const n = stepsFor(tour, ctx).length;
            const st = tourStatus(progress, tour.id, tour.version);
            const atStep =
              st === 'in-progress' && progress.active ? Math.min(progress.active.step + 1, n) : 0;
            return (
              <li key={tour.id} className="vg-tour">
                <span className="vg-tour-icon" aria-hidden="true">
                  <i className={`fa-solid ${tour.icon}`} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="vg-strong">{t(tour.title)}</div>
                  <div className="vg-muted">{t(tour.description)}</div>
                  <div className="vg-meta">
                    <span>{t(UI.stepsCount, { n, min: estimatedMinutes(n) })}</span>
                    <span className={`vg-status vg-status-${st}`}>
                      {st === 'new' && t(UI.statusNew)}
                      {st === 'in-progress' && t(UI.statusInProgress, { n: atStep, total: n })}
                      {st === 'done' && (
                        <>
                          <i className="fa-solid fa-check" aria-hidden="true" /> {t(UI.statusDone)}
                        </>
                      )}
                      {st === 'updated' && t(UI.statusUpdated)}
                    </span>
                  </div>
                </div>
                <div className="vg-tour-actions">
                  {st === 'in-progress' && progress.active ? (
                    <>
                      <button
                        type="button"
                        className="vg-btn vg-primary vg-small"
                        onClick={() => startTour(tour.id, progress.active!.step)}
                      >
                        {t(UI.resume)}
                      </button>
                      <button
                        type="button"
                        className="vg-btn vg-small"
                        onClick={() => startTour(tour.id, 0)}
                      >
                        {t(UI.restart)}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={`vg-btn vg-small ${st === 'new' || st === 'updated' ? 'vg-primary' : ''}`}
                      onClick={() => startTour(tour.id, 0)}
                    >
                      {st === 'new' ? t(UI.start) : t(UI.restart)}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="vg-note" style={{ marginTop: 12 }}>
          {t(UI.readOnlyNote)}
        </p>
      </Modal>
    );
  } else if (panel === 'done' && doneTour) {
    // The next tour in menu order first, so the user can carry straight on.
    const suggestions = upcomingTours(tours, doneTour.id, isDone).slice(0, 2);
    overlay = (
      <Modal
        labelledBy="vg-done-title"
        isMobile={isMobile}
        lang={htmlLang}
        onClose={() => {
          setPanel('none');
          buttonRef.current?.focus();
        }}
        closeLabel={t(UI.close)}
        narrow
      >
        <div style={{ textAlign: 'center' }}>
          <div className="vg-done-badge" aria-hidden="true">
            <i className="fa-solid fa-check" />
          </div>
          <h2 id="vg-done-title" className="vg-title" style={{ marginTop: 10 }}>
            {t(UI.doneTitle)}
          </h2>
          <div className="vg-strong" style={{ marginTop: 4 }}>
            {t(doneTour.title)}
          </div>
          <p className="vg-body">{t(doneTour.done)}</p>
          <p className="vg-note">{t(UI.doneReplay)}</p>
        </div>
        <div className="vg-section-label">{t(UI.suggested)}</div>
        {suggestions.length === 0 ? (
          <p className="vg-muted">{t(UI.allDone)}</p>
        ) : (
          <ul className="vg-list">
            {suggestions.map((s, i) => (
              <li key={s.id} className="vg-tour">
                <span className="vg-tour-icon" aria-hidden="true">
                  <i className={`fa-solid ${s.icon}`} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="vg-strong">{t(s.title)}</div>
                  <div className="vg-muted">{t(s.description)}</div>
                </div>
                <button
                  type="button"
                  className={`vg-btn vg-small ${i === 0 ? 'vg-primary' : ''}`}
                  autoFocus={i === 0}
                  onClick={() => startTour(s.id, 0)}
                  aria-label={i === 0 ? `${t(UI.startNext)}: ${t(s.title)}` : undefined}
                >
                  {i === 0 ? t(UI.nextTour) : t(UI.start)}{' '}
                  {i === 0 && <i className="fa-solid fa-arrow-right" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="vg-actions" style={{ justifyContent: 'center', marginTop: 14 }}>
          <button type="button" className="vg-btn" onClick={() => setPanel('list')}>
            {t(UI.seeAll)}
          </button>
          <button
            type="button"
            className={`vg-btn ${suggestions.length === 0 ? 'vg-primary' : ''}`}
            autoFocus={suggestions.length === 0}
            onClick={() => {
              setPanel('none');
              buttonRef.current?.focus();
            }}
          >
            {t(UI.close)}
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <>
      {guideButton}
      {overlay && createPortal(<div className="vg-root">{overlay}</div>, document.body)}
      <style>{GUIDE_CSS}</style>
    </>
  );
}

// ── One tour step: highlight + explanation ───────────────────

function StepView({
  tour,
  index,
  total,
  title,
  body,
  missingText,
  status,
  box,
  isMobile,
  reducedMotion,
  lang,
  onBack,
  onNext,
  nextTourTitle,
  onNextTour,
  onExit,
  onEnd,
}: {
  tour: GuideTour;
  index: number;
  total: number;
  title: string;
  body: string;
  missingText: string | null;
  status: FindStatus;
  box: Box | null;
  isMobile: boolean;
  reducedMotion: boolean;
  lang: string;
  onBack: () => void;
  onNext: () => void;
  /** Title of the tour that follows, offered on the last step; null when none is left. */
  nextTourTitle: string | null;
  onNextTour: () => void;
  onExit: () => void;
  onEnd: () => void;
}) {
  const { t } = useLanguage();
  const cardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [size, setSize] = useState({ width: 360, height: 220 });
  const last = index === total - 1;
  const highlight = status === 'found' && box;

  // Move focus to the step so screen readers read it and keys work.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (Math.abs(r.width - size.width) > 1 || Math.abs(r.height - size.height) > 1)
      setSize({ width: r.width, height: r.height });
  });

  // Ring around the element, clipped to the screen so tall lists still show it.
  const pad = 6;
  const vh = window.innerHeight;
  let spot: Box | null = null;
  if (highlight) {
    const top = Math.max(box.top - pad, 4);
    const bottom = Math.min(box.top + box.height + pad, vh - 4);
    spot = {
      top: bottom > top ? top : box.top - pad,
      left: box.left - pad,
      width: box.width + pad * 2,
      height: bottom > top ? bottom - top : box.height + pad * 2,
    };
  }

  const placement = isMobile
    ? null
    : placeTooltip(spot, size, window.innerWidth, window.innerHeight);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onBack();
    }
  };

  return (
    <>
      {spot ? (
        <div
          className="vg-spot"
          aria-hidden="true"
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
            transition: reducedMotion ? 'none' : undefined,
          }}
        />
      ) : (
        <div className="vg-dim" aria-hidden="true" />
      )}

      <div
        ref={cardRef}
        className={`vg-card vg-step ${isMobile ? 'vg-sheet' : ''}`}
        role="dialog"
        aria-modal="false"
        aria-labelledby="vg-step-title"
        aria-describedby="vg-step-body"
        lang={lang}
        onKeyDown={onKeyDown}
        style={
          placement
            ? {
                top: placement.top,
                left: placement.left,
                transition: reducedMotion ? 'none' : undefined,
              }
            : undefined
        }
      >
        <div className="vg-step-head">
          <img src={AVATAR} alt="" width={30} height={30} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="vg-eyebrow">{t(tour.title)}</div>
            <div className="vg-stepof">{t(UI.stepOf, { n: index + 1, total })}</div>
          </div>
          <button
            type="button"
            className="vg-icon-btn"
            onClick={onExit}
            aria-label={t(UI.exit)}
            title={t(UI.exit)}
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div
          className="vg-progress"
          role="progressbar"
          aria-label={t(UI.progressLabel)}
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
          aria-valuetext={t(UI.stepOf, { n: index + 1, total })}
        >
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={i < index ? 'done' : i === index ? 'current' : ''} />
          ))}
        </div>
        <span className="vg-sr" aria-live="polite">
          {t(UI.stepOf, { n: index + 1, total })}: {title}
        </span>

        <h2 id="vg-step-title" ref={headingRef} tabIndex={-1} className="vg-title vg-step-title">
          {title}
        </h2>

        {status === 'loading' && (
          <p className="vg-muted" style={{ margin: '6px 0' }}>
            <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true" /> {t(UI.loading)}
          </p>
        )}
        {status === 'missing' && (
          <div className="vg-missing" role="note">
            <i className="fa-solid fa-eye-slash" aria-hidden="true" />
            <div>
              <div className="vg-strong">{t(UI.unavailableTitle)}</div>
              <div>{missingText ?? t(UI.unavailableBody)}</div>
            </div>
          </div>
        )}

        <p id="vg-step-body" className="vg-body">
          {body}
        </p>

        {last && nextTourTitle && (
          <p className="vg-upnext">{t(UI.upNext, { tour: nextTourTitle })}</p>
        )}

        <div className="vg-step-foot">
          <button type="button" className="vg-btn vg-link vg-small" onClick={onEnd}>
            {t(UI.endTour)}
          </button>
          <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
            {index > 0 && (
              <button type="button" className="vg-btn" onClick={onBack}>
                <i className="fa-solid fa-arrow-left" aria-hidden="true" /> {t(UI.back)}
              </button>
            )}
            {last && nextTourTitle ? (
              <>
                <button type="button" className="vg-btn" onClick={onNext}>
                  {t(UI.finish)}
                </button>
                <button
                  type="button"
                  className="vg-btn vg-primary"
                  onClick={onNextTour}
                  aria-label={`${t(UI.startNext)}: ${nextTourTitle}`}
                >
                  {t(UI.nextTour)} <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                </button>
              </>
            ) : (
              <button type="button" className="vg-btn vg-primary" onClick={onNext}>
                {last ? t(UI.finish) : t(UI.next)}{' '}
                {!last && <i className="fa-solid fa-arrow-right" aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>
        {!isMobile && <div className="vg-hint">{t(UI.keyboardHint)}</div>}
      </div>
    </>
  );
}

// ── Modal shell (tour list, completion) ──────────────────────

function Modal({
  children,
  labelledBy,
  isMobile,
  lang,
  onClose,
  closeLabel,
  narrow,
}: {
  children: React.ReactNode;
  labelledBy: string;
  isMobile: boolean;
  lang: string;
  onClose: () => void;
  closeLabel: string;
  narrow?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!el.contains(document.activeElement)) {
      const first = el.querySelector<HTMLElement>('[autofocus], button');
      first?.focus();
    }
  }, []);

  // Keep Tab inside the dialog.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !ref.current) return;
    const items = Array.from(
      ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex="0"]')
    );
    if (items.length === 0) return;
    const first = items[0];
    const lastEl = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      lastEl.focus();
    } else if (!e.shiftKey && document.activeElement === lastEl) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <>
      <div className="vg-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        className={`vg-card vg-modal ${isMobile ? 'vg-sheet vg-sheet-tall' : ''} ${narrow ? 'vg-narrow' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        lang={lang}
        onKeyDown={onKeyDown}
      >
        <button
          type="button"
          className="vg-icon-btn vg-close"
          onClick={onClose}
          aria-label={closeLabel}
        >
          <i className="fa-solid fa-xmark" />
        </button>
        {children}
      </div>
    </>
  );
}

// ── Styles (NBSAP design tokens from index.html) ─────────────

const GUIDE_CSS = `
.vg-guide-btn {
  position: relative; display: inline-flex; align-items: center; gap: 6px;
  height: 36px; padding: 0 12px 0 8px; border-radius: 9px;
  border: 1px solid var(--border); background: var(--surface); color: var(--text-2);
  font: 600 0.78rem 'DM Sans', sans-serif; cursor: pointer;
}
.vg-guide-btn:hover { border-color: ${SKY}; color: ${NAVY}; }
.vg-guide-btn:focus-visible, .vg-btn:focus-visible, .vg-icon-btn:focus-visible {
  outline: 3px solid ${SKY}; outline-offset: 2px;
}
.vg-dot {
  position: absolute; top: 4px; right: 4px; width: 8px; height: 8px; border-radius: 50%;
  background: #f59e0b; box-shadow: 0 0 0 2px var(--surface);
}
@media (max-width: 480px) { .vg-guide-label { display: none; } .vg-guide-btn { padding: 0 7px; } }

.vg-root { font-family: 'DM Sans', sans-serif; color: var(--text-1); }
.vg-card {
  position: fixed; z-index: 1002; background: #fff; border: 1px solid var(--border);
  border-radius: 14px; box-shadow: 0 16px 40px rgba(15,39,68,0.22); padding: 18px;
  box-sizing: border-box;
}
.vg-welcome { right: 24px; bottom: 24px; width: min(400px, calc(100vw - 32px)); }
.vg-step { width: min(380px, calc(100vw - 24px)); transition: top .25s ease, left .25s ease; }
.vg-sheet {
  left: 0 !important; right: 0; bottom: 0; top: auto !important; width: 100% !important;
  border-radius: 16px 16px 0 0; max-height: 48vh; overflow-y: auto;
  padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
}
.vg-sheet-tall { max-height: 88vh; }
.vg-modal {
  top: 50%; left: 50%; transform: translate(-50%, -50%);
  width: min(620px, calc(100vw - 32px)); max-height: min(86vh, 760px); overflow-y: auto;
}
.vg-modal.vg-sheet { transform: none; }
.vg-narrow { width: min(440px, calc(100vw - 32px)); }
.vg-backdrop { position: fixed; inset: 0; z-index: 1001; background: rgba(15,23,42,0.45); }
.vg-dim { position: fixed; inset: 0; z-index: 1000; background: rgba(15,23,42,0.45); pointer-events: none; }
.vg-spot {
  position: fixed; z-index: 1000; pointer-events: none; border-radius: 10px;
  box-shadow: 0 0 0 3px ${SKY}, 0 0 0 9999px rgba(15,23,42,0.5);
  transition: top .25s ease, left .25s ease, width .25s ease, height .25s ease;
}
.vg-paused {
  right: 16px; bottom: 16px; width: min(460px, calc(100vw - 32px));
  display: flex; align-items: center; gap: 10px; padding: 12px 14px;
}
.vg-eyebrow { font: 500 0.66rem 'DM Mono', monospace; letter-spacing: .06em; text-transform: uppercase; color: #0284c7; }
.vg-title { font-size: 1.02rem; font-weight: 700; color: var(--text-1); line-height: 1.3; margin: 2px 0 0; }
.vg-step-title { margin-top: 10px; outline: none; }
.vg-body { font-size: 0.85rem; line-height: 1.6; color: var(--text-2); margin: 10px 0 0; overflow-wrap: anywhere; }
.vg-note { font-size: 0.72rem; color: var(--text-3); margin: 10px 0 0; line-height: 1.5; }
.vg-muted { font-size: 0.76rem; color: var(--text-3); line-height: 1.45; }
.vg-strong { font-size: 0.86rem; font-weight: 700; color: var(--text-1); }
.vg-role-chip {
  display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; padding: 4px 10px;
  border-radius: 20px; background: #e0f2fe; color: #075985; font-size: 0.72rem; font-weight: 600;
}
.vg-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.vg-btn {
  min-height: 38px; padding: 0 14px; border-radius: 9px; border: 1px solid var(--border);
  background: var(--surface); color: var(--text-1); font: 600 0.8rem 'DM Sans', sans-serif;
  cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
}
.vg-btn:hover { border-color: #94a3b8; }
.vg-primary { background: ${NAVY}; border-color: ${NAVY}; color: #fff; }
.vg-primary:hover { background: #1e3a5f; border-color: #1e3a5f; }
.vg-link { border-color: transparent; background: none; color: var(--text-3); padding: 0 6px; }
.vg-link:hover { color: var(--text-1); border-color: transparent; }
.vg-small { min-height: 32px; padding: 0 11px; font-size: 0.76rem; }
.vg-upnext { margin: 10px 0 0; font-size: 0.8rem; font-weight: 600; color: var(--text-2); }
.vg-icon-btn {
  width: 34px; height: 34px; border-radius: 8px; border: none; background: none;
  color: var(--text-3); cursor: pointer; flex-shrink: 0;
}
.vg-icon-btn:hover { background: var(--surface-3); color: var(--text-1); }
.vg-close { position: absolute; top: 10px; right: 10px; }
.vg-step-head { display: flex; align-items: center; gap: 10px; }
.vg-stepof { font-size: 0.74rem; font-weight: 600; color: var(--text-2); }
.vg-progress { display: flex; gap: 4px; margin-top: 12px; }
.vg-progress span { flex: 1; height: 4px; border-radius: 2px; background: #e2e8f0; }
.vg-progress span.done { background: #7dd3fc; }
.vg-progress span.current { background: #0284c7; }
.vg-step-foot { display: flex; align-items: center; gap: 8px; margin-top: 16px; flex-wrap: wrap; }
.vg-hint { font-size: 0.66rem; color: var(--text-3); margin-top: 10px; }
.vg-missing {
  display: flex; gap: 10px; margin-top: 10px; padding: 10px 12px; border-radius: 10px;
  background: #fffbeb; border: 1px solid #fde68a; color: #92400e; font-size: 0.78rem; line-height: 1.5;
}
.vg-missing .vg-strong { color: #92400e; font-size: 0.8rem; }
.vg-resume {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 10px 12px;
  border-radius: 10px; background: #f0f9ff; border: 1px solid #bae6fd; font-size: 0.8rem;
  color: #0c4a6e; margin-bottom: 12px;
}
.vg-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.vg-tour {
  display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 12px;
  border: 1px solid var(--border); background: var(--surface);
}
.vg-tour-icon {
  width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0; display: flex;
  align-items: center; justify-content: center; background: #e0f2fe; color: #0369a1;
}
.vg-tour-actions { display: flex; flex-direction: column; gap: 6px; flex-shrink: 0; }
.vg-meta { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 6px; font-size: 0.7rem; color: var(--text-3); }
.vg-status { padding: 2px 8px; border-radius: 10px; font-weight: 600; }
.vg-status-new { background: #f1f5f9; color: #475569; }
.vg-status-in-progress { background: #e0f2fe; color: #075985; }
.vg-status-done { background: #dcfce7; color: #166534; }
.vg-status-updated { background: #fef3c7; color: #92400e; }
.vg-section-label {
  margin: 16px 0 8px; font: 500 0.66rem 'DM Mono', monospace; letter-spacing: .08em;
  text-transform: uppercase; color: var(--text-3);
}
.vg-done-badge {
  width: 52px; height: 52px; margin: 0 auto; border-radius: 50%; background: #dcfce7;
  color: #16a34a; display: flex; align-items: center; justify-content: center; font-size: 1.3rem;
}
.vg-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (max-width: 768px) {
  .vg-step .vg-step-foot .vg-btn { flex: 1; }
  .vg-tour { flex-wrap: wrap; }
  .vg-tour-actions { flex-direction: row; width: 100%; }
  .vg-tour-actions .vg-btn { flex: 1; min-height: 40px; }
  .vg-paused { left: 8px; right: 8px; width: auto; bottom: 8px; flex-wrap: wrap; }
}
@media (prefers-reduced-motion: reduce) {
  .vg-spot, .vg-step { transition: none !important; }
}
`;

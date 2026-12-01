import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LANGS, type Translated } from '../../i18n/lang';
import { USER_ROLE_PERMISSIONS, type UserRole } from '../../types/index';
import {
  TOURS,
  UI,
  ROLE_NAMES,
  toursFor,
  stepsFor,
  stepBody,
  onRoute,
  splitRoute,
  upcomingTours,
  type GuideContext,
} from './tours';

const ROLES = Object.keys(USER_ROLE_PERMISSIONS) as UserRole[];
const ctxFor = (role: UserRole, extra: Partial<GuideContext> = {}): GuideContext => ({
  role,
  permissions: USER_ROLE_PERMISSIONS[role],
  isValidator: false,
  isInstitutionAdmin: false,
  ...extra,
});

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

function expectComplete(t: Translated, where: string) {
  for (const l of LANGS) {
    expect(t[l]?.trim(), `${where} [${l}]`).toBeTruthy();
  }
  // Same placeholders in every language, so {n}, {total}… always fill.
  expect(placeholders(t.rw), `${where} rw placeholders`).toBe(placeholders(t.en));
  expect(placeholders(t.fr), `${where} fr placeholders`).toBe(placeholders(t.en));
  // Kinyarwanda and French are real translations, not English copies
  // (short labels like "Guide" may legitimately match).
  if (t.en.length > 24) {
    expect(t.rw, `${where} rw differs from en`).not.toBe(t.en);
    expect(t.fr, `${where} fr differs from en`).not.toBe(t.en);
  }
}

// All source files, to check that every anchor exists somewhere.
function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(p);
    return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });
}
const SRC_DIR = path.resolve(__dirname, '../..');
const allSource = sourceFiles(SRC_DIR)
  .map(f => fs.readFileSync(f, 'utf8'))
  .join('\n');
const appRoutes = [
  ...fs.readFileSync(path.join(SRC_DIR, 'components/App.tsx'), 'utf8').matchAll(/path="([^"]+)"/g),
].map(m => m[1]);

describe('tour content', () => {
  it('has ten tours with unique ids and unique step ids', () => {
    expect(TOURS).toHaveLength(10);
    expect(new Set(TOURS.map(t => t.id)).size).toBe(TOURS.length);
    for (const tour of TOURS) {
      expect(new Set(tour.steps.map(s => s.id)).size, tour.id).toBe(tour.steps.length);
    }
  });

  it('is fully translated into English, Kinyarwanda and French', () => {
    for (const [k, v] of Object.entries(UI)) expectComplete(v, `UI.${k}`);
    for (const [k, v] of Object.entries(ROLE_NAMES)) expectComplete(v, `ROLE_NAMES.${k}`);
    for (const tour of TOURS) {
      expectComplete(tour.title, `${tour.id}.title`);
      expectComplete(tour.description, `${tour.id}.description`);
      expectComplete(tour.done, `${tour.id}.done`);
      for (const s of tour.steps) {
        expectComplete(s.title, `${tour.id}.${s.id}.title`);
        if (s.missing) expectComplete(s.missing, `${tour.id}.${s.id}.missing`);
        for (const role of ROLES) {
          expectComplete(stepBody(s, ctxFor(role)), `${tour.id}.${s.id}.body (${role})`);
        }
      }
    }
  });

  it('points only at anchors that exist in the application', () => {
    const anchors = new Set(
      TOURS.flatMap(t => t.steps.map(s => s.target)).filter((x): x is string => !!x)
    );
    anchors.add('guide-button');
    for (const a of anchors) {
      expect(allSource.includes(`data-guide="${a}"`), `data-guide="${a}"`).toBe(true);
    }
  });

  it('only opens pages that exist', () => {
    for (const tour of TOURS) {
      for (const s of tour.steps) {
        if (!s.route) continue;
        expect(appRoutes, `${tour.id}.${s.id} → ${s.route}`).toContain(
          splitRoute(s.route).pathname
        );
      }
    }
  });

  it('gives every role its own introduction', () => {
    const intro = TOURS[0].steps[0];
    const texts = ROLES.map(r => stepBody(intro, ctxFor(r)).en);
    expect(new Set(texts).size).toBe(ROLES.length);
  });
});

describe('role-specific tours', () => {
  const ids = (ctx: GuideContext) => toursFor(ctx).map(t => t.id);
  const common = ['getting-started', 'dashboard', 'targets-indicators', 'map', 'reports'];
  const reporting = ['submit-report', 'my-work', 'bulk-upload'];

  it('public viewer, policy monitor and development partner see the viewing tours only', () => {
    for (const role of ['public_viewer', 'policy_monitoring', 'programme_alignment'] as const) {
      expect(ids(ctxFor(role)), role).toEqual(common);
    }
  });

  it('local reporter gets the reporting tours, not review or administration', () => {
    expect(ids(ctxFor('local_reporting'))).toEqual([
      'getting-started',
      'dashboard',
      'targets-indicators',
      'map',
      ...reporting,
      'reports',
    ]);
  });

  it('a local reporter with a validation scope also gets the review tour', () => {
    expect(ids(ctxFor('local_reporting', { isValidator: true }))).toContain('review-reports');
  });

  it('lead ministry reporter gets reporting and review, not administration', () => {
    const list = ids(ctxFor('lead_government_ministry_reporting'));
    expect(list).toEqual(expect.arrayContaining([...reporting, 'review-reports']));
    expect(list).not.toContain('administration');
  });

  it('REMA administrator gets all ten tours, with the REMA-only admin steps', () => {
    const ctx = ctxFor('dashboard_management');
    expect(ids(ctx)).toHaveLength(10);
    const admin = TOURS.find(t => t.id === 'administration')!;
    expect(stepsFor(admin, ctx).map(s => s.id)).toEqual(['users', 'role-requests', 'workflow']);
  });

  it('an institution administrator sees only the My Institution step', () => {
    const ctx = ctxFor('lead_government_ministry_reporting', { isInstitutionAdmin: true });
    const admin = TOURS.find(t => t.id === 'administration')!;
    expect(ids(ctx)).toContain('administration');
    expect(stepsFor(admin, ctx).map(s => s.id)).toEqual(['institution']);
  });

  it('shows nothing role-specific before the profile has loaded', () => {
    const ctx: GuideContext = {
      role: null,
      permissions: null,
      isValidator: false,
      isInstitutionAdmin: false,
    };
    expect(ids(ctx)).toEqual(common);
  });
});

describe('upcomingTours', () => {
  const tours = toursFor(ctxFor('public_viewer'));
  const ids = (list: { id: string }[]) => list.map(t => t.id);

  it('starts with the tour after the current one and wraps round', () => {
    expect(ids(upcomingTours(tours, 'map', () => false))).toEqual([
      'reports',
      'getting-started',
      'dashboard',
      'targets-indicators',
    ]);
  });

  it('skips finished tours and the current one', () => {
    const done = new Set(['reports', 'dashboard']);
    expect(ids(upcomingTours(tours, 'map', t => done.has(t.id)))).toEqual([
      'getting-started',
      'targets-indicators',
    ]);
  });

  it('is empty when everything else is finished', () => {
    expect(upcomingTours(tours, 'map', t => t.id !== 'map')).toEqual([]);
  });
});

describe('onRoute', () => {
  it('matches the path, and the query only when the step names one', () => {
    expect(onRoute('/map', '/map', '')).toBe(true);
    expect(onRoute('/map', '/map', '?x=1')).toBe(true);
    expect(onRoute('/map', '/dashboard', '')).toBe(false);
    expect(onRoute('/reporting-toolkit?tool=T01', '/reporting-toolkit', '?tool=T01')).toBe(true);
    expect(onRoute('/reporting-toolkit?tool=T01', '/reporting-toolkit', '')).toBe(false);
    expect(onRoute('/reporting-toolkit?tool=T01', '/reporting-toolkit', '?tool=T02')).toBe(false);
  });
});

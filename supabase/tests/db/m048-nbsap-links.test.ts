// @vitest-environment node
// ============================================================
// Migration 048 — NBSAP 2025-2030 links: reporting module ->
// stakeholder -> lead institution -> target and indicators -> budget.
// ============================================================

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import {
  asUser,
  createDatabase,
  createUser,
  FULL_DECLARATION,
  grantScope,
  review,
  setRole,
  useSingleStage,
} from './harness';

let db: PGlite;

async function institution(code: string) {
  const r = await db.query<{ tool_ids: string[]; target_ids: number[] }>(
    `SELECT tool_ids, target_ids FROM public.institutions WHERE code = $1`,
    [code]
  );
  return r.rows[0];
}

async function links(target: number) {
  const r = await db.query<{
    budget_usd: string;
    budget_rwf: string;
    lead_institutions: { code: string; activities: number }[];
    collaborating_institutions: { code: string }[];
    activity_count: number;
    reported_budget_rwf: string;
  }>(
    `SELECT budget_usd::text, budget_rwf::text, lead_institutions, collaborating_institutions,
            activity_count, reported_budget_rwf::text
     FROM public.v_target_nbsap_links WHERE target_id = $1`,
    [target]
  );
  return r.rows[0];
}

beforeAll(async () => {
  ({ db } = await createDatabase());
}, 180_000);

describe('NBSAP sectoral action plans (Tables 5-11)', () => {
  it('all 69 activities are stored with their lead, collaborators and targets', async () => {
    const r = await db.query<{ sector: string; n: number }>(
      `SELECT sector, count(*)::int AS n FROM public.nbsap_sector_activities GROUP BY sector ORDER BY sector`
    );
    expect(Object.fromEntries(r.rows.map(x => [x.sector, x.n]))).toEqual({
      agriculture_fisheries: 22,
      capacity_development: 6,
      finance_mobilisation: 9,
      forestry: 7,
      industrial: 6,
      tourism: 4,
      urbanisation: 6,
      water: 9,
    });
  });

  it('keeps document names that are not one institution as text, and does not link RICA', async () => {
    const r = await db.query<{ label: string; linked: boolean }>(
      `SELECT DISTINCT label, institution_id IS NOT NULL AS linked
       FROM public.nbsap_sector_activity_parties
       WHERE label IN ('RICA', 'Higher learning Institutions', 'Ministry of Environment', 'City of Kigali')
       ORDER BY label`
    );
    expect(r.rows).toEqual([
      { label: 'City of Kigali', linked: true },
      { label: 'Higher learning Institutions', linked: false },
      { label: 'Ministry of Environment', linked: true },
      { label: 'RICA', linked: false },
    ]);
  });
});

describe('budget (Table 12)', () => {
  it('every target has its cost; the total is USD 355,050,000', async () => {
    const r = await db.query<{ n: number; usd: string }>(
      `SELECT count(*) FILTER (WHERE budget_usd IS NOT NULL)::int AS n, sum(budget_usd)::text AS usd
       FROM public.nbsap_targets WHERE id BETWEEN 1 AND 22`
    );
    expect(r.rows[0]).toEqual({ n: 22, usd: '355050000' });
    expect(await links(2)).toMatchObject({ budget_usd: '167000000', budget_rwf: '188082080000' });
  });
});

describe('target -> lead institutions', () => {
  it('Target 5 is led by MINAGRI, RAB, RFA, RWB and RDB, as in the sectoral plans', async () => {
    const t5 = await links(5);
    expect(t5.lead_institutions.map(l => l.code).sort()).toEqual([
      'MINAGRI',
      'RAB',
      'RDB',
      'RFA',
      'RWB',
    ]);
    // MINAGRI leads 4 (Table 5 #1, #3, #14; Table 7 #5), RAB 3 (Table 5 #17, #19, #20)
    expect(t5.lead_institutions.slice(0, 2)).toMatchObject([
      { code: 'MINAGRI', activities: 4 },
      { code: 'RAB', activities: 3 },
    ]);
    expect(t5.activity_count).toBeGreaterThan(5);
  });

  it('Target 19 (finance) is linked through section 9.2 (Table 10)', async () => {
    const t19 = await links(19);
    expect(t19.lead_institutions.map(l => l.code)).toEqual(
      expect.arrayContaining(['RDB', 'MoE', 'REMA'])
    );
  });
});

describe('stakeholders revised: targets and reporting module', () => {
  it('an institution gets the targets it leads or collaborates on, nothing removed', async () => {
    const rmb = await institution('RMB');
    expect(rmb.target_ids).toEqual(expect.arrayContaining([7, 11]));
    expect(rmb.tool_ids).toContain('T01');
  });

  it('the private sector reports through T03, academia through T04', async () => {
    const psf = await institution('PSF');
    expect(psf.tool_ids).toContain('T03');
    expect(psf.target_ids).toEqual(expect.arrayContaining([7, 14, 15, 16, 21, 22]));
    const coeb = await institution('CoEB');
    expect(coeb.tool_ids).toContain('T04');
    expect(coeb.target_ids).toEqual(expect.arrayContaining([19, 20]));
  });

  it('the reporting chain links module, stakeholder, role, leads, indicators and cost', async () => {
    const r = await db.query<{
      role: string;
      budget_usd: string;
      lead_institutions: { code: string }[];
    }>(
      `SELECT role, budget_usd::text, lead_institutions FROM public.v_reporting_chain
       WHERE tool_id = 'T03' AND institution_code = 'PSF' AND target_id = 15`
    );
    expect(r.rows[0]).toMatchObject({ role: 'collaborator', budget_usd: '750000' });
    expect(r.rows[0].lead_institutions.map(l => l.code)).toContain('REMA');
  });

  it('running 048 again changes nothing', async () => {
    const snap = () =>
      db.query(`SELECT code, tool_ids, target_ids FROM public.institutions ORDER BY code`);
    const before = (await snap()).rows;
    await db.exec(
      readFileSync(join(__dirname, '../../../migrations/048_nbsap_links_and_budget.sql'), 'utf8')
    );
    expect((await snap()).rows).toEqual(before);
    const n = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM public.nbsap_sector_activities`
    );
    expect(n.rows[0].n).toBe(69);
  });
});

describe('budget utilised from reports', () => {
  it('published T01 reports add their budget utilised to the target', async () => {
    const officer = await createUser(db, 'officer@minagri.gov.rw');
    const validator = await createUser(db, 'val@minagri.gov.rw');
    await setRole(db, officer, 'lead_government_ministry_reporting');
    await setRole(db, validator, 'lead_government_ministry_reporting');
    await grantScope(db, officer, 'data_entry', 'MINAGRI');
    await grantScope(db, validator, 'ministry_validator', 'MINAGRI');
    await useSingleStage(db, 'ministry');

    const before = Number((await links(5)).reported_budget_rwf);
    const id = await asUser(db, officer, async tx => {
      const r = await tx.query<{ id: string }>(
        `INSERT INTO public.toolkit_reports
           (tool_id, tool_name, submitted_by, status, period, nbsap_target_id, form_data, dqa_declaration)
         VALUES ('T01', 'Institutional', $1, 'pending', 'Q2 2025', 5, $2::jsonb, ${FULL_DECLARATION})
         RETURNING id`,
        [officer, JSON.stringify({ stakeholder: 'MINAGRI', budget_utilized: '2500000' })]
      );
      return r.rows[0].id;
    });
    expect(Number((await links(5)).reported_budget_rwf)).toBe(before); // not yet published
    await review(db, validator, id, 'approve');
    expect(Number((await links(5)).reported_budget_rwf)).toBe(before + 2_500_000);
  });
});

// @vitest-environment node
// ============================================================
// Migration 049 — collaborating organisation -> lead institution -> REMA.
// Rules agreed with REMA (30 Nov 2026): leads per target from the NBSAP
// sectoral plans; the lead validates before REMA; a lead may report
// alone; "Other" organisations are entered by the lead's staff; districts
// lead every district report.
// ============================================================

import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import {
  asUser,
  createDatabase,
  createUser,
  errorAsUser,
  FULL_DECLARATION,
  grantScope,
  review,
  setRole,
} from './harness';

let db: PGlite;
let arcosEntry: string; // collaborator (NGO)
let minagriEntry: string; // lead institution data entry
let minagriVal: string; // lead institution validator
let moeVal: string; // validator of another ministry
let arcosVal: string; // the collaborator's own validator
let remaVerifier: string;
let districtEntry: string;
let districtVal: string;
let seq = 0;

async function submit(
  user: string,
  form: Record<string, string>,
  target: number | null,
  tool = 'T01'
): Promise<{ id: string; lead: string | null; other: string | null; stages: string[] }> {
  seq += 1;
  const id = await asUser(db, user, async tx => {
    const r = await tx.query<{ id: string }>(
      `INSERT INTO public.toolkit_reports
         (tool_id, tool_name, submitted_by, status, period, nbsap_target_id, form_data, dqa_declaration)
       VALUES ($1::report_type, 'Test', $2, 'pending', $3, $4, $5::jsonb, ${FULL_DECLARATION})
       RETURNING id`,
      [tool, user, `Q${(seq % 4) + 1} ${2020 + Math.floor(seq / 4)}`, target, JSON.stringify(form)]
    );
    return r.rows[0].id;
  });
  const r = await db.query<{ lead: string | null; other: string | null; stages: string[] }>(
    `SELECT li.code AS lead, r.collaborator_other AS other,
            ARRAY(SELECT s.code FROM unnest(r.route) WITH ORDINALITY u(sid, n)
                  JOIN public.validation_stages s ON s.id = u.sid ORDER BY u.n) AS stages
     FROM public.toolkit_reports r LEFT JOIN public.institutions li ON li.id = r.lead_institution_id
     WHERE r.id = $1`,
    [id]
  );
  return { id, ...r.rows[0] };
}

async function submitError(user: string, form: Record<string, string>, target: number | null) {
  return (
    await errorAsUser(db, user, async tx => {
      seq += 1;
      await tx.query(
        `INSERT INTO public.toolkit_reports
         (tool_id, tool_name, submitted_by, status, period, nbsap_target_id, form_data, dqa_declaration)
       VALUES ('T01', 'Test', $1, 'pending', $2, $3, $4::jsonb, ${FULL_DECLARATION})`,
        [user, `Q${(seq % 4) + 1} ${2020 + Math.floor(seq / 4)}`, target, JSON.stringify(form)]
      );
    })
  )?.message;
}

async function visible(user: string, id: string) {
  return asUser(
    db,
    user,
    async tx =>
      (await tx.query(`SELECT 1 FROM public.toolkit_reports WHERE id = $1`, [id])).rows.length === 1
  );
}

beforeAll(async () => {
  ({ db } = await createDatabase());
  const mk = async (email: string, role: string) => {
    const u = await createUser(db, email);
    await setRole(db, u, role);
    return u;
  };
  arcosEntry = await mk('entry@arcos.org', 'lead_government_ministry_reporting');
  minagriEntry = await mk('entry@minagri.gov.rw', 'lead_government_ministry_reporting');
  minagriVal = await mk('val@minagri.gov.rw', 'lead_government_ministry_reporting');
  moeVal = await mk('val@environment.gov.rw', 'lead_government_ministry_reporting');
  arcosVal = await mk('val@arcos.org', 'lead_government_ministry_reporting');
  remaVerifier = await mk('verifier@rema.gov.rw', 'lead_government_ministry_reporting');
  districtEntry = await mk('entry@musanze.gov.rw', 'local_reporting');
  districtVal = await mk('val@musanze.gov.rw', 'local_reporting');
  await grantScope(db, arcosEntry, 'data_entry', 'ARCOS');
  await grantScope(db, minagriEntry, 'data_entry', 'MINAGRI');
  await grantScope(db, minagriVal, 'ministry_validator', 'MINAGRI');
  await grantScope(db, moeVal, 'ministry_validator', 'MoE');
  await grantScope(db, arcosVal, 'ministry_validator', 'ARCOS');
  await grantScope(db, remaVerifier, 'rema_verifier', 'REMA');
  await grantScope(db, districtEntry, 'data_entry', 'District Authorities', 'Musanze');
  await grantScope(db, districtVal, 'district_validator', 'District Authorities', 'Musanze');
}, 180_000);

describe('leads per target (NBSAP)', () => {
  it('come from the sectoral plans; targets without one take the Framework lead', async () => {
    const r = await db.query<{ target_id: number; codes: string; source: string }>(
      `SELECT target_id, string_agg(code, ',' ORDER BY code) AS codes, min(source) AS source
       FROM public.v_target_leads WHERE target_id IN (5, 13, 18) GROUP BY target_id ORDER BY 1`
    );
    expect(r.rows).toEqual([
      {
        target_id: 5,
        codes: 'MINAGRI,RAB,RDB,RFA,RWB',
        source: 'NBSAP 2025-2030 sectoral action plans',
      },
      {
        target_id: 13,
        codes: 'REMA',
        source: 'Monitoring Framework (May 2026) 5.10 reference sheet',
      },
      {
        target_id: 18,
        codes: 'MINECOFIN,REMA',
        source: 'Monitoring Framework (May 2026) 5.10 reference sheet',
      },
    ]);
  });
});

describe('collaborator -> lead -> REMA', () => {
  it('a collaborator names a lead of the target; the report goes to the lead, then REMA', async () => {
    const r = await submit(arcosEntry, { stakeholder: 'ARCOS', lead_institution: 'MINAGRI' }, 5);
    expect(r.lead).toBe('MINAGRI');
    expect(r.stages).toEqual(['ministry', 'rema']);

    // The collaborator's own validator and another ministry cannot act; the lead can.
    await expect(review(db, arcosVal, r.id, 'approve')).rejects.toThrow(/not a validator/);
    await expect(review(db, moeVal, r.id, 'approve')).rejects.toThrow(/not a validator/);
    expect(await visible(minagriVal, r.id)).toBe(true);
    // (National ministry accounts read all reports, M01; only acting is limited to the lead.)

    await review(db, minagriVal, r.id, 'approve');
    await review(db, remaVerifier, r.id, 'approve');
    const s = await db.query<{ ws: string }>(
      `SELECT workflow_status AS ws FROM public.toolkit_reports WHERE id = $1`,
      [r.id]
    );
    expect(s.rows[0].ws).toBe('published');
  });

  it('refuses a lead that does not lead the target, and a collaborator without a lead', async () => {
    expect(
      await submitError(arcosEntry, { stakeholder: 'ARCOS', lead_institution: 'MoE' }, 5)
    ).toMatch(/Choose the lead institution of Target 5: MINAGRI, RAB, RDB, RFA, RWB/);
    expect(await submitError(arcosEntry, { stakeholder: 'ARCOS' }, 5)).toMatch(
      /Choose the lead institution of Target 5/
    );
  });

  it('a lead institution may report alone', async () => {
    const r = await submit(minagriEntry, { stakeholder: 'MINAGRI' }, 5);
    expect(r.lead).toBe('MINAGRI');
    // Another MINAGRI person validates (nobody reviews their own submission).
    await review(db, minagriVal, r.id, 'approve');
  });
});

describe('"Other" organisations', () => {
  it('are entered by the lead institution with the organisation name', async () => {
    const r = await submit(
      minagriEntry,
      {
        stakeholder: 'MINAGRI',
        lead_institution: 'MINAGRI',
        collaborator_other: 'Musanze Farmers Cooperative',
      },
      5
    );
    expect(r).toMatchObject({ lead: 'MINAGRI', other: 'Musanze Farmers Cooperative' });
  });

  it('cannot be sent to another lead', async () => {
    expect(
      await submitError(
        minagriEntry,
        { stakeholder: 'MINAGRI', lead_institution: 'RAB', collaborator_other: 'Some Cooperative' },
        5
      )
    ).toMatch(/entered by the lead institution's staff/);
  });
});

describe('districts lead every district report', () => {
  it('the district is the lead whatever the form says, and goes district -> REMA', async () => {
    const r = await submit(
      districtEntry,
      {
        stakeholder: 'District Authorities',
        district: 'Musanze',
        lead_institution: 'MINAGRI',
        forest_ha: '5',
      },
      5,
      'T02'
    );
    expect(r.lead).toBe('District Authorities');
    expect(r.stages).toEqual(['district', 'rema']);
    await review(db, districtVal, r.id, 'approve');
  });
});

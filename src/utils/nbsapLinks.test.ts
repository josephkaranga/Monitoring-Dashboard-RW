import { describe, expect, it } from 'vitest';
import type { ReportingChainRow } from '../types/index';
import { budgetUtilisedPct, formatRwf, formatUsd, stakeholdersForModule } from './nbsapLinks';

const row = (over: Partial<ReportingChainRow>): ReportingChainRow => ({
  tool_id: 'T01',
  institution_id: 1,
  institution_code: 'MINAGRI',
  institution_name: 'Ministry of Agriculture',
  category: 'Ministries',
  target_id: 5,
  role: 'lead',
  lead_activities: 3,
  collaborator_activities: 0,
  target_title: 'Sustainable management of wild species',
  lead_institutions: [],
  indicator_count: 3,
  budget_usd: 1_750_000,
  budget_rwf: 1_970_920_000,
  ...over,
});

describe('NBSAP budget formatting (Table 12 values)', () => {
  it('formats USD and RWF costs', () => {
    expect(formatUsd(167_000_000)).toBe('USD 167 M');
    expect(formatUsd(1_750_000)).toBe('USD 1.75 M');
    expect(formatUsd(750_000)).toBe('USD 750 k');
    expect(formatUsd(null)).toBe('—');
    expect(formatRwf(1_970_920_000)).toBe('RWF 1.97 B');
    expect(formatRwf(844_680_000)).toBe('RWF 845 M');
  });

  it('computes the share of the cost reported as utilised', () => {
    expect(budgetUtilisedPct({ budget_rwf: 1_970_920_000, reported_budget_rwf: 197_092_000 })).toBe(
      10
    );
    expect(budgetUtilisedPct({ budget_rwf: null, reported_budget_rwf: 5 })).toBeNull();
  });
});

describe('stakeholdersForModule', () => {
  it('groups one module by stakeholder, leads first', () => {
    const rows = [
      row({
        institution_code: 'PSF',
        institution_name: 'PSF',
        tool_id: 'T03',
        role: 'collaborator',
        target_id: 15,
      }),
      row({
        institution_code: 'REMA',
        institution_name: 'REMA',
        role: 'collaborator',
        target_id: 7,
      }),
      row({ institution_code: 'MINAGRI', role: 'lead', target_id: 5 }),
      row({ institution_code: 'MINAGRI', role: 'assigned', target_id: 13 }),
    ];
    const t01 = stakeholdersForModule(rows, 'T01');
    expect(t01.map(s => [s.code, s.targets.length, s.leads, s.collaborations])).toEqual([
      ['MINAGRI', 2, 1, 0],
      ['REMA', 1, 0, 1],
    ]);
    expect(stakeholdersForModule(rows, 'T03').map(s => s.code)).toEqual(['PSF']);
  });
});

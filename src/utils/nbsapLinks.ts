// Pure helpers for the NBSAP reporting chain (unit-tested).
import type { ReportingChainRow, TargetNbsapLinks } from '../types/index';

export const SECTOR_LABELS: Record<string, string> = {
  agriculture_fisheries: 'Agriculture & fisheries (Table 5)',
  forestry: 'Forestry (Table 6)',
  water: 'Water resources (Table 7)',
  tourism: 'Tourism (Table 8)',
  urbanisation: 'Urbanisation & settlement (Table 9)',
  industrial: 'Industry (section 8.6)',
  finance_mobilisation: 'Resource mobilisation (Table 10)',
  capacity_development: 'Capacity development (Table 11)',
};

/** "USD 1.75 M", "USD 167 M", "USD 750 k". */
export function formatUsd(v: number | null | undefined): string {
  if (v == null) return '—';
  if (v >= 1_000_000) return `USD ${+(v / 1_000_000).toFixed(2)} M`;
  if (v >= 1_000) return `USD ${+(v / 1_000).toFixed(0)} k`;
  return `USD ${v}`;
}

/** "RWF 1.97 B", "RWF 845 M". */
export function formatRwf(v: number | null | undefined): string {
  if (v == null) return '—';
  if (v >= 1_000_000_000) return `RWF ${+(v / 1_000_000_000).toFixed(2)} B`;
  if (v >= 1_000_000) return `RWF ${+(v / 1_000_000).toFixed(0)} M`;
  return `RWF ${Math.round(v).toLocaleString('en-US')}`;
}

/** Share of the target's RWF cost already reported as utilised (0-100+). */
export function budgetUtilisedPct(
  t: Pick<TargetNbsapLinks, 'budget_rwf' | 'reported_budget_rwf'>
): number | null {
  if (!t.budget_rwf) return null;
  return Math.round((t.reported_budget_rwf / t.budget_rwf) * 1000) / 10;
}

export interface ChainStakeholder {
  code: string;
  name: string;
  category: string;
  targets: ReportingChainRow[];
  leads: number;
  collaborations: number;
}

/** Group the chain for one module: stakeholders, each with their targets. */
export function stakeholdersForModule(
  rows: ReportingChainRow[],
  toolId: string
): ChainStakeholder[] {
  const byCode = new Map<string, ChainStakeholder>();
  for (const r of rows) {
    if (r.tool_id !== toolId) continue;
    let s = byCode.get(r.institution_code);
    if (!s) {
      s = {
        code: r.institution_code,
        name: r.institution_name,
        category: r.category,
        targets: [],
        leads: 0,
        collaborations: 0,
      };
      byCode.set(r.institution_code, s);
    }
    s.targets.push(r);
    if (r.role === 'lead') s.leads += 1;
    if (r.role === 'collaborator') s.collaborations += 1;
  }
  return [...byCode.values()].sort(
    (a, b) =>
      b.leads - a.leads || b.collaborations - a.collaborations || a.name.localeCompare(b.name)
  );
}

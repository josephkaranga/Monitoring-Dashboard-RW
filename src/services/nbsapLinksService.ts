// ============================================================
// NBSAP 2025-2030 links (migration 048): the reporting chain
// module -> stakeholder -> lead institution -> target/indicators -> budget,
// from the sectoral action plans (Tables 5-11) and the costing (Table 12).
// ============================================================

import { supabase } from '../utils/supabase';
import type { NbsapSectorActivity, ReportingChainRow, TargetNbsapLinks } from '../types/index';

const num = (v: unknown) => (v == null ? null : Number(v));

export async function fetchTargetLinks(): Promise<TargetNbsapLinks[]> {
  const { data, error } = await supabase
    .from('v_target_nbsap_links')
    .select('*')
    .order('target_id');
  if (error) throw new Error(`Could not load NBSAP target links: ${error.message}`);
  return (data || []).map(r => ({
    ...(r as TargetNbsapLinks),
    budget_usd: num(r.budget_usd),
    budget_rwf: num(r.budget_rwf),
    reported_budget_rwf: Number(r.reported_budget_rwf ?? 0),
  }));
}

export async function fetchReportingChain(): Promise<ReportingChainRow[]> {
  const { data, error } = await supabase
    .from('v_reporting_chain')
    .select('*')
    .order('tool_id')
    .order('institution_name')
    .order('target_id');
  if (error) throw new Error(`Could not load the reporting chain: ${error.message}`);
  return (data || []).map(r => ({
    ...(r as ReportingChainRow),
    budget_usd: num(r.budget_usd),
    budget_rwf: num(r.budget_rwf),
  }));
}

/** Sectoral activities, optionally only those referring to one target. */
export async function fetchSectorActivities(targetId?: number): Promise<NbsapSectorActivity[]> {
  let query = supabase
    .from('nbsap_sector_activities')
    .select(
      'id, sector, source_table, item_no, activity, start_year, end_year, target_source, ' +
        'parties:nbsap_sector_activity_parties(role, label, institution_id), ' +
        (targetId
          ? 'targets:nbsap_sector_activity_targets!inner(target_id)'
          : 'targets:nbsap_sector_activity_targets(target_id)')
    )
    .order('source_table')
    .order('item_no');
  if (targetId) query = query.eq('targets.target_id', targetId);
  const { data, error } = await query;
  if (error) throw new Error(`Could not load NBSAP sectoral activities: ${error.message}`);
  return (data || []) as unknown as NbsapSectorActivity[];
}

export interface TargetLead {
  target_id: number;
  institution_id: number;
  code: string;
  name: string;
  source: string;
}

/** Lead institutions of a target (migration 049: NBSAP sectoral plans). */
export async function fetchTargetLeads(targetId: number): Promise<TargetLead[]> {
  const { data, error } = await supabase
    .from('v_target_leads')
    .select('target_id, institution_id, code, name, source')
    .eq('target_id', targetId)
    .order('name');
  if (error) throw new Error(`Could not load the lead institutions: ${error.message}`);
  return (data || []) as TargetLead[];
}

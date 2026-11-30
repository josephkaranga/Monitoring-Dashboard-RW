// ============================================================
// NBSAP chain on the report form: for the chosen target, who leads it in
// the NBSAP sectoral plans, what the reporting institution's own role is,
// the target's cost (NBSAP Table 12) and the budget already reported.
// ============================================================

import React, { useEffect, useState } from 'react';
import { fetchSectorActivities, fetchTargetLinks } from '../services/nbsapLinksService';
import { budgetUtilisedPct, formatRwf, formatUsd } from '../utils/nbsapLinks';
import type { NbsapSectorActivity, TargetNbsapLinks } from '../types/index';

let cache: Promise<TargetNbsapLinks[]> | null = null;
const loadLinks = () =>
  (cache ??= fetchTargetLinks().catch(e => ((cache = null), Promise.reject(e))));

export default function TargetContextCard({
  targetId,
  institutionCode,
  institutionId,
}: {
  targetId: number | null;
  institutionCode: string | null;
  institutionId: number | null;
}) {
  const [links, setLinks] = useState<TargetNbsapLinks | null>(null);
  const [own, setOwn] = useState<NbsapSectorActivity[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLinks(null);
    setOwn([]);
    if (!targetId) return;
    loadLinks()
      .then(all => alive && setLinks(all.find(t => t.target_id === targetId) ?? null))
      .catch((e: Error) => alive && setError(e.message));
    if (institutionId) {
      fetchSectorActivities(targetId)
        .then(
          acts =>
            alive &&
            setOwn(acts.filter(a => a.parties.some(p => p.institution_id === institutionId)))
        )
        .catch(() => alive && setOwn([]));
    }
    return () => {
      alive = false;
    };
  }, [targetId, institutionId]);

  if (!targetId) return null;
  if (error)
    return (
      <div role="alert" style={{ fontSize: '0.74rem', color: '#b91c1c', margin: '6px 0' }}>
        {error}
      </div>
    );
  if (!links) return null;

  const pct = budgetUtilisedPct(links);
  const leadCodes = links.lead_institutions.map(l => l.code);
  const ownRole =
    institutionCode && leadCodes.includes(institutionCode)
      ? 'lead'
      : own.length > 0
        ? 'collaborator'
        : null;

  return (
    <section
      aria-label="NBSAP links for this target"
      style={{
        border: '1px solid #c7d2fe',
        background: '#eef2ff',
        borderRadius: 10,
        padding: '10px 14px',
        margin: '8px 0 14px',
        fontSize: '0.76rem',
        color: '#1e1b4b',
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4 }}>
        Target {links.target_id} in the NBSAP 2025–2030
      </div>
      <div>
        <strong>Lead institutions:</strong>{' '}
        {links.lead_institutions.length
          ? links.lead_institutions.map(l => `${l.code} (${l.activities})`).join(', ')
          : links.framework_lead
            ? `${links.framework_lead} (Monitoring Framework)`
            : '—'}
      </div>
      {institutionCode && (
        <div>
          <strong>{institutionCode}:</strong>{' '}
          {ownRole === 'lead'
            ? `leads ${own.filter(a => a.parties.some(p => p.role === 'lead' && p.institution_id === institutionId)).length} NBSAP activit${own.length === 1 ? 'y' : 'ies'} for this target`
            : ownRole === 'collaborator'
              ? `collaborator in ${own.length} NBSAP activit${own.length === 1 ? 'y' : 'ies'} for this target`
              : 'not named in the NBSAP sectoral plans for this target'}
        </div>
      )}
      <div>
        <strong>Cost (NBSAP Table 12):</strong> {formatUsd(links.budget_usd)} ·{' '}
        {formatRwf(links.budget_rwf)}
        {pct != null && (
          <>
            {' '}
            · <strong>Reported utilised:</strong> {formatRwf(links.reported_budget_rwf)} ({pct}%)
          </>
        )}
      </div>
      <div style={{ color: '#4338ca' }}>
        {links.indicator_count} indicators · {links.activity_count} sectoral activities
      </div>
      {own.length > 0 && (
        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
          {own.slice(0, 4).map(a => (
            <li key={a.id}>
              {a.activity}{' '}
              <span style={{ color: '#6366f1' }}>
                ({a.source_table} #{a.item_no}, {a.start_year}–{a.end_year})
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

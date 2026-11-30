// ============================================================
// Lead Institution of a report (migration 049). Only the leads of the
// chosen target in the NBSAP 2025-2030 sectoral plans are offered. A
// lead reporting alone keeps itself as lead; a report for an
// organisation not in the list ("Other") is always led by the
// submitting institution. The database checks the same rules.
// ============================================================

import React, { useEffect, useState } from 'react';
import { fetchTargetLeads, type TargetLead } from '../services/nbsapLinksService';

export default function LeadInstitutionSelect({
  targetId,
  collaboratorCode,
  otherMode,
  value,
  onChange,
  invalid,
}: {
  targetId: number | null;
  collaboratorCode: string;
  otherMode: boolean;
  value: string;
  onChange: (code: string) => void;
  invalid?: boolean;
}) {
  const [leads, setLeads] = useState<TargetLead[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLeads([]);
    setError(null);
    if (!targetId) return;
    setLoading(true);
    fetchTargetLeads(targetId)
      .then(r => alive && setLeads(r))
      .catch((e: Error) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [targetId]);

  const codes = leads.map(l => l.code);
  const collaboratorIsLead = !!collaboratorCode && codes.includes(collaboratorCode);

  // Keep the value consistent with the target and the mode.
  useEffect(() => {
    if (loading || !targetId) return;
    if (otherMode) {
      if (value !== collaboratorCode) onChange(collaboratorCode);
    } else if (!value && collaboratorIsLead) {
      onChange(collaboratorCode);
    } else if (value && leads.length > 0 && !codes.includes(value)) {
      onChange('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, loading, otherMode, collaboratorCode, targetId]);

  const hint = !targetId
    ? 'Select the target first'
    : otherMode
      ? collaboratorIsLead
        ? 'Reports for an organisation not in the list are led by your institution.'
        : 'Your institution is not a lead for this target; only a lead institution can enter reports for organisations not in the list.'
      : collaboratorIsLead
        ? 'Your institution leads this target: keep it to report as lead, or choose another lead.'
        : 'Choose the lead institution that will validate this report before REMA.';

  return (
    <div>
      <select
        aria-label="Lead Institution"
        value={value}
        onChange={e => onChange(e.target.value)}
        disabled={!targetId || loading || otherMode}
        style={{
          width: '100%',
          padding: '9px 12px',
          border: `1.5px solid ${invalid || (otherMode && targetId && !collaboratorIsLead && !loading) ? '#f43f5e' : '#e2e8f0'}`,
          borderRadius: 8,
          fontSize: '0.83rem',
          fontFamily: "'DM Sans', sans-serif",
          outline: 'none',
          background: '#fff',
          color: '#0f172a',
        }}
      >
        <option value="">
          {loading ? 'Loading lead institutions…' : '— Select lead institution —'}
        </option>
        {leads.map(l => (
          <option key={l.code} value={l.code}>
            {l.name} ({l.code})
          </option>
        ))}
      </select>
      <div style={{ fontSize: '0.7rem', color: error ? '#b91c1c' : '#64748b', marginTop: 3 }}>
        {error ?? hint}
        {!error && leads[0]?.source && targetId ? ` Source: ${leads[0].source}.` : ''}
      </div>
    </div>
  );
}

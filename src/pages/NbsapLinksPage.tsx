// ============================================================
// NBSAP links: reporting module -> stakeholders -> lead institutions ->
// targets and indicators -> budget. Source: NBSAP 2025-2030 sectoral
// action plans (Tables 5-11) and costing (Table 12), migration 048.
// ============================================================

import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchReportingChain,
  fetchSectorActivities,
  fetchTargetLinks,
} from '../services/nbsapLinksService';
import {
  budgetUtilisedPct,
  formatRwf,
  formatUsd,
  SECTOR_LABELS,
  stakeholdersForModule,
} from '../utils/nbsapLinks';
import { REPORTING_MODULES } from '../utils/reportingTools';
import type { NbsapSectorActivity, ReportingChainRow, TargetNbsapLinks } from '../types/index';

const card: React.CSSProperties = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 12,
  padding: 16,
  marginBottom: 16,
};

const ROLE_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
  lead: { bg: '#dcfce7', fg: '#166534', label: 'Lead' },
  collaborator: { bg: '#e0f2fe', fg: '#075985', label: 'Collaborator' },
  assigned: { bg: '#f1f5f9', fg: '#475569', label: 'Assigned' },
};

function RoleBadge({ role }: { role: string }) {
  const s = ROLE_STYLE[role] ?? ROLE_STYLE.assigned;
  return (
    <span
      style={{
        background: s.bg,
        color: s.fg,
        fontSize: '0.64rem',
        fontWeight: 700,
        padding: '1px 7px',
        borderRadius: 9,
        whiteSpace: 'nowrap',
      }}
    >
      {s.label}
    </span>
  );
}

function TargetActivities({ targetId }: { targetId: number }) {
  const [acts, setActs] = useState<NbsapSectorActivity[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetchSectorActivities(targetId)
      .then(setActs)
      .catch((e: Error) => setError(e.message));
  }, [targetId]);
  if (error) return <div style={{ color: '#b91c1c', fontSize: '0.76rem' }}>{error}</div>;
  if (!acts) return <div style={{ fontSize: '0.76rem', color: 'var(--text-3)' }}>Loading…</div>;
  if (!acts.length)
    return (
      <div style={{ fontSize: '0.76rem', color: 'var(--text-3)' }}>
        No sectoral activity names this target.
      </div>
    );
  return (
    <ol style={{ margin: 0, paddingLeft: 18, fontSize: '0.76rem' }}>
      {acts.map(a => {
        const leads = a.parties.filter(p => p.role === 'lead').map(p => p.label);
        const collab = a.parties.filter(p => p.role === 'collaborator').map(p => p.label);
        return (
          <li key={a.id} style={{ marginBottom: 6 }}>
            {a.activity}
            <div style={{ color: 'var(--text-3)', fontSize: '0.7rem' }}>
              {SECTOR_LABELS[a.sector] ?? a.sector} #{a.item_no} · Lead: {leads.join(', ')}
              {collab.length ? ` · With: ${collab.join(', ')}` : ''} · {a.start_year}
              {a.end_year !== a.start_year ? `–${a.end_year}` : ''}
              {a.target_source === 'section' ? ' · target from the section (no target column)' : ''}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function NbsapLinksPage() {
  const [targets, setTargets] = useState<TargetNbsapLinks[]>([]);
  const [chain, setChain] = useState<ReportingChainRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tool, setTool] = useState<string>(REPORTING_MODULES[0].id);
  const [openStakeholder, setOpenStakeholder] = useState<string | null>(null);
  const [openTarget, setOpenTarget] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([fetchTargetLinks(), fetchReportingChain()])
      .then(([t, c]) => {
        setTargets(t);
        setChain(c);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const stakeholders = useMemo(() => stakeholdersForModule(chain, tool), [chain, tool]);
  const totals = useMemo(
    () => ({
      usd: targets.reduce((a, t) => a + (t.budget_usd ?? 0), 0),
      rwf: targets.reduce((a, t) => a + (t.budget_rwf ?? 0), 0),
      reported: targets.reduce((a, t) => a + t.reported_budget_rwf, 0),
    }),
    [targets]
  );

  if (loading) return <div style={{ padding: 24 }}>Loading NBSAP links…</div>;
  if (error)
    return (
      <div role="alert" style={{ padding: 24, color: '#b91c1c' }}>
        {error}
      </div>
    );

  return (
    <div>
      <div style={card}>
        <h2 style={{ margin: '0 0 4px', fontSize: '1.05rem' }}>NBSAP 2025–2030 links</h2>
        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-2)' }}>
          Reporting module → reporting stakeholders → lead institutions → targets and indicators →
          budget. Roles come from the NBSAP sectoral action plans (Tables 5–11); costs from Table 12
          (total {formatUsd(totals.usd)} · {formatRwf(totals.rwf)}). Budget utilised is the sum of
          published T01 reports you can see ({formatRwf(totals.reported)}).
        </p>
      </div>

      {/* Module -> stakeholders -> targets */}
      <div style={card}>
        <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {REPORTING_MODULES.map(m => (
            <button
              key={m.id}
              role="tab"
              aria-selected={tool === m.id}
              onClick={() => {
                setTool(m.id);
                setOpenStakeholder(null);
              }}
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                border: `1px solid ${tool === m.id ? m.color : 'var(--border)'}`,
                background: tool === m.id ? m.color : 'var(--surface)',
                color: tool === m.id ? '#fff' : 'var(--text-1)',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {m.id} · {m.short}
            </button>
          ))}
        </div>
        <div style={{ fontSize: '0.76rem', color: 'var(--text-3)', marginBottom: 8 }}>
          {stakeholders.length} reporting stakeholders
        </div>
        {stakeholders.map(s => {
          const open = openStakeholder === s.code;
          return (
            <div key={s.code} style={{ borderTop: '1px solid var(--border)', padding: '8px 0' }}>
              <button
                onClick={() => setOpenStakeholder(open ? null : s.code)}
                aria-expanded={open}
                style={{
                  all: 'unset',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  width: '100%',
                  gap: 8,
                  fontSize: '0.82rem',
                }}
              >
                <span>
                  <strong>{s.name}</strong>{' '}
                  <span style={{ color: 'var(--text-3)' }}>
                    ({s.code} · {s.category})
                  </span>
                </span>
                <span style={{ color: 'var(--text-2)', whiteSpace: 'nowrap' }}>
                  {s.targets.length} targets · leads {s.leads} · collaborates {s.collaborations}{' '}
                  {open ? '▾' : '▸'}
                </span>
              </button>
              {open && (
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '0.76rem',
                    marginTop: 6,
                  }}
                >
                  <thead>
                    <tr style={{ textAlign: 'left', color: 'var(--text-3)' }}>
                      <th style={{ padding: 4 }}>Target</th>
                      <th style={{ padding: 4 }}>Role</th>
                      <th style={{ padding: 4 }}>Lead institutions</th>
                      <th style={{ padding: 4 }}>Indicators</th>
                      <th style={{ padding: 4 }}>Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.targets.map(r => (
                      <tr key={r.target_id} style={{ borderTop: '1px solid var(--border)' }}>
                        <td style={{ padding: 4 }}>
                          <Link to={`/targets?expand=${r.target_id}`}>
                            T{r.target_id}: {r.target_title}
                          </Link>
                        </td>
                        <td style={{ padding: 4 }}>
                          <RoleBadge role={r.role} />
                        </td>
                        <td style={{ padding: 4 }}>
                          {r.lead_institutions.map(l => l.code).join(', ') || '—'}
                        </td>
                        <td style={{ padding: 4 }}>
                          <Link to={`/indicators?target=${r.target_id}`}>{r.indicator_count}</Link>
                        </td>
                        <td style={{ padding: 4, whiteSpace: 'nowrap' }}>
                          {formatUsd(r.budget_usd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          );
        })}
      </div>

      {/* Targets: leads, cost, utilised, activities */}
      <div style={card}>
        <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem' }}>
          Targets, lead institutions and budget
        </h3>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--text-3)' }}>
                <th style={{ padding: 4 }}>Target</th>
                <th style={{ padding: 4 }}>Lead institutions (activities)</th>
                <th style={{ padding: 4 }}>Collaborators</th>
                <th style={{ padding: 4 }}>Indicators</th>
                <th style={{ padding: 4 }}>Cost (USD)</th>
                <th style={{ padding: 4 }}>Cost (RWF)</th>
                <th style={{ padding: 4 }}>Reported utilised</th>
              </tr>
            </thead>
            <tbody>
              {targets.map(t => {
                const pct = budgetUtilisedPct(t);
                const open = openTarget === t.target_id;
                return (
                  <React.Fragment key={t.target_id}>
                    <tr style={{ borderTop: '1px solid var(--border)', verticalAlign: 'top' }}>
                      <td style={{ padding: 4 }}>
                        <button
                          onClick={() => setOpenTarget(open ? null : t.target_id)}
                          aria-expanded={open}
                          style={{ all: 'unset', cursor: 'pointer', fontWeight: 600 }}
                        >
                          {open ? '▾' : '▸'} T{t.target_id}: {t.title}
                        </button>
                      </td>
                      <td style={{ padding: 4 }}>
                        {t.lead_institutions.map(l => `${l.code} (${l.activities})`).join(', ') ||
                          (t.framework_lead ? `${t.framework_lead} (Framework)` : '—')}
                      </td>
                      <td style={{ padding: 4 }}>
                        {t.collaborating_institutions.map(l => l.code).join(', ') || '—'}
                      </td>
                      <td style={{ padding: 4 }}>{t.indicator_count}</td>
                      <td style={{ padding: 4, whiteSpace: 'nowrap' }}>
                        {formatUsd(t.budget_usd)}
                      </td>
                      <td style={{ padding: 4, whiteSpace: 'nowrap' }}>
                        {formatRwf(t.budget_rwf)}
                      </td>
                      <td style={{ padding: 4, whiteSpace: 'nowrap' }}>
                        {formatRwf(t.reported_budget_rwf)}
                        {pct != null ? ` (${pct}%)` : ''}
                      </td>
                    </tr>
                    {open && (
                      <tr>
                        <td colSpan={7} style={{ padding: '4px 4px 10px 20px' }}>
                          <TargetActivities targetId={t.target_id} />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

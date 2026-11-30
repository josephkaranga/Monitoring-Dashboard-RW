// ============================================================
// M06 — bulk upload (CSV / Excel). PDF: provide a template per module;
// validate and preview before import, reporting errors by row. Done when
// a 500-row file imports cleanly, or returns row-level errors with
// nothing partly saved (import_reports(), migration 046).
// ============================================================

import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import DataQualityChecklist from '../components/DataQualityChecklist';
import { TOOLKIT_TOOLS } from '../config/toolkitTools';
import { useChecklistItems } from '../hooks/useDataQuality';
import { importReports, type ImportResult } from '../services/reportService';
import {
  IMPORT_MAX_ROWS,
  rowsFromSheet,
  templateColumns,
  templateCsv,
  type ParsedImport,
} from '../utils/bulkImport';
import { emptyDeclaration, isChecklistComplete } from '../utils/dataQuality';
import { REPORTING_MODULES } from '../utils/reportingTools';
import { parseCsv, parseXlsx } from '../utils/spreadsheetPreview';
import type { DqaDeclaration } from '../types/index';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

const card: React.CSSProperties = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 12,
  padding: 16,
  marginBottom: 16,
};
const btn = (primary: boolean, disabled = false): React.CSSProperties => ({
  padding: '8px 14px',
  borderRadius: 8,
  border: primary ? 'none' : '1px solid var(--border)',
  background: disabled ? '#cbd5e1' : primary ? '#047857' : 'var(--surface)',
  color: primary ? '#fff' : 'var(--text-1)',
  fontWeight: 600,
  fontSize: '0.8rem',
  cursor: disabled ? 'not-allowed' : 'pointer',
});
const th: React.CSSProperties = { padding: '4px 6px', textAlign: 'left', color: 'var(--text-3)' };
const td: React.CSSProperties = { padding: '4px 6px', verticalAlign: 'top' };

interface RowOutcome {
  sheetRow: number;
  ok: boolean;
  errors: string[];
  warnings: string[];
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const csvCell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

async function readSheet(file: File): Promise<string[][]> {
  const limit = IMPORT_MAX_ROWS + 2; // header + rows + one more to notice a longer file
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text(), limit).rows;
  if (/\.xlsx$/i.test(file.name)) {
    const sheets = parseXlsx(await file.arrayBuffer(), limit);
    const first = sheets.find(s => s.rows.some(r => r.some(c => c.trim() !== '')));
    if (!first) throw new Error('The workbook has no data');
    return first.rows;
  }
  throw new Error('Use a .csv or .xlsx file (save older .xls files as .xlsx)');
}

export default function BulkUploadPage() {
  const [toolId, setToolId] = useState<string>(REPORTING_MODULES[0].id);
  const tool = TOOLKIT_TOOLS.find(t => t.id === toolId) ?? TOOLKIT_TOOLS[0];
  const columns = useMemo(() => templateColumns(tool), [tool]);

  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [check, setCheck] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState<'check' | 'import' | null>(null);
  const [imported, setImported] = useState<number | null>(null);
  const [fileKey, setFileKey] = useState(0);

  const checklist = useChecklistItems();
  const [declaration, setDeclaration] = useState<DqaDeclaration>(emptyDeclaration());
  const declared = isChecklistComplete(checklist.items, declaration);

  const reset = (keepModule = true) => {
    setFileName(null);
    setParsed(null);
    setReadError(null);
    setCheck(null);
    setFileKey(k => k + 1);
    if (!keepModule) setImported(null);
  };

  const onFile = async (file: File | undefined) => {
    reset();
    setImported(null);
    if (!file) return;
    setFileName(file.name);
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error('The file is larger than 10 MB');
      const sheet = await readSheet(file);
      if (sheet.length < 2) throw new Error('The file has a header row but no data rows');
      setParsed(rowsFromSheet(tool, sheet));
    } catch (e) {
      setReadError((e as Error).message);
    }
  };

  // Rows checked by the file itself, then by the database (dry run).
  const outcomes: RowOutcome[] = useMemo(() => {
    if (!parsed) return [];
    const list: RowOutcome[] = parsed.problems.map(p => ({
      sheetRow: p.sheetRow,
      ok: false,
      errors: p.errors,
      warnings: [],
    }));
    if (check) {
      for (const r of check.rows) {
        list.push({
          sheetRow: parsed.sheetRows[r.row - 1],
          ok: r.ok,
          errors: r.errors,
          warnings: r.warnings,
        });
      }
    }
    return list.sort((a, b) => a.sheetRow - b.sheetRow);
  }, [parsed, check]);

  const failing = outcomes.filter(o => !o.ok);
  const withWarnings = outcomes.filter(o => o.ok && o.warnings.length);
  const fileProblems =
    !!parsed && (parsed.missingColumns.length > 0 || parsed.tooMany || parsed.problems.length > 0);
  const canImport =
    !!parsed &&
    !!check &&
    check.ok &&
    !fileProblems &&
    declared &&
    parsed.rows.length > 0 &&
    busy === null;

  const runCheck = async () => {
    if (!parsed || !parsed.rows.length) return;
    if (!declared) {
      toast.error('Confirm every data-quality point and the declaration first');
      return;
    }
    setBusy('check');
    setCheck(null);
    const r = await importReports(parsed.rows, declaration, true);
    setBusy(null);
    if (r.error || !r.data) {
      toast.error(r.error ?? 'The check failed');
      return;
    }
    setCheck(r.data);
  };

  const runImport = async () => {
    if (!parsed || !canImport) return;
    setBusy('import');
    const r = await importReports(parsed.rows, declaration, false);
    setBusy(null);
    if (r.error || !r.data) {
      toast.error(r.error ?? 'The import failed; nothing was saved');
      return;
    }
    if (!r.data.ok) {
      // Something changed since the check (e.g. a duplicate submitted meanwhile).
      setCheck(r.data);
      toast.error('Some rows no longer pass; nothing was saved');
      return;
    }
    toast.success(`${r.data.imported} reports imported and sent for validation`);
    setImported(r.data.imported);
    reset();
    setDeclaration(emptyDeclaration());
  };

  const downloadProblems = () => {
    const lines = ['row,status,messages'];
    for (const o of outcomes.filter(x => !x.ok || x.warnings.length))
      lines.push(
        [
          String(o.sheetRow),
          o.ok ? 'warning' : 'error',
          csvCell([...o.errors, ...o.warnings].join(' | ')),
        ].join(',')
      );
    download(`${tool.id}-upload-problems.csv`, lines.join('\r\n') + '\r\n');
  };

  return (
    <div>
      <div style={card}>
        <h2 style={{ margin: '0 0 4px', fontSize: '1.05rem' }}>Bulk upload (CSV / Excel)</h2>
        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-2)' }}>
          Submit up to {IMPORT_MAX_ROWS} reports of one module from a spreadsheet. Every row is
          checked like a form submission (your data-entry access, the target&apos;s lead
          institution, data quality, duplicates). If any row fails, nothing is saved: correct the
          file and check it again. Imported reports enter validation like reports typed in the form.
          Evidence files are attached afterwards from each report if the validator asks for them.
        </p>
      </div>

      {imported !== null && (
        <div
          role="status"
          style={{ ...card, background: '#f0fdf4', borderColor: '#86efac', color: '#166534' }}
        >
          {imported} reports imported. Follow them in <Link to="/reports">Reports</Link>.
        </div>
      )}

      {/* 1. Module and template */}
      <div data-guide="bulk-template" style={card}>
        <h3 style={{ margin: '0 0 8px', fontSize: '0.92rem' }}>1. Module and template</h3>
        <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {REPORTING_MODULES.map(m => (
            <button
              key={m.id}
              role="tab"
              aria-selected={toolId === m.id}
              onClick={() => {
                setToolId(m.id);
                reset(false);
              }}
              style={{
                ...btn(false),
                borderColor: toolId === m.id ? m.color : 'var(--border)',
                background: toolId === m.id ? m.color : 'var(--surface)',
                color: toolId === m.id ? '#fff' : 'var(--text-1)',
              }}
            >
              {m.id} · {m.short}
            </button>
          ))}
        </div>
        <button
          type="button"
          style={btn(false)}
          onClick={() => download(`${tool.id}-bulk-upload-template.csv`, templateCsv(tool))}
        >
          <i className="fa-solid fa-download" /> Download {tool.id} template (CSV)
        </button>
        <span style={{ fontSize: '0.74rem', color: 'var(--text-3)', marginLeft: 8 }}>
          Fill it in Excel and upload it as .csv or .xlsx. Headers may be the column keys or the
          form labels.
        </span>
        <div style={{ overflowX: 'auto', marginTop: 10 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem' }}>
            <thead>
              <tr>
                <th style={th}>Column</th>
                <th style={th}>Form field</th>
                <th style={th}>Required</th>
                <th style={th}>Accepts</th>
              </tr>
            </thead>
            <tbody>
              {columns.map(c => (
                <tr key={c.key} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={td}>
                    <code>{c.key}</code>
                  </td>
                  <td style={td}>{c.label}</td>
                  <td style={td}>{c.required ? 'Yes' : 'No'}</td>
                  <td style={td}>{c.accepts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. File */}
      <div data-guide="bulk-file" style={card}>
        <h3 style={{ margin: '0 0 8px', fontSize: '0.92rem' }}>2. Your file</h3>
        <input
          key={fileKey}
          type="file"
          aria-label="Spreadsheet to upload"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={e => onFile(e.target.files?.[0])}
        />
        {readError && (
          <div role="alert" style={{ color: '#b91c1c', fontSize: '0.8rem', marginTop: 8 }}>
            {fileName}: {readError}
          </div>
        )}
        {parsed && (
          <div style={{ fontSize: '0.8rem', marginTop: 8 }}>
            <div>
              <strong>{fileName}</strong>: {parsed.rows.length + parsed.problems.length} data rows.
            </div>
            {parsed.missingColumns.length > 0 && (
              <div role="alert" style={{ color: '#b91c1c' }}>
                Missing required columns: {parsed.missingColumns.join(', ')}. Use the {tool.id}{' '}
                template.
              </div>
            )}
            {parsed.unknownColumns.length > 0 && (
              <div style={{ color: '#92400e' }}>
                Ignored columns (not in the {tool.id} form): {parsed.unknownColumns.join(', ')}
              </div>
            )}
            {parsed.tooMany && (
              <div role="alert" style={{ color: '#b91c1c' }}>
                The file has more than {IMPORT_MAX_ROWS} rows: split it into several files.
              </div>
            )}
            {parsed.problems.length > 0 && (
              <div role="alert" style={{ color: '#b91c1c' }}>
                {parsed.problems.length} rows have problems in the file itself (listed below).
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Declaration */}
      <div data-guide="bulk-declaration" style={card}>
        <h3 style={{ margin: '0 0 8px', fontSize: '0.92rem' }}>
          3. Data-quality declaration (covers every row of the file)
        </h3>
        <DataQualityChecklist
          items={checklist.items}
          declaration={declaration}
          onChange={next => {
            setDeclaration(next);
            setCheck(null);
          }}
          loading={checklist.loading}
          error={checklist.error}
        />
      </div>

      {/* 4. Check and import */}
      <div data-guide="bulk-import" style={card}>
        <h3 style={{ margin: '0 0 8px', fontSize: '0.92rem' }}>4. Check, then import</h3>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            style={btn(false, !parsed || !parsed.rows.length || !declared || busy !== null)}
            disabled={!parsed || !parsed.rows.length || !declared || busy !== null}
            onClick={runCheck}
          >
            {busy === 'check' ? 'Checking…' : 'Check file (nothing is saved)'}
          </button>
          <button
            type="button"
            style={btn(true, !canImport)}
            disabled={!canImport}
            onClick={runImport}
          >
            {busy === 'import' ? 'Importing…' : `Import ${parsed?.rows.length ?? 0} reports`}
          </button>
          {outcomes.some(o => !o.ok || o.warnings.length) && (
            <button type="button" style={btn(false)} onClick={downloadProblems}>
              Download the problems (CSV)
            </button>
          )}
        </div>
        {!declared && parsed && (
          <div style={{ fontSize: '0.74rem', color: 'var(--text-3)', marginTop: 6 }}>
            Confirm the data-quality points above to check the file.
          </div>
        )}

        {check && (
          <div
            role="status"
            style={{
              marginTop: 10,
              fontSize: '0.8rem',
              color: check.ok && !fileProblems ? '#166534' : '#b91c1c',
            }}
          >
            {check.ok && !fileProblems
              ? `All ${check.rows.length} rows pass${withWarnings.length ? ` (${withWarnings.length} with warnings for the validator)` : ''}. Nothing has been saved yet: press Import.`
              : `${failing.length} of ${outcomes.length} rows fail. Nothing was saved: correct the file and upload it again.`}
          </div>
        )}

        {(failing.length > 0 || withWarnings.length > 0) && (
          <div style={{ overflowX: 'auto', marginTop: 10, maxHeight: 420, overflowY: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem' }}>
              <thead>
                <tr>
                  <th style={th}>Row</th>
                  <th style={th}>Result</th>
                  <th style={th}>Details</th>
                </tr>
              </thead>
              <tbody>
                {[...failing, ...withWarnings]
                  .sort((a, b) => a.sheetRow - b.sheetRow)
                  .map(o => (
                    <tr key={o.sheetRow} style={{ borderTop: '1px solid var(--border)' }}>
                      <td style={td}>{o.sheetRow}</td>
                      <td style={{ ...td, color: o.ok ? '#92400e' : '#b91c1c', fontWeight: 600 }}>
                        {o.ok ? 'Warning' : 'Error'}
                      </td>
                      <td style={td}>
                        {[...o.errors, ...o.warnings].map((m, i) => (
                          <div key={i}>{m}</div>
                        ))}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

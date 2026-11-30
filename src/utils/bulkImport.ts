// ============================================================
// M06 — bulk upload: template columns per module and the conversion of
// spreadsheet rows into import_reports() rows (migration 046).
//
// The columns come from the module's form (src/config/toolkitTools.ts),
// so the template and the form never drift apart. These checks only catch
// what can be seen in the file itself (missing columns, empty required
// cells, values outside a list, text in a number column) so the user
// gets every problem in one pass; the database then checks every row
// exactly like a form submission (scope, lead institution, data quality,
// duplicates) and saves nothing unless all rows pass.
// ============================================================

import type { ToolField, ToolkitTool } from '../config/toolkitTools';

/** Same limit as import_reports(). */
export const IMPORT_MAX_ROWS = 1000;

export interface TemplateColumn {
  key: string;
  label: string;
  required: boolean;
  /** What a valid cell looks like, for the column guide. */
  accepts: string;
}

export interface ImportRow {
  tool_id: string;
  tool_name: string;
  period: string | null;
  nbsap_target_id: number | null;
  indicator_id: number | null;
  form_data: Record<string, string>;
}

export interface RowProblem {
  /** Row number in the spreadsheet (the header is row 1). */
  sheetRow: number;
  errors: string[];
}

export interface ParsedImport {
  rows: ImportRow[];
  /** Spreadsheet row number of each entry of `rows`. */
  sheetRows: number[];
  problems: RowProblem[];
  missingColumns: string[];
  unknownColumns: string[];
  tooMany: boolean;
}

const COLLABORATOR_OTHER: ToolField = {
  key: 'collaborator_other',
  label: 'Collaborating Organization (not listed)',
  type: 'text',
  required: false,
};

function accepts(f: ToolField): string {
  switch (f.type) {
    case 'stakeholder_select':
      return 'Institution code, e.g. MINAGRI (your data-entry access)';
    case 'lead_select':
      return "Code of one of the target's lead institutions; empty = your institution reports as lead";
    case 'district_select':
      return 'District name, e.g. Musanze';
    case 'target_select':
      return 'Target number 1–22';
    case 'indicator_select':
      return 'Indicator ID (see the Indicators page)';
    case 'institution_auto':
      return 'Name of the reporting institution or district; empty = the Collaborating Organization code';
    case 'number':
      return 'Number';
    case 'select':
      return f.options && f.options.length <= 12
        ? `One of: ${f.options.join(', ')}`
        : `One of the form's values, e.g. ${f.options?.[0] ?? ''}`;
    default:
      return 'Text';
  }
}

/** Template columns of a module: its form fields, plus "Other" where a lead exists. */
export function templateColumns(tool: ToolkitTool): TemplateColumn[] {
  const fields = [...tool.fields];
  if (fields.some(f => f.type === 'lead_select')) {
    const at = fields.findIndex(f => f.type === 'stakeholder_select');
    fields.splice(at + 1, 0, COLLABORATOR_OTHER);
  }
  return fields.map(f => ({
    key: f.key,
    label: f.label,
    // Filled in for the user when empty (see rowsFromSheet).
    required: f.required && f.type !== 'institution_auto' && f.type !== 'lead_select',
    accepts:
      f.key === 'collaborator_other'
        ? 'Only when the organisation is not in the list: its name (your institution must lead the target)'
        : accepts(f),
  }));
}

function csvCell(v: string): string {
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** CSV template: one header row of column keys (labels are in the column guide). */
export function templateCsv(tool: ToolkitTool): string {
  return (
    templateColumns(tool)
      .map(c => csvCell(c.key))
      .join(',') + '\r\n'
  );
}

// Case, spaces and punctuation do not matter ("Forest Restoration (ha)").
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * Convert the sheet (first row = headers, matched by key or label) into
 * import rows. Empty rows are skipped; row numbers refer to the sheet.
 */
export function rowsFromSheet(tool: ToolkitTool, sheet: string[][]): ParsedImport {
  const columns = templateColumns(tool);
  const fieldsByKey = new Map(tool.fields.map(f => [f.key, f]));
  const header = sheet[0] ?? [];
  const byHeader = new Map<string, string>();
  // Labels first, then keys, so an exact column key always wins.
  for (const c of columns) byHeader.set(norm(c.label), c.key);
  for (const c of columns) byHeader.set(norm(c.key), c.key);

  const colKey: (string | null)[] = header.map(h => byHeader.get(norm(h ?? '')) ?? null);
  const unknownColumns = header.filter((h, i) => (h ?? '').trim() !== '' && colKey[i] === null);
  const present = new Set(colKey.filter((k): k is string => !!k));
  const missingColumns = columns.filter(c => c.required && !present.has(c.key)).map(c => c.key);

  const result: ParsedImport = {
    rows: [],
    sheetRows: [],
    problems: [],
    missingColumns,
    unknownColumns,
    tooMany: false,
  };
  if (missingColumns.length) return result;

  for (let r = 1; r < sheet.length; r++) {
    const cells = sheet[r] ?? [];
    if (cells.every(c => (c ?? '').trim() === '')) continue;
    const sheetRow = r + 1;
    if (result.rows.length + result.problems.length >= IMPORT_MAX_ROWS) {
      result.tooMany = true;
      break;
    }

    const form: Record<string, string> = {};
    colKey.forEach((k, i) => {
      const v = (cells[i] ?? '').trim();
      if (k && v !== '') form[k] = v;
    });

    const errors: string[] = [];
    for (const c of columns) {
      const f = fieldsByKey.get(c.key);
      const v = form[c.key];
      if (v === undefined) {
        if (c.required) errors.push(`${c.label} is empty`);
        continue;
      }
      if (!f) continue;
      if (f.type === 'select' && f.options && !f.options.includes(v)) {
        const match = f.options.find(o => o.toLowerCase() === v.toLowerCase());
        if (match) form[c.key] = match;
        else errors.push(`${c.label}: "${v}" is not one of the form's values`);
      } else if (f.type === 'number' && !Number.isFinite(Number(v.replace(/,/g, '')))) {
        errors.push(`${c.label}: "${v}" is not a number`);
      } else if (f.type === 'number') {
        form[c.key] = v.replace(/,/g, '');
      } else if (
        (f.type === 'target_select' || f.type === 'indicator_select') &&
        !/^\d+$/.test(v)
      ) {
        errors.push(`${c.label}: "${v}" must be a whole number`);
      }
    }

    // As the form does: the institution name defaults to the organisation,
    // and "Other" is entered by the lead institution itself.
    const instField = tool.fields.find(f => f.type === 'institution_auto');
    if (instField && !form[instField.key] && form.stakeholder)
      form[instField.key] = form.stakeholder;
    if (form.collaborator_other && !form.lead_institution && form.stakeholder)
      form.lead_institution = form.stakeholder;

    if (errors.length) {
      result.problems.push({ sheetRow, errors });
      continue;
    }
    result.rows.push({
      tool_id: tool.id,
      tool_name: tool.name,
      period: form.period ?? null,
      nbsap_target_id: form.nbsap_target ? parseInt(form.nbsap_target, 10) : null,
      indicator_id: form.indicator ? parseInt(form.indicator, 10) : null,
      form_data: form,
    });
    result.sheetRows.push(sheetRow);
  }
  return result;
}

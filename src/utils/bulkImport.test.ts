import { describe, it, expect } from 'vitest';
import { TOOLKIT_TOOLS } from '../config/toolkitTools';
import { IMPORT_MAX_ROWS, rowsFromSheet, templateColumns, templateCsv } from './bulkImport';
import { parseCsv } from './spreadsheetPreview';

const tool = (id: string) => TOOLKIT_TOOLS.find(t => t.id === id)!;

describe('templateColumns', () => {
  it("follow the module's form, with the Other column after the collaborator", () => {
    const keys = templateColumns(tool('T01')).map(c => c.key);
    expect(keys.slice(0, 3)).toEqual(['stakeholder', 'collaborator_other', 'institution']);
    expect(keys).toContain('lead_institution');
    expect(keys).toContain('budget_utilized');
  });

  it('district reports have no lead or Other column (districts lead)', () => {
    const keys = templateColumns(tool('T02')).map(c => c.key);
    expect(keys).not.toContain('lead_institution');
    expect(keys).not.toContain('collaborator_other');
  });

  it('the lead and the institution name may be left empty', () => {
    const req = Object.fromEntries(templateColumns(tool('T01')).map(c => [c.key, c.required]));
    expect(req).toMatchObject({ stakeholder: true, lead_institution: false, institution: false });
  });

  it('the CSV template is one header row that parses back to the keys', () => {
    const csv = templateCsv(tool('T03'));
    expect(parseCsv(csv).rows[0]).toEqual(templateColumns(tool('T03')).map(c => c.key));
  });
});

describe('rowsFromSheet', () => {
  const header = [
    'stakeholder',
    'district',
    'officer',
    'period',
    'nbsap_target',
    'indicator',
    'forest_ha',
    'wetland_ha',
  ];
  const good = [
    'District Authorities',
    'Musanze',
    'A. Officer',
    'Q1 2025',
    '5',
    '12',
    '1,250',
    '2',
  ];

  it('turns rows into import rows like the form', () => {
    const r = rowsFromSheet(tool('T02'), [header, good]);
    expect(r.problems).toEqual([]);
    expect(r.rows).toEqual([
      {
        tool_id: 'T02',
        tool_name: tool('T02').name,
        period: 'Q1 2025',
        nbsap_target_id: 5,
        indicator_id: 12,
        form_data: {
          stakeholder: 'District Authorities',
          district: 'Musanze',
          officer: 'A. Officer',
          period: 'Q1 2025',
          nbsap_target: '5',
          indicator: '12',
          forest_ha: '1250',
          wetland_ha: '2',
        },
      },
    ]);
    expect(r.sheetRows).toEqual([2]);
  });

  it('matches headers by form label too, and reports unknown columns', () => {
    const labels = header.map(k => tool('T02').fields.find(f => f.key === k)!.label);
    const r = rowsFromSheet(tool('T02'), [[...labels, 'Comments'], good]);
    expect(r.rows).toHaveLength(1);
    expect(r.unknownColumns).toEqual(['Comments']);
  });

  it('refuses a file without the required columns', () => {
    const r = rowsFromSheet(tool('T02'), [header.slice(1), good.slice(1)]);
    expect(r.missingColumns).toEqual(['stakeholder']);
    expect(r.rows).toEqual([]);
  });

  it('lists every problem by spreadsheet row and skips empty rows', () => {
    const r = rowsFromSheet(tool('T02'), [
      header,
      good,
      [],
      ['District Authorities', 'Musanze', 'X', 'Q9 2025', 'five', '12', 'lots', '1'],
      ['District Authorities', '', 'X', 'q2 2025', '5', '12', '3', '1'],
    ]);
    expect(r.sheetRows).toEqual([2]);
    expect(r.problems).toEqual([
      {
        sheetRow: 4,
        errors: [
          'Reporting Period: "Q9 2025" is not one of the form\'s values',
          'NBSAP Target: "five" must be a whole number',
          'Forest Restoration (ha): "lots" is not a number',
        ],
      },
      { sheetRow: 5, errors: ['District Name is empty'] },
    ]);
  });

  it('accepts list values in any case, as the form spells them', () => {
    const r = rowsFromSheet(tool('T02'), [
      header,
      [...good.slice(0, 3), 'q1 2025', ...good.slice(4)],
    ]);
    expect(r.rows[0].period).toBe('Q1 2025');
  });

  it('fills the institution name and, for Other, the lead with the organisation', () => {
    const cols = [
      'stakeholder',
      'collaborator_other',
      'period',
      'nbsap_target',
      'indicator',
      'reported_value',
      'budget_utilized',
      'activities',
    ];
    const rest = ['Q1 2025', '5', '12', '3', '100', 'Nursery'];
    const r = rowsFromSheet(tool('T01'), [
      cols,
      ['MINAGRI', 'Musanze Farmers Cooperative', ...rest],
      ['ARCOS', '', ...rest],
    ]);
    expect(r.rows[0].form_data).toMatchObject({
      institution: 'MINAGRI',
      lead_institution: 'MINAGRI',
      collaborator_other: 'Musanze Farmers Cooperative',
    });
    // A collaborator without a lead is left to the database to refuse with the target's leads.
    expect(r.rows[1].form_data.lead_institution).toBeUndefined();
  });

  it(`stops at ${IMPORT_MAX_ROWS} rows`, () => {
    const rows = Array.from({ length: IMPORT_MAX_ROWS + 1 }, () => good);
    const r = rowsFromSheet(tool('T02'), [header, ...rows]);
    expect(r.rows).toHaveLength(IMPORT_MAX_ROWS);
    expect(r.tooMany).toBe(true);
  });

  it('a 500-row file converts completely', () => {
    const rows = Array.from({ length: 500 }, () => good);
    const r = rowsFromSheet(tool('T02'), [header, ...rows]);
    expect(r.rows).toHaveLength(500);
    expect(r.sheetRows[499]).toBe(501);
    expect(r.tooMany).toBe(false);
  });
});

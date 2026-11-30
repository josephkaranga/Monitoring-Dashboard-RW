import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BulkUploadPage from './BulkUploadPage';

const importReports = vi.fn();
vi.mock('../services/reportService', () => ({
  importReports: (...a: unknown[]) => importReports(...a),
}));
vi.mock('../hooks/useDataQuality', () => ({
  useChecklistItems: () => ({
    items: [{ id: 1, ordinal: 1, text: 'Source checked', source: null, is_active: true }],
    loading: false,
    error: null,
  }),
}));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

const HEADER = 'stakeholder,district,officer,period,nbsap_target,indicator,forest_ha,wetland_ha';
const ROW = 'District Authorities,Musanze,A. Officer,Q1 2025,5,12,10,2';

function renderPage() {
  render(
    <MemoryRouter>
      <BulkUploadPage />
    </MemoryRouter>
  );
  fireEvent.click(screen.getByRole('tab', { name: /T02/ }));
}

async function upload(csv: string) {
  const file = new File([csv], 'district.csv', { type: 'text/csv' });
  fireEvent.change(screen.getByLabelText('Spreadsheet to upload'), { target: { files: [file] } });
  await screen.findByText(/data rows/);
}

function declare() {
  const box = screen.getByLabelText('Data quality checklist');
  within(box)
    .getAllByRole('checkbox')
    .forEach(c => fireEvent.click(c));
}

const okResult = (n: number, dry: boolean) => ({
  data: {
    ok: true,
    dry_run: dry,
    imported: dry ? 0 : n,
    failed: 0,
    rows: Array.from({ length: n }, (_, i) => ({ row: i + 1, ok: true, errors: [], warnings: [] })),
  },
  error: null,
});

beforeEach(() => importReports.mockReset());

describe('BulkUploadPage', () => {
  it('checks the file first (dry run), then imports it', async () => {
    renderPage();
    await upload([HEADER, ROW, ROW.replace('Q1', 'Q2')].join('\n'));
    const importBtn = screen.getByRole('button', { name: 'Import 2 reports' });
    expect(importBtn).toBeDisabled();

    declare();
    importReports.mockResolvedValueOnce(okResult(2, true));
    fireEvent.click(screen.getByRole('button', { name: /Check file/ }));
    await screen.findByText(/All 2 rows pass/);
    expect(importReports.mock.calls[0][2]).toBe(true);
    expect(importReports.mock.calls[0][0]).toHaveLength(2);

    importReports.mockResolvedValueOnce(okResult(2, false));
    fireEvent.click(screen.getByRole('button', { name: 'Import 2 reports' }));
    await screen.findByText(/2 reports imported/);
    expect(importReports.mock.calls[1][2]).toBe(false);
  });

  it('shows database errors by spreadsheet row and refuses the import', async () => {
    renderPage();
    await upload([HEADER, ROW, '', ROW.replace('Q1', 'Q2')].join('\n'));
    declare();
    importReports.mockResolvedValueOnce({
      data: {
        ok: false,
        dry_run: true,
        imported: 0,
        failed: 1,
        rows: [
          { row: 1, ok: true, errors: [], warnings: [] },
          { row: 2, ok: false, errors: ['You may not submit for this district.'], warnings: [] },
        ],
      },
      error: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Check file/ }));
    await screen.findByText(/1 of 2 rows fail/);
    // The blank line is row 3, so the second data row is spreadsheet row 4.
    const cell = screen.getByText('You may not submit for this district.');
    expect(within(cell.closest('tr')!).getByText('4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import 2 reports' })).toBeDisabled();
  });

  it('reports problems in the file itself before asking the database', async () => {
    renderPage();
    await upload([HEADER, ROW.replace('Q1 2025', 'Q9 2025')].join('\n'));
    expect(screen.getByText(/1 rows have problems in the file itself/)).toBeInTheDocument();
    await upload('district,officer\nMusanze,X');
    expect(screen.getByText(/Missing required columns: stakeholder/)).toBeInTheDocument();
    expect(importReports).not.toHaveBeenCalled();
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import LeadInstitutionSelect from './LeadInstitutionSelect';

const fetchTargetLeads = vi.fn();
vi.mock('../services/nbsapLinksService', () => ({
  fetchTargetLeads: (id: number) => fetchTargetLeads(id),
}));

const SRC = 'NBSAP 2025-2030 sectoral action plans';
const LEADS_T5 = [
  {
    target_id: 5,
    institution_id: 1,
    code: 'MINAGRI',
    name: 'Ministry of Agriculture',
    source: SRC,
  },
  { target_id: 5, institution_id: 2, code: 'RAB', name: 'Rwanda Agriculture Board', source: SRC },
];

const options = () =>
  Array.from((screen.getByLabelText('Lead Institution') as HTMLSelectElement).options).map(
    o => o.value
  );

beforeEach(() => fetchTargetLeads.mockReset());

describe('LeadInstitutionSelect', () => {
  it('is disabled until a target is chosen', () => {
    render(
      <LeadInstitutionSelect
        targetId={null}
        collaboratorCode="ARCOS"
        otherMode={false}
        value=""
        onChange={() => {}}
      />
    );
    expect(screen.getByLabelText('Lead Institution')).toBeDisabled();
    expect(screen.getByText('Select the target first')).toBeInTheDocument();
    expect(fetchTargetLeads).not.toHaveBeenCalled();
  });

  it("offers only the target's leads and leaves the choice to a collaborator", async () => {
    fetchTargetLeads.mockResolvedValue(LEADS_T5);
    const onChange = vi.fn();
    render(
      <LeadInstitutionSelect
        targetId={5}
        collaboratorCode="ARCOS"
        otherMode={false}
        value=""
        onChange={onChange}
      />
    );
    await waitFor(() => expect(options()).toEqual(['', 'MINAGRI', 'RAB']));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(/Choose the lead institution/)).toBeInTheDocument();
  });

  it('defaults a lead institution to itself (reporting alone)', async () => {
    fetchTargetLeads.mockResolvedValue(LEADS_T5);
    const onChange = vi.fn();
    render(
      <LeadInstitutionSelect
        targetId={5}
        collaboratorCode="RAB"
        otherMode={false}
        value=""
        onChange={onChange}
      />
    );
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('RAB'));
  });

  it('clears a lead that does not lead the new target', async () => {
    fetchTargetLeads.mockResolvedValue(LEADS_T5);
    const onChange = vi.fn();
    render(
      <LeadInstitutionSelect
        targetId={5}
        collaboratorCode="ARCOS"
        otherMode={false}
        value="MoE"
        onChange={onChange}
      />
    );
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(''));
  });

  it('"Other" locks the lead to the submitting institution and warns a non-lead', async () => {
    fetchTargetLeads.mockResolvedValue(LEADS_T5);
    const onChange = vi.fn();
    render(
      <LeadInstitutionSelect
        targetId={5}
        collaboratorCode="ARCOS"
        otherMode
        value="RAB"
        onChange={onChange}
      />
    );
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('ARCOS'));
    expect(screen.getByLabelText('Lead Institution')).toBeDisabled();
    expect(screen.getByText(/only a lead institution can enter reports/)).toBeInTheDocument();
  });
});

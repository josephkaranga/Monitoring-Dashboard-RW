import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { USER_ROLE_PERMISSIONS, type UserRole } from '../../types/index';
import { LanguageProvider, useLanguage } from '../../i18n/LanguageContext';
import VirtualGuide from './VirtualGuide';
import { SIDEBAR_EVENT } from './guideDom';

// ── Mocks: signed-in user, scopes, saved settings ────────────
let role: UserRole = 'public_viewer';
let scopes = { isValidator: false, isInstitutionAdmin: false };
vi.mock('../../services/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', role, full_name: 'Test User', email: 't@rema.gov.rw' },
    permissions: USER_ROLE_PERMISSIONS[role],
  }),
}));
vi.mock('../../hooks/useInstitutions', () => ({
  useMyScopes: () => ({ ...scopes, scopes: [], loading: false, isAdmin: false, reload: () => {} }),
}));
vi.mock('../../services/dataService', () => ({
  fetchUserSettings: () => Promise.resolve(null),
}));
vi.mock('react-hot-toast', () => ({ default: vi.fn() }));

// A page with the anchors the "Getting started" and "Dashboard" tours use.
// "notifications" is left out on purpose to test an unavailable step.
function Page() {
  const loc = useLocation();
  const { setLang } = useLanguage();
  return (
    <div>
      <div data-testid="where">{loc.pathname + loc.search}</div>
      <nav data-guide="sidebar">menu</nav>
      <h2 data-guide="page-title">Title</h2>
      <button data-guide="settings-button">settings</button>
      {loc.pathname === '/dashboard' && (
        <>
          <div data-guide="dash-summary">summary</div>
          <div data-guide="dash-metrics">metrics</div>
        </>
      )}
      <Link to="/map">go to map</Link>
      <button onClick={() => setLang('rw')}>to kinyarwanda</button>
    </div>
  );
}

function renderGuide(start = '/dashboard') {
  return render(
    <MemoryRouter initialEntries={[start]}>
      <LanguageProvider>
        <VirtualGuide />
        <Routes>
          <Route path="*" element={<Page />} />
        </Routes>
      </LanguageProvider>
    </MemoryRouter>
  );
}

const seen = () =>
  localStorage.setItem(
    'nbsap.guide.v1.user-1',
    JSON.stringify({ completed: {}, active: null, welcomeSeen: true })
  );
const openList = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Open the NBSAP guide' }));
const stepDialog = () =>
  screen.getByRole('dialog', { name: (_, el) => !!el.querySelector('#vg-step-title') });

beforeEach(() => {
  localStorage.clear();
  role = 'public_viewer';
  scopes = { isValidator: false, isInstitutionAdmin: false };
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollBy = vi.fn() as unknown as typeof window.scrollBy;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const on = this.hasAttribute?.('data-guide');
    return {
      top: 100,
      left: 100,
      right: on ? 300 : 0,
      bottom: 140,
      width: on ? 200 : 0,
      height: on ? 40 : 0,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    } as DOMRect;
  });
});
afterEach(() => vi.restoreAllMocks());

describe('VirtualGuide', () => {
  it('greets a new user once, with their role, and remembers "Not now"', async () => {
    const { unmount } = renderGuide();
    const card = await screen.findByRole('dialog', {}, { timeout: 2500 });
    expect(within(card).getByText('Welcome to the NBSAP Monitoring System')).toBeInTheDocument();
    expect(within(card).getByText('Signed in as Public Viewer')).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();

    renderGuide();
    await act(() => new Promise(r => setTimeout(r, 1200)));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('lists only the tours for the user’s role', () => {
    seen();
    renderGuide();
    openList();
    const list = screen.getByRole('list', { name: 'Guided tours' });
    const titles = within(list)
      .getAllByRole('listitem')
      .map(li => li.querySelector('.vg-strong')?.textContent);
    expect(titles).toEqual([
      'Getting started',
      'Understanding the dashboard',
      'Targets and indicators',
      'Using the district map',
      'Reports and exports',
    ]);
  });

  it('administrators see all ten tours', () => {
    role = 'dashboard_management';
    seen();
    renderGuide();
    openList();
    expect(
      within(screen.getByRole('list', { name: 'Guided tours' })).getAllByRole('listitem')
    ).toHaveLength(10);
  });

  it('runs a tour step by step, highlights elements and confirms completion', async () => {
    seen();
    renderGuide();
    openList();
    fireEvent.click(
      within(screen.getAllByRole('listitem')[0]).getByRole('button', { name: 'Start' })
    );

    expect(await screen.findByText('Step 1 of 6')).toBeInTheDocument();
    expect(
      screen.getByText(/As a Public Viewer you can see published information/)
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Back/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(await screen.findByText('Step 2 of 6')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Main menu' })).toBeInTheDocument();
    await screen.findByText('Step 2 of 6');
    await act(() => new Promise(r => setTimeout(r, 50)));
    expect(document.querySelector('.vg-spot')).not.toBeNull();

    // Arrow keys move too.
    fireEvent.keyDown(stepDialog(), { key: 'ArrowLeft' });
    expect(await screen.findByText('Step 1 of 6')).toBeInTheDocument();
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(await screen.findByText('Step 6 of 6')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));

    expect(await screen.findByText('Tour complete')).toBeInTheDocument();
    expect(screen.getByText('Suggested next')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'See all tours' }));
    const first = screen.getAllByRole('listitem')[0];
    expect(within(first).getByText('Completed')).toBeInTheDocument();
    expect(within(first).getByRole('button', { name: 'Restart' })).toBeInTheDocument();
  });

  it('goes straight on to the next tour from the last step, without the list', async () => {
    seen();
    renderGuide();
    openList();
    fireEvent.click(
      within(screen.getAllByRole('listitem')[0]).getByRole('button', { name: 'Start' })
    );
    for (let i = 0; i < 5; i++)
      fireEvent.click(await screen.findByRole('button', { name: /Next/ }));
    expect(await screen.findByText('Step 6 of 6')).toBeInTheDocument();
    expect(screen.getByText('Up next: Understanding the dashboard')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Finish' })).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Start the next tour: Understanding the dashboard' })
    );
    expect(await screen.findByText('Step 1 of 6')).toBeInTheDocument();
    expect(within(stepDialog()).getByText('Understanding the dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Tour complete')).toBeNull();

    // The first tour counts as finished.
    const saved = JSON.parse(localStorage.getItem('nbsap.guide.v1.user-1')!);
    expect(Object.keys(saved.completed)).toEqual(['getting-started']);
    expect(saved.active).toEqual({ tourId: 'dashboard', step: 0 });
  });

  it('offers the next tour first on the completion card', async () => {
    seen();
    renderGuide();
    openList();
    fireEvent.click(
      within(screen.getAllByRole('listitem')[1]).getByRole('button', { name: 'Start' })
    );
    for (let i = 0; i < 5; i++)
      fireEvent.click(await screen.findByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Finish' }));
    expect(await screen.findByText('Tour complete')).toBeInTheDocument();

    const nextBtn = screen.getByRole('button', {
      name: 'Start the next tour: Targets and indicators',
    });
    expect(nextBtn).toHaveFocus();
    fireEvent.click(nextBtn);
    expect(await screen.findByText('Step 1 of 4')).toBeInTheDocument();
  });

  it('on the last tour, offers the unfinished ones from the start', async () => {
    localStorage.setItem(
      'nbsap.guide.v1.user-1',
      JSON.stringify({
        completed: { dashboard: 1, 'targets-indicators': 1, map: 1 },
        active: { tourId: 'reports', step: 1 },
        welcomeSeen: true,
      })
    );
    renderGuide();
    openList();
    fireEvent.click(
      within(screen.getAllByRole('listitem')[4]).getByRole('button', { name: 'Resume' })
    );
    expect(await screen.findByText('Step 2 of 2')).toBeInTheDocument();
    expect(screen.getByText('Up next: Getting started')).toBeInTheDocument();
  });

  it('explains a step whose element is not on screen, and still lets you continue', async () => {
    seen();
    renderGuide();
    openList();
    fireEvent.click(
      within(screen.getAllByRole('listitem')[0]).getByRole('button', { name: 'Start' })
    );
    for (let i = 0; i < 3; i++)
      fireEvent.click(await screen.findByRole('button', { name: /Next/ }));
    expect(await screen.findByText('Step 4 of 6')).toBeInTheDocument();
    expect(
      await screen.findByText('Not on screen right now', {}, { timeout: 6000 })
    ).toBeInTheDocument();
    // The explanation itself is still shown.
    expect(screen.getByText(/The bell shows messages for you/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(await screen.findByText('Step 5 of 6')).toBeInTheDocument();
  }, 12000);

  it('opens the step’s page, pauses when you leave it, and continues on request', async () => {
    seen();
    renderGuide('/map');
    openList();
    fireEvent.click(
      within(screen.getAllByRole('listitem')[1]).getByRole('button', { name: 'Start' })
    );
    expect(await screen.findByText('Step 1 of 6')).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/dashboard');

    fireEvent.click(screen.getByText('go to map'));
    expect(await screen.findByText('Tour paused')).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/map');

    fireEvent.click(screen.getByRole('button', { name: 'Continue tour' }));
    expect(await screen.findByText('Step 1 of 6')).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/dashboard');
  });

  it('keeps your place when you exit (Esc), and offers Resume and Restart', async () => {
    seen();
    renderGuide();
    openList();
    fireEvent.click(
      within(screen.getAllByRole('listitem')[1]).getByRole('button', { name: 'Start' })
    );
    fireEvent.click(await screen.findByRole('button', { name: /Next/ }));
    expect(await screen.findByText('Step 2 of 6')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('Step 2 of 6')).toBeNull();

    openList();
    expect(
      screen.getByText('You stopped “Understanding the dashboard” at step 2 of 6.')
    ).toBeInTheDocument();
    const item = screen.getAllByRole('listitem')[1];
    expect(within(item).getByText('In progress · step 2 of 6')).toBeInTheDocument();
    fireEvent.click(within(item).getByRole('button', { name: 'Resume' }));
    expect(await screen.findByText('Step 2 of 6')).toBeInTheDocument();
  });

  it('follows the interface language, and switching mid-tour keeps the step', async () => {
    localStorage.setItem('nbsap.lang', 'fr');
    seen();
    renderGuide();
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le guide NBSAP' }));
    expect(screen.getByRole('heading', { name: 'Visites guidées' })).toBeInTheDocument();
    fireEvent.click(
      within(screen.getAllByRole('listitem')[0]).getByRole('button', { name: 'Commencer' })
    );
    fireEvent.click(await screen.findByRole('button', { name: /Suivant/ }));
    expect(await screen.findByText('Étape 2 sur 6')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Menu principal' })).toBeInTheDocument();

    fireEvent.click(screen.getByText('to kinyarwanda'));
    expect(await screen.findByText('Intambwe ya 2 kuri 6')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Menyu nkuru' })).toBeInTheDocument();
    expect(stepDialog()).toHaveAttribute('lang', 'rw');
  });

  it('opens the mobile menu for steps that point into it', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({
      matches: q.includes('max-width'),
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    const events: boolean[] = [];
    const on = (e: Event) => events.push((e as CustomEvent<{ open: boolean }>).detail.open);
    window.addEventListener(SIDEBAR_EVENT, on);
    try {
      seen();
      renderGuide();
      openList();
      fireEvent.click(
        within(screen.getAllByRole('listitem')[0]).getByRole('button', { name: 'Start' })
      );
      fireEvent.click(await screen.findByRole('button', { name: /Next/ }));
      expect(await screen.findByText('Step 2 of 6')).toBeInTheDocument();
      expect(events).toContain(true);
    } finally {
      window.removeEventListener(SIDEBAR_EVENT, on);
      window.matchMedia = original;
    }
  });
});

describe('the guide is informational only', () => {
  it('never writes data or clicks for the user', () => {
    const dir = __dirname;
    const code = ['VirtualGuide.tsx', 'tours.ts', 'useGuideProgress.ts', 'guideDom.ts']
      .map(f => fs.readFileSync(path.join(dir, f), 'utf8'))
      .join('\n');
    expect(code).not.toMatch(
      /supabase|\.rpc\(|\.insert\(|\.update\(|\.delete\(|\.click\(\)|requestSubmit|dispatchEvent\(new MouseEvent/
    );
  });
});

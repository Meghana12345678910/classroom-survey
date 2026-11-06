import {
  act,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { AuthContext } from '../auth/auth-context';
import type { Survey } from '../lib/surveys';
import DashboardPage from './DashboardPage';

const api = vi.hoisted(() => ({
  listSurveys: vi.fn(),
  surveyResponseCount: vi.fn(),
  deleteSurvey: vi.fn(),
  archiveSurvey: vi.fn(),
  changeSurveyStatus: vi.fn(),
}));
vi.mock('../lib/surveys', async (original) => ({
  ...(await original<typeof import('../lib/surveys')>()),
  ...api,
}));
const fixture: Survey[] = [
  { id: 'draft-id', title: 'Recursion Concepts', status: 'draft' },
  { id: 'active-id', title: 'Pointer Review', status: 'active' },
  { id: 'closed-id', title: 'Array Review', status: 'closed' },
  { id: 'archived-id', title: 'Archived Quiz', status: 'archived' },
].map((survey) => ({
  description: null,
  public_slug: null,
  created_at: '2026-08-17T12:00:00Z',
  updated_at: '2026-08-17T12:00:00Z',
  ...survey,
})) as Survey[];
const signOut = vi.fn();
function CurrentPath() {
  return <p aria-label="Current path">{useLocation().pathname}</p>;
}
function renderDashboard() {
  return render(
    <MemoryRouter>
      <CurrentPath />
      <AuthContext.Provider
        value={{
          session: { user: { email: 'instructor@example.test' } } as Session,
          loading: false,
          error: null,
          signIn: vi.fn(),
          signOut,
        }}
      >
        <DashboardPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}
async function card(title = 'Recursion Concepts') {
  return within(await screen.findByRole('article', { name: title }));
}

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset());
  api.listSurveys.mockResolvedValue(fixture);
  api.surveyResponseCount.mockResolvedValue(0);
  api.deleteSurvey.mockResolvedValue(undefined);
  api.archiveSurvey.mockResolvedValue(undefined);
  api.changeSurveyStatus.mockResolvedValue(undefined);
  signOut.mockReset().mockResolvedValue(undefined);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

it('shows a loading state before displaying titles, all badges, and creation dates', async () => {
  let resolve!: (surveys: Survey[]) => void;
  api.listSurveys.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  renderDashboard();
  expect(screen.getByText('Loading surveys…')).toBeInTheDocument();
  expect(
    screen.queryByText('You have not created any surveys yet.'),
  ).not.toBeInTheDocument();
  await act(async () => resolve(fixture));
  for (const survey of fixture) {
    const item = await card(survey.title);
    expect(
      item.getByText(
        `Status: ${survey.status[0].toUpperCase()}${survey.status.slice(1)}`,
      ),
    ).toBeInTheDocument();
    expect(item.getByText(/Aug 17, 2026/)).toHaveAttribute(
      'datetime',
      survey.created_at,
    );
  }
  expect(
    screen.getByText('Signed in as instructor@example.test'),
  ).toBeInTheDocument();
});

it('provides New, Edit, Duplicate, and Results navigation without implementing destinations', async () => {
  renderDashboard();
  const draft = await card();
  expect(screen.getByRole('link', { name: 'New Survey' })).toHaveAttribute(
    'href',
    '/surveys/new',
  );
  expect(draft.getByRole('link', { name: 'Edit' })).toHaveAttribute(
    'href',
    '/surveys/draft-id/edit',
  );
  expect(draft.getByRole('link', { name: 'Duplicate' })).toHaveAttribute(
    'href',
    '/surveys/draft-id/duplicate',
  );
  expect(draft.getByRole('link', { name: 'View Results' })).toHaveAttribute(
    'href',
    '/surveys/draft-id/results',
  );
  const archived = await card('Archived Quiz');
  expect(
    archived.queryByRole('button', { name: 'Activate' }),
  ).not.toBeInTheDocument();
  expect(
    archived.queryByRole('button', { name: 'Archive' }),
  ).not.toBeInTheDocument();
  expect(
    (await card('Pointer Review')).queryByRole('link', { name: 'Edit' }),
  ).not.toBeInTheDocument();
});

it('combines case-insensitive title search and status filtering', async () => {
  renderDashboard();
  await card();
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Search by survey title'), '  REVIEW');
  expect(screen.getAllByRole('article')).toHaveLength(2);
  await user.selectOptions(screen.getByLabelText('Status'), 'closed');
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(
    screen.getByRole('article', { name: 'Array Review' }),
  ).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Status'), 'draft');
  expect(screen.getByText('No surveys match your search.')).toBeInTheDocument();
  expect(api.listSurveys).toHaveBeenCalledTimes(1);
});

it('shows the first-survey empty state', async () => {
  api.listSurveys.mockResolvedValue([]);
  renderDashboard();
  expect(
    await screen.findByText('You have not created any surveys yet.'),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Create Your First Survey' }),
  ).toHaveAttribute('href', '/surveys/new');
});

it('handles loading errors without raw details and supports retry', async () => {
  api.listSurveys
    .mockRejectedValueOnce(new Error('PRIVATE_RAW_ERROR'))
    .mockResolvedValue(fixture);
  renderDashboard();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to load surveys',
  );
  expect(screen.queryByText(/PRIVATE_RAW_ERROR/)).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Retry loading surveys' }),
  );
  await card();
  expect(api.listSurveys).toHaveBeenCalledTimes(2);
});

it('activates using the existing RPC adapter, confirms replacing the active survey, and reloads', async () => {
  api.listSurveys.mockResolvedValueOnce(fixture).mockResolvedValue(
    fixture.map((survey) => ({
      ...survey,
      status:
        survey.id === 'draft-id'
          ? 'active'
          : survey.status === 'active'
            ? 'closed'
            : survey.status,
    })),
  );
  renderDashboard();
  await userEvent.click(
    (await card()).getByRole('button', { name: 'Activate' }),
  );
  expect(window.confirm).toHaveBeenCalledWith(
    expect.stringContaining('close "Pointer Review"'),
  );
  expect(api.changeSurveyStatus).toHaveBeenCalledWith('draft-id', 'activate');
  await waitFor(() =>
    expect(screen.getByLabelText('Current path')).toHaveTextContent(
      '/surveys/draft-id/present',
    ),
  );
  expect(await screen.findByText('Survey activated.')).toBeInTheDocument();
  expect((await card()).getByText('Status: Active')).toBeInTheDocument();
  expect(
    (await card('Pointer Review')).getByText('Status: Closed'),
  ).toBeInTheDocument();
});

it('requires confirmation to close an active survey', async () => {
  renderDashboard();
  await userEvent.click(
    (await card('Pointer Review')).getByRole('button', { name: 'Close' }),
  );
  expect(window.confirm).toHaveBeenCalledWith(
    expect.stringContaining('Students will no longer be able to submit'),
  );
  expect(api.changeSurveyStatus).toHaveBeenCalledWith('active-id', 'close');
  expect(await screen.findByText('Survey closed.')).toBeInTheDocument();
});

it('archives with confirmation and preserves the search and status controls', async () => {
  renderDashboard();
  await card();
  await userEvent.type(
    screen.getByLabelText('Search by survey title'),
    'Recursion',
  );
  await userEvent.selectOptions(screen.getByLabelText('Status'), 'draft');
  await userEvent.click(
    (await card()).getByRole('button', { name: 'Archive' }),
  );
  expect(window.confirm).toHaveBeenCalledWith(
    expect.stringContaining('Existing results will be preserved'),
  );
  expect(api.archiveSurvey).toHaveBeenCalledWith('draft-id');
  expect(await screen.findByText('Survey archived.')).toBeInTheDocument();
  expect(screen.getByLabelText('Search by survey title')).toHaveValue(
    'Recursion',
  );
  expect(screen.getByLabelText('Status')).toHaveValue('draft');
});

it('warns more strongly before deleting a survey with responses', async () => {
  api.surveyResponseCount.mockResolvedValue(12);
  renderDashboard();
  await userEvent.click((await card()).getByRole('button', { name: 'Delete' }));
  expect(api.surveyResponseCount).toHaveBeenCalledWith('draft-id');
  expect(window.confirm).toHaveBeenCalledWith(
    expect.stringMatching(/12 recorded response.*Archive instead/s),
  );
  expect(api.deleteSurvey).toHaveBeenCalledWith('draft-id');
  expect(await screen.findByText('Survey deleted.')).toBeInTheDocument();
});

it.each(['Delete', 'Archive', 'Activate', 'Close'])(
  'does not mutate after canceling %s',
  async (action) => {
    vi.mocked(window.confirm).mockReturnValue(false);
    renderDashboard();
    const item = await card(
      action === 'Close' ? 'Pointer Review' : 'Recursion Concepts',
    );
    await userEvent.click(item.getByRole('button', { name: action }));
    expect(window.confirm).toHaveBeenCalled();
    expect(api.deleteSurvey).not.toHaveBeenCalled();
    expect(api.archiveSurvey).not.toHaveBeenCalled();
    expect(api.changeSurveyStatus).not.toHaveBeenCalled();
  },
);

it('does not delete when the response-count check fails', async () => {
  api.surveyResponseCount.mockRejectedValue(
    new Error('Unable to check responses.'),
  );
  renderDashboard();
  await userEvent.click((await card()).getByRole('button', { name: 'Delete' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to check responses',
  );
  expect(window.confirm).not.toHaveBeenCalled();
  expect(api.deleteSurvey).not.toHaveBeenCalled();
});

it('disables mutations while a request is pending and recovers from failure', async () => {
  let reject!: (reason: Error) => void;
  api.archiveSurvey.mockReturnValue(
    new Promise((_resolve, fail) => {
      reject = fail;
    }),
  );
  renderDashboard();
  await userEvent.click(
    (await card()).getByRole('button', { name: 'Archive' }),
  );
  expect(
    screen
      .getAllByRole('button')
      .every((button) => button.hasAttribute('disabled')),
  ).toBe(true);
  expect(screen.getByLabelText('Status')).toBeDisabled();
  await act(async () => reject(new Error('Unable to archive the survey.')));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to archive',
  );
  expect((await card()).getByRole('button', { name: 'Archive' })).toBeEnabled();
  expect(api.listSurveys).toHaveBeenCalledTimes(1);
});

it('keeps existing logout behavior', async () => {
  renderDashboard();
  await card();
  await userEvent.click(screen.getByRole('button', { name: 'Logout' }));
  expect(signOut).toHaveBeenCalledTimes(1);
});

it('combines inclusive local creation dates, title, and historical status without writing data', async () => {
  const dates = [
    '2026-08-16T12:00:00',
    '2026-08-18T12:00:00',
    '2026-08-17T23:59:59',
    '2026-08-17T00:00:00',
  ];
  api.listSurveys.mockResolvedValue(
    fixture.map((s, i) => ({
      ...s,
      created_at: new Date(dates[i]).toISOString(),
    })),
  );
  renderDashboard();
  await card();
  const user = userEvent.setup();
  // Native date inputs use ISO values; fireEvent avoids browser-specific date pickers.
  fireEvent.change(screen.getByLabelText('Created from'), {
    target: { value: '2026-08-17' },
  });
  fireEvent.change(screen.getByLabelText('Created through'), {
    target: { value: '2026-08-17' },
  });
  expect(screen.getAllByRole('article')).toHaveLength(2);
  for (const [status, title, id] of [
    ['closed', 'Array Review', 'closed-id'],
    ['archived', 'Archived Quiz', 'archived-id'],
  ]) {
    await user.selectOptions(screen.getByLabelText('Status'), status);
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(
      (await card(title)).getByRole('link', { name: 'View Results' }),
    ).toHaveAttribute('href', `/surveys/${id}/results`);
  }
  await user.type(screen.getByLabelText('Search by survey title'), '  QUIZ');
  expect(screen.getAllByRole('article')).toHaveLength(1);
  await user.type(screen.getByLabelText('Search by survey title'), ' missing');
  expect(screen.getByText('No surveys match your search.')).toBeInTheDocument();
  expect(api.listSurveys).toHaveBeenCalledTimes(1);
  expect(api.deleteSurvey).not.toHaveBeenCalled();
  expect(api.archiveSurvey).not.toHaveBeenCalled();
  expect(api.changeSurveyStatus).not.toHaveBeenCalled();
});

it('supports open date bounds, rejects reversed ranges, and restores all surveys when cleared', async () => {
  renderDashboard();
  await card();
  const from = screen.getByLabelText('Created from');
  const through = screen.getByLabelText('Created through');
  fireEvent.change(from, { target: { value: '2026-08-18' } });
  expect(screen.queryAllByRole('article')).toHaveLength(0);
  fireEvent.change(through, { target: { value: '2026-08-16' } });
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Created through must be on or after Created from.',
  );
  expect(through).toHaveAttribute('aria-invalid', 'true');
  fireEvent.change(from, { target: { value: '' } });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryAllByRole('article')).toHaveLength(0);
  fireEvent.change(through, { target: { value: '' } });
  expect(screen.getAllByRole('article')).toHaveLength(4);
});

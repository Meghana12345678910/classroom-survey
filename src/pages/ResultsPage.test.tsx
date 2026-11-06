import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import type { SurveyResults } from '../lib/results';
import ResultsPage from './ResultsPage';
const load = vi.hoisted(() => vi.fn());
const csv = vi.hoisted(() => ({
  loadSurveyCsv: vi.fn(),
  downloadSurveyCsv: vi.fn(),
}));
vi.mock('../lib/csv-export', () => csv);
vi.mock('../lib/results', () => ({ loadSurveyResults: load }));
// The real Recharts component is exercised separately; page tests verify the
// accessible numeric UI and snapshot lifecycle independently of SVG sizing.
vi.mock('../components/ResultsChart', () => ({
  default: ({ question }: { question: string }) => (
    <div role="img" aria-label={`Chart for ${question}`} />
  ),
}));
const fixture: SurveyResults = {
  survey_id: 's',
  title: 'Recursion Check',
  status: 'active',
  response_count: 3,
  questions: [
    {
      question_id: 'q1',
      question_text: 'Choose an answer',
      response_count: 2,
      unanswered_count: 1,
      unavailable_count: 0,
      choices: [
        { choice_id: 'a', choice_text: 'A', count: 2, percentage: 66.7 },
        { choice_id: 'b', choice_text: 'B', count: 0, percentage: 0 },
      ],
    },
    {
      question_id: 'q2',
      question_text: 'True or False?',
      response_count: 3,
      unanswered_count: 0,
      unavailable_count: 1,
      choices: [
        { choice_id: 't', choice_text: 'True', count: 1, percentage: 33.3 },
        { choice_id: 'f', choice_text: 'False', count: 1, percentage: 33.3 },
      ],
    },
  ],
};
function show() {
  return render(
    <MemoryRouter>
      <ResultsPage surveyId="s" />
    </MemoryRouter>,
  );
}
beforeEach(() => {
  load.mockReset().mockResolvedValue(fixture);
  csv.loadSurveyCsv.mockReset().mockResolvedValue('CSV content');
  csv.downloadSurveyCsv.mockReset();
});
it('shows title, total responses, per-question counts/percentages, and unanswered labels', async () => {
  show();
  expect(screen.getByRole('status')).toHaveTextContent('Loading results');
  expect(
    await screen.findByRole('heading', { name: 'Recursion Check' }),
  ).toBeInTheDocument();
  expect(screen.getByText('3 responses')).toBeInTheDocument();
  const table = within(
    screen.getByRole('table', {
      name: 'Choice counts and percentages for Choose an answer',
    }),
  );
  const a = within(table.getByRole('row', { name: 'A 2 66.7%' }));
  expect(a.getByRole('cell', { name: '2' })).toBeInTheDocument();
  expect(table.getByRole('row', { name: 'B 0 0.0%' })).toBeInTheDocument();
  expect(screen.getByText('Unanswered: 1')).toBeInTheDocument();
  expect(screen.getByText(/Unavailable choices: 1/)).toBeInTheDocument();
  expect(
    screen.getByText(/Percentages use all survey responses/),
  ).toBeInTheDocument();
  expect(screen.getAllByRole('img')).toHaveLength(2);
});
it('provides navigation and instructor CSV export', async () => {
  show();
  await screen.findByRole('heading', { name: 'Recursion Check' });
  expect(
    screen.getByRole('link', { name: 'Back to Dashboard' }),
  ).toHaveAttribute('href', '/dashboard');
  expect(screen.getByRole('link', { name: 'Present QR' })).toHaveAttribute(
    'href',
    '/surveys/s/present',
  );
  expect(screen.getByRole('button', { name: 'Export CSV' })).toBeEnabled();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
it('shows zero counts and a clear no-responses state', async () => {
  load.mockResolvedValue({
    ...fixture,
    response_count: 0,
    questions: [
      {
        ...fixture.questions[0],
        response_count: 0,
        unanswered_count: 0,
        choices: fixture.questions[0].choices.map((c) => ({
          ...c,
          count: 0,
          percentage: 0,
        })),
      },
    ],
  });
  show();
  expect(await screen.findByText('0 responses')).toBeInTheDocument();
  expect(screen.getByText(/No responses yet/)).toBeInTheDocument();
  expect(screen.getAllByText('0.0%')).toHaveLength(2);
});
it('handles a survey without questions', async () => {
  load.mockResolvedValue({ ...fixture, response_count: 0, questions: [] });
  show();
  expect(
    await screen.findByText('This survey has no questions.'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
it('refreshes manually and disables the button while a snapshot is loading', async () => {
  show();
  await screen.findByText('3 responses');
  let resolve!: (value: SurveyResults) => void;
  load.mockReturnValue(
    new Promise<SurveyResults>((done) => {
      resolve = done;
    }),
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Refresh Results' }),
  );
  expect(
    screen.getByRole('button', { name: 'Loading results…' }),
  ).toBeDisabled();
  expect(screen.queryByText('3 responses')).not.toBeInTheDocument();
  await act(async () => resolve({ ...fixture, title: 'Refreshed snapshot' }));
  expect(
    await screen.findByRole('heading', { name: 'Refreshed snapshot' }),
  ).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(2);
});
it('shows missing-survey errors and supports retry with Refresh Results', async () => {
  load
    .mockRejectedValueOnce(new Error('Survey not found.'))
    .mockResolvedValue(fixture);
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Survey not found',
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Refresh Results' }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Recursion Check' }),
  ).toBeInTheDocument();
});
it('removes stale figures on refresh failure and keeps a retry control', async () => {
  show();
  await screen.findByText('3 responses');
  load.mockRejectedValue(new Error('Unable to load results.'));
  await userEvent.click(
    screen.getByRole('button', { name: 'Refresh Results' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to load results',
  );
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Refresh Results' })).toBeEnabled();
});

it.each(['closed', 'archived'] as const)(
  'displays and refreshes preserved %s results without joining controls',
  async (status) => {
    load.mockResolvedValue({ ...fixture, status });
    show();
    await screen.findByText('3 responses');
    expect(
      screen.getByText(
        `Status: ${status === 'closed' ? 'Closed' : 'Archived'}`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'A 2 66.7%' })).toBeInTheDocument();
    expect(screen.getByText('Unanswered: 1')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Present QR' }),
    ).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Refresh Results' }),
    );
    await screen.findByText('3 responses');
    expect(load).toHaveBeenNthCalledWith(2, 's');
  },
);

it.each(['closed', 'archived'] as const)(
  'does not invite students to join an empty %s survey',
  async (status) => {
    load.mockResolvedValue({
      ...fixture,
      status,
      response_count: 0,
      questions: [],
    });
    show();
    expect(
      await screen.findByText('No responses recorded for this survey.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Display the QR code/)).not.toBeInTheDocument();
  },
);

it('exports once while pending and preserves the displayed results', async () => {
  show();
  expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
  await screen.findByText('3 responses');
  let resolve!: (value: string) => void;
  csv.loadSurveyCsv.mockReturnValue(
    new Promise<string>((done) => {
      resolve = done;
    }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
  expect(screen.getByRole('button', { name: /Exporting CSV/ })).toBeDisabled();
  expect(
    screen.getByRole('button', { name: 'Refresh Results' }),
  ).toBeDisabled();
  await act(async () => resolve('download data'));
  expect(csv.loadSurveyCsv).toHaveBeenCalledExactlyOnceWith('s');
  expect(csv.downloadSurveyCsv).toHaveBeenCalledExactlyOnceWith(
    'download data',
    's',
  );
  expect(screen.getByText('3 responses')).toBeInTheDocument();
});
it('shows a safe export error, keeps results, and permits retry', async () => {
  csv.loadSurveyCsv.mockRejectedValueOnce(new Error('PRIVATE'));
  show();
  await screen.findByText('3 responses');
  await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to export results',
  );
  expect(screen.queryByText(/PRIVATE/)).not.toBeInTheDocument();
  expect(csv.downloadSurveyCsv).not.toHaveBeenCalled();
  expect(screen.getByText('3 responses')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
  expect(csv.downloadSurveyCsv).toHaveBeenCalledOnce();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
it('does not download after leaving the results page', async () => {
  const view = show();
  await screen.findByText('3 responses');
  let resolve!: (value: string) => void;
  csv.loadSurveyCsv.mockReturnValue(
    new Promise<string>((done) => {
      resolve = done;
    }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
  view.unmount();
  await act(async () => resolve('data'));
  expect(csv.downloadSurveyCsv).not.toHaveBeenCalled();
});

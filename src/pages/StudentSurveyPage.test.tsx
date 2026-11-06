import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import StudentSurveyPage from './StudentSurveyPage';
import {
  StudentSubmissionError,
  type StudentSurvey,
} from '../lib/student-survey';
import { ANONYMOUS_TOKEN_KEY } from '../lib/anonymous-token';

const api = vi.hoisted(() => ({
  loadStudentSurvey: vi.fn(),
  submitStudentSurvey: vi.fn(),
}));
vi.mock('../lib/student-survey', async (original) => ({
  ...(await original<typeof import('../lib/student-survey')>()),
  ...api,
}));
const survey: StudentSurvey = {
  id: 'survey-id',
  title: 'Recursion Check',
  description: 'Please answer both questions.',
  questions: [
    {
      id: 'q1',
      question_text: 'Choose an option',
      question_type: 'multiple_choice',
      position: 1,
      choices: [
        { id: 'c1', choice_text: 'A', position: 1 },
        { id: 'c2', choice_text: 'B', position: 2 },
      ],
    },
    {
      id: 'q2',
      question_text: 'Recursion needs a base case',
      question_type: 'true_false',
      position: 2,
      choices: [
        { id: 'c3', choice_text: 'True', position: 1 },
        { id: 'c4', choice_text: 'False', position: 2 },
      ],
    },
  ],
};
function show() {
  return render(<StudentSurveyPage slug="public-slug" />);
}
async function answer() {
  await userEvent.click(await screen.findByRole('radio', { name: 'A' }));
  await userEvent.click(screen.getByRole('radio', { name: 'True' }));
}
beforeEach(() => {
  localStorage.clear();
  api.loadStudentSurvey
    .mockReset()
    .mockResolvedValue({ kind: 'active', survey });
  api.submitStudentSurvey.mockReset().mockResolvedValue(undefined);
});
afterEach(() => vi.restoreAllMocks());

it('loads a public mobile form with both question types and no login or navigation', async () => {
  show();
  expect(screen.getByRole('status')).toHaveTextContent('Loading survey');
  expect(
    await screen.findByRole('heading', { name: 'Recursion Check' }),
  ).toBeInTheDocument();
  expect(screen.getByText(survey.description!)).toBeInTheDocument();
  expect(screen.getAllByRole('group')).toHaveLength(2);
  expect(screen.getAllByRole('radio')).toHaveLength(4);
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(
    screen.getByRole('link', { name: 'Skip to main content' }),
  ).toHaveAttribute('href', '#main-content');
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
  expect(api.loadStudentSurvey).toHaveBeenCalledWith('public-slug');
});
it('requires an answer to every question and shows errors next to unanswered questions', async () => {
  show();
  await screen.findByRole('heading', { name: 'Recursion Check' });
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(screen.getByRole('alert')).toHaveTextContent('answer every question');
  expect(screen.getAllByText('Please select an answer.')).toHaveLength(2);
  expect(api.submitStudentSurvey).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('radio', { name: 'A' }));
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(screen.getAllByText('Please select an answer.')).toHaveLength(1);
  expect(api.submitStudentSurvey).not.toHaveBeenCalled();
});
it('keeps independent radio groups and records a successful submission', async () => {
  show();
  await answer();
  expect(
    within(
      screen.getByRole('group', { name: '1. Choose an option' }),
    ).getByRole('radio', { name: 'A' }),
  ).toBeChecked();
  await userEvent.click(screen.getByRole('radio', { name: 'B' }));
  expect(screen.getByRole('radio', { name: 'A' })).not.toBeChecked();
  expect(screen.getByRole('radio', { name: 'True' })).toBeChecked();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(api.submitStudentSurvey).toHaveBeenCalledWith(
    survey,
    { q1: 'c2', q2: 'c3' },
    expect.stringMatching(/^[a-f0-9]{32}$/),
  );
  expect(
    await screen.findByRole('heading', { name: 'Thank you!' }),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Your response has been recorded.'),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Submit' }),
  ).not.toBeInTheDocument();
});
it('disables choices and submission during the request', async () => {
  let resolve!: () => void;
  api.submitStudentSurvey.mockReturnValue(
    new Promise<void>((done) => {
      resolve = done;
    }),
  );
  show();
  await answer();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(screen.getByRole('button', { name: 'Submitting…' })).toBeDisabled();
  screen.getAllByRole('radio').forEach((radio) => expect(radio).toBeDisabled());
  expect(api.submitStudentSurvey).toHaveBeenCalledTimes(1);
  await act(async () => resolve());
});
it('preserves selections and the same persistent token on a network retry', async () => {
  api.submitStudentSurvey
    .mockRejectedValueOnce(
      new StudentSubmissionError('network', 'Check your connection and retry.'),
    )
    .mockResolvedValue(undefined);
  show();
  await answer();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Check your connection',
  );
  expect(screen.getByRole('radio', { name: 'A' })).toBeChecked();
  const token = api.submitStudentSurvey.mock.calls[0][2];
  expect(localStorage.getItem(ANONYMOUS_TOKEN_KEY)).toBe(token);
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(api.submitStudentSurvey.mock.calls[1][2]).toBe(token);
  expect(
    await screen.findByText('Your response has been recorded.'),
  ).toBeInTheDocument();
});
it('reuses the token after refresh and displays the server duplicate message', async () => {
  const first = show();
  await answer();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await screen.findByText('Your response has been recorded.');
  const token = api.submitStudentSurvey.mock.calls[0][2];
  first.unmount();
  api.submitStudentSurvey.mockRejectedValueOnce(
    new StudentSubmissionError('duplicate', 'duplicate'),
  );
  show();
  await answer();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(api.submitStudentSurvey.mock.calls[1][2]).toBe(token);
  expect(
    await screen.findByText(
      'You have already submitted a response to this survey.',
    ),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Submit' }),
  ).not.toBeInTheDocument();
});
it('allows the same browser token to submit to another survey', async () => {
  const first = show();
  await answer();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await screen.findByText('Your response has been recorded.');
  const token = api.submitStudentSurvey.mock.calls[0][2];
  first.unmount();
  api.loadStudentSurvey.mockResolvedValue({
    kind: 'active',
    survey: { ...survey, id: 'second-survey' },
  });
  render(<StudentSurveyPage slug="second-slug" />);
  await answer();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(api.submitStudentSurvey.mock.calls[1][0].id).toBe('second-survey');
  expect(api.submitStudentSurvey.mock.calls[1][2]).toBe(token);
  expect(
    await screen.findByText('Your response has been recorded.'),
  ).toBeInTheDocument();
});
it('does not submit with an ephemeral identity when local storage fails', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('PRIVATE_STORAGE_DETAIL');
  });
  show();
  await answer();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'storage permissions',
  );
  expect(api.submitStudentSurvey).not.toHaveBeenCalled();
  expect(screen.getByRole('radio', { name: 'A' })).toBeChecked();
  expect(screen.queryByText(/PRIVATE_STORAGE_DETAIL/)).not.toBeInTheDocument();
  vi.restoreAllMocks();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(
    await screen.findByText('Your response has been recorded.'),
  ).toBeInTheDocument();
});
it('handles survey closure between loading and submitting', async () => {
  api.submitStudentSurvey.mockRejectedValue(
    new StudentSubmissionError('closed', 'closed'),
  );
  show();
  await answer();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(
    await screen.findByText('This survey is no longer accepting responses.'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
});
it('handles a duplicate response returned by the existing RPC without another form submission', async () => {
  api.submitStudentSurvey.mockRejectedValue(
    new StudentSubmissionError('duplicate', 'duplicate'),
  );
  show();
  await answer();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(
    await screen.findByText(
      'You have already submitted a response to this survey.',
    ),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Submit' }),
  ).not.toBeInTheDocument();
});
it.each(['closed', 'not_found'] as const)(
  'shows %s without a form',
  async (kind) => {
    api.loadStudentSurvey.mockResolvedValue({ kind });
    show();
    expect(
      await screen.findByText(
        kind === 'closed'
          ? 'This survey is no longer accepting responses.'
          : 'Survey not found.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Submit' }),
    ).not.toBeInTheDocument();
  },
);
it('shows a friendly loading failure and retries', async () => {
  api.loadStudentSurvey
    .mockRejectedValueOnce(new Error('PRIVATE_RAW_DATA'))
    .mockResolvedValue({ kind: 'active', survey });
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to load the survey',
  );
  expect(screen.queryByText(/PRIVATE_RAW_DATA/)).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Retry loading survey' }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Recursion Check' }),
  ).toBeInTheDocument();
});
it('does not expose unexpected raw submission errors', async () => {
  api.submitStudentSurvey.mockRejectedValue(new Error('PRIVATE_RAW_DATA'));
  show();
  await answer();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to submit your response',
  );
  expect(screen.queryByText(/PRIVATE_RAW_DATA/)).not.toBeInTheDocument();
});

it('supports keyboard selection and submission without student navigation', async () => {
  show();
  await screen.findByRole('radio', { name: 'A' });
  const user = userEvent.setup();
  screen.getByRole('radio', { name: 'A' }).focus();
  await user.keyboard(' ');
  expect(screen.getByRole('radio', { name: 'A' })).toBeChecked();
  screen.getByRole('radio', { name: 'True' }).focus();
  await user.keyboard(' ');
  expect(screen.getByRole('radio', { name: 'True' })).toBeChecked();
  screen.getByRole('button', { name: 'Submit' }).focus();
  await user.keyboard('{Enter}');
  expect(
    await screen.findByRole('heading', { name: 'Thank you!' }),
  ).toBeInTheDocument();
});

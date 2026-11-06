import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import DuplicateSurveyPage from './DuplicateSurveyPage';
const api = vi.hoisted(() => ({
  prepareSurveyCopy: vi.fn(),
  createSurveyCopy: vi.fn(),
}));
vi.mock('../lib/survey-duplication', () => api);
const copy = {
  id: 'copy-id',
  title: 'Copy of Original',
  description: 'Details',
  updated_at: null,
  questions: [
    {
      id: 'q',
      question_text: 'Question',
      question_type: 'true_false',
      choices: [
        { id: 't', choice_text: 'True' },
        { id: 'f', choice_text: 'False' },
      ],
    },
  ],
};
function Path() {
  return <p aria-label="path">{useLocation().pathname}</p>;
}
function show() {
  return render(
    <MemoryRouter>
      <Path />
      <DuplicateSurveyPage surveyId="source" />
    </MemoryRouter>,
  );
}
beforeEach(() => {
  api.prepareSurveyCopy.mockReset().mockResolvedValue(copy);
  api.createSurveyCopy.mockReset().mockResolvedValue('copy-id');
});
it('loads a preview without writing, then creates a copy and redirects to its editor', async () => {
  show();
  expect(screen.getByRole('status')).toHaveTextContent('Loading survey');
  await screen.findByRole('heading', { name: 'Copy of Original' });
  expect(api.createSurveyCopy).not.toHaveBeenCalled();
  await userEvent.click(
    screen.getByRole('button', { name: 'Create Draft Copy' }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText('path')).toHaveTextContent(
      '/surveys/copy-id/edit',
    ),
  );
  expect(api.createSurveyCopy).toHaveBeenCalledExactlyOnceWith(copy);
});
it('locks pending creation and retries with the same copy after failure', async () => {
  show();
  await screen.findByText('Copy of Original');
  let reject!: (error: Error) => void;
  api.createSurveyCopy.mockReturnValueOnce(
    new Promise((_done, fail) => {
      reject = fail;
    }),
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Create Draft Copy' }),
  );
  expect(
    screen.getByRole('button', { name: 'Creating copy...' }),
  ).toBeDisabled();
  await act(async () => reject(new Error('PRIVATE')));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Unable to confirm the copy',
  );
  expect(screen.queryByText('PRIVATE')).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Create Draft Copy' }),
  );
  expect(api.createSurveyCopy.mock.calls[1][0]).toBe(copy);
});
it('supports retrying a failed source load without writing', async () => {
  api.prepareSurveyCopy.mockRejectedValueOnce(new Error('PRIVATE'));
  show();
  await screen.findByRole('alert');
  await userEvent.click(
    screen.getByRole('button', { name: 'Retry loading survey' }),
  );
  await screen.findByText('Copy of Original');
  expect(api.createSurveyCopy).not.toHaveBeenCalled();
});
it('blocks incomplete legacy content instead of persisting a partial copy', async () => {
  api.prepareSurveyCopy.mockResolvedValue({ ...copy, questions: [] });
  show();
  await screen.findByText('Copy of Original');
  expect(screen.getByRole('alert')).toHaveTextContent('incomplete');
  expect(
    screen.getByRole('button', { name: 'Create Draft Copy' }),
  ).toBeDisabled();
});
it('does not navigate after leaving during a pending save', async () => {
  const view = show();
  await screen.findByText('Copy of Original');
  let resolve!: (id: string) => void;
  api.createSurveyCopy.mockReturnValue(
    new Promise<string>((done) => {
      resolve = done;
    }),
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Create Draft Copy' }),
  );
  view.unmount();
  await act(async () => resolve('copy-id'));
});

import { act, render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import SurveyEditorPage from './SurveyEditorPage';
import { newDraft, type LoadedEditor } from '../lib/survey-editor';

const api = vi.hoisted(() => ({ loadEditor: vi.fn(), saveDraft: vi.fn() }));
const activate = vi.hoisted(() => vi.fn());
vi.mock('../lib/surveys', async (original) => ({
  ...(await original<typeof import('../lib/surveys')>()),
  changeSurveyStatus: activate,
}));
vi.mock('../lib/survey-editor', async (original) => ({
  ...(await original<typeof import('../lib/survey-editor')>()),
  ...api,
}));
function fixture(): LoadedEditor {
  const draft = newDraft();
  draft.title = 'Existing survey';
  draft.questions[0].question_text = 'Question A';
  draft.questions[0].choices[0].choice_text = 'Alpha';
  draft.questions[0].choices[1].choice_text = 'Beta';
  return {
    ...draft,
    status: 'draft',
    responseCount: 0,
    updated_at: '2026-11-01T12:00:00Z',
  };
}
function show(id?: string) {
  return render(
    <MemoryRouter>
      <SurveyEditorPage surveyId={id} />
    </MemoryRouter>,
  );
}
function CurrentPath() {
  return <p aria-label="Current path">{useLocation().pathname}</p>;
}
beforeEach(() => {
  activate.mockReset().mockResolvedValue(undefined);
  api.loadEditor.mockReset().mockResolvedValue(fixture());
  api.saveDraft.mockReset().mockImplementation(async (draft) => ({
    id: draft.id,
    updated_at: '2026-11-05T12:00:00Z',
  }));
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

it('starts a new draft with title, optional description, and two choices', () => {
  show();
  expect(screen.getByLabelText('Survey Title')).toHaveValue('');
  expect(screen.getByLabelText('Description (optional)')).toBeInTheDocument();
  expect(screen.getByLabelText('Type')).toHaveValue('multiple_choice');
  expect(screen.getAllByLabelText(/Choice \d/)).toHaveLength(2);
  expect(api.loadEditor).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Activate' })).toBeInTheDocument();
});
it('shows field validation and never saves invalid data', async () => {
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
  expect(screen.getByText('Enter a survey title.')).toBeInTheDocument();
  expect(screen.getByText('Enter question text.')).toBeInTheDocument();
  expect(screen.getAllByText('Enter choice text.')).toHaveLength(2);
  expect(api.saveDraft).not.toHaveBeenCalled();
});
it('creates a new draft and replaces the URL with its edit route', async () => {
  render(
    <MemoryRouter initialEntries={['/surveys/new']}>
      <SurveyEditorPage />
      <CurrentPath />
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Survey Title'), 'New test survey');
  await user.type(screen.getByLabelText('Question text'), 'Choose one');
  await user.type(screen.getByLabelText('Choice 1'), 'A');
  await user.type(screen.getByLabelText('Choice 2'), 'B');
  await user.click(screen.getByRole('button', { name: 'Save Draft' }));
  expect(api.saveDraft).toHaveBeenCalledTimes(1);
  const saved = api.saveDraft.mock.calls[0][0];
  await waitFor(() =>
    expect(screen.getByLabelText('Current path')).toHaveTextContent(
      `/surveys/${saved.id}/edit`,
    ),
  );
  expect(saved.updated_at).toBeNull();
});
it('loads existing data and saves as Draft with its concurrency timestamp', async () => {
  show('existing-id');
  expect(screen.getByRole('status')).toHaveTextContent('Loading survey');
  await screen.findByDisplayValue('Existing survey');
  await userEvent.type(
    screen.getByLabelText('Description (optional)'),
    'Updated description',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
  expect(api.saveDraft).toHaveBeenCalledWith(
    expect.objectContaining({
      title: 'Existing survey',
      description: 'Updated description',
      updated_at: '2026-11-01T12:00:00Z',
    }),
  );
  expect(await screen.findByText('Saved as Draft.')).toBeInTheDocument();
});
it('saves before activation, then navigates to presentation', async () => {
  render(
    <MemoryRouter initialEntries={['/surveys/existing-id/edit']}>
      <SurveyEditorPage surveyId="existing-id" />
      <CurrentPath />
    </MemoryRouter>,
  );
  await screen.findByDisplayValue('Existing survey');
  await userEvent.click(screen.getByRole('button', { name: 'Activate' }));
  expect(window.confirm).toHaveBeenCalledWith(
    expect.stringContaining('currently active survey will be closed'),
  );
  const saved = api.saveDraft.mock.calls[0][0];
  expect(activate).toHaveBeenCalledWith(saved.id, 'activate');
  expect(activate.mock.invocationCallOrder[0]).toBeGreaterThan(
    api.saveDraft.mock.invocationCallOrder[0],
  );
  await waitFor(() =>
    expect(screen.getByLabelText('Current path')).toHaveTextContent(
      `/surveys/${saved.id}/present`,
    ),
  );
});
it('does not save or activate when activation confirmation is canceled', async () => {
  show('existing-id');
  await screen.findByDisplayValue('Existing survey');
  vi.mocked(window.confirm).mockReturnValue(false);
  await userEvent.click(screen.getByRole('button', { name: 'Activate' }));
  expect(api.saveDraft).not.toHaveBeenCalled();
  expect(activate).not.toHaveBeenCalled();
});
it('does not activate after a failed draft save', async () => {
  api.saveDraft.mockRejectedValue(
    new Error('Unable to save. Your edits are still here.'),
  );
  show('existing-id');
  await screen.findByDisplayValue('Existing survey');
  await userEvent.click(screen.getByRole('button', { name: 'Activate' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to save');
  expect(activate).not.toHaveBeenCalled();
});
it('keeps the saved Draft and form when activation fails', async () => {
  activate.mockRejectedValue(
    new Error('Unable to activate. Please try again.'),
  );
  show('existing-id');
  await screen.findByDisplayValue('Existing survey');
  await userEvent.click(screen.getByRole('button', { name: 'Activate' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to activate',
  );
  expect(screen.getByText('Saved as Draft.')).toBeInTheDocument();
  expect(screen.getByLabelText('Survey Title')).toHaveValue('Existing survey');
});
it('preserves question and choice text while adding and reordering', async () => {
  show('existing-id');
  await screen.findByDisplayValue('Existing survey');
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Add Question' }));
  let second = within(screen.getByRole('region', { name: 'Question 2' }));
  await user.type(second.getByLabelText('Question text'), 'Question B');
  await user.click(second.getByRole('button', { name: 'Move question 2 up' }));
  expect(
    within(screen.getByRole('region', { name: 'Question 1' })).getByLabelText(
      'Question text',
    ),
  ).toHaveValue('Question B');
  second = within(screen.getByRole('region', { name: 'Question 2' }));
  expect(second.getByLabelText('Question text')).toHaveValue('Question A');
  await user.click(second.getByRole('button', { name: 'Move choice 2 up' }));
  expect(second.getByLabelText('Choice 1')).toHaveValue('Beta');
  expect(second.getByLabelText('Choice 2')).toHaveValue('Alpha');
  await user.click(second.getByRole('button', { name: 'Add Choice' }));
  expect(second.getAllByLabelText(/Choice \d/)).toHaveLength(3);
});
it('supports True / False and confirms replacement of existing choices', async () => {
  show('existing-id');
  await screen.findByDisplayValue('Existing survey');
  vi.mocked(window.confirm).mockReturnValueOnce(false);
  await userEvent.selectOptions(screen.getByLabelText('Type'), 'true_false');
  expect(screen.getByLabelText('Type')).toHaveValue('multiple_choice');
  await userEvent.selectOptions(screen.getByLabelText('Type'), 'true_false');
  expect(screen.getByLabelText('Choice 1')).toHaveValue('True');
  expect(screen.getByLabelText('Choice 1')).toHaveAttribute('readonly');
  expect(screen.getByLabelText('Choice 2')).toHaveValue('False');
  expect(
    screen.queryByRole('button', { name: 'Add Choice' }),
  ).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
  expect(api.saveDraft).toHaveBeenCalledWith(
    expect.objectContaining({
      questions: [expect.objectContaining({ question_type: 'true_false' })],
    }),
  );
});
it('confirms deletions, allows cancellation, and validates minimum contents', async () => {
  show('existing-id');
  await screen.findByDisplayValue('Existing survey');
  vi.mocked(window.confirm).mockReturnValueOnce(false);
  await userEvent.click(
    screen.getByRole('button', { name: 'Delete choice 1' }),
  );
  expect(screen.getAllByLabelText(/Choice \d/)).toHaveLength(2);
  await userEvent.click(
    screen.getByRole('button', { name: 'Delete choice 1' }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
  expect(screen.getByText('Add at least two choices.')).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Delete Question' }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
  expect(screen.getByText('Add at least one question.')).toBeInTheDocument();
  expect(api.saveDraft).not.toHaveBeenCalled();
});
it.each([
  { status: 'active', responseCount: 0, message: /Close this survey/ },
  { status: 'archived', responseCount: 0, message: /Archived surveys/ },
  { status: 'closed', responseCount: 2, message: /has responses/ },
])('locks a $status survey with $responseCount responses', async (state) => {
  api.loadEditor.mockResolvedValue({ ...fixture(), ...state });
  show('existing-id');
  expect(await screen.findByRole('alert')).toHaveTextContent(state.message);
  expect(screen.getByLabelText('Survey Title')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Save Draft' })).toBeDisabled();
  expect(api.saveDraft).not.toHaveBeenCalled();
});
it('allows editing a closed survey without responses', async () => {
  api.loadEditor.mockResolvedValue({ ...fixture(), status: 'closed' });
  show('existing-id');
  await screen.findByDisplayValue('Existing survey');
  expect(screen.getByRole('button', { name: 'Save Draft' })).toBeEnabled();
});
it('retains edits on save failure and disables duplicate saves while pending', async () => {
  let reject!: (error: Error) => void;
  api.saveDraft.mockReturnValue(
    new Promise((_resolve, fail) => {
      reject = fail;
    }),
  );
  show('existing-id');
  await screen.findByDisplayValue('Existing survey');
  await userEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
  expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  expect(screen.getByLabelText('Survey Title')).toBeDisabled();
  await act(async () =>
    reject(new Error('Save failed. Your edits are still here.')),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('Save failed');
  expect(screen.getByLabelText('Survey Title')).toHaveValue('Existing survey');
});
it('handles missing surveys without displaying an editable form', async () => {
  api.loadEditor.mockRejectedValue(new Error('Survey not found.'));
  show('missing');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Survey not found',
  );
  expect(
    screen.queryByRole('button', { name: 'Save Draft' }),
  ).not.toBeInTheDocument();
});

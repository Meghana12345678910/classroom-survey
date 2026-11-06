import { beforeEach, expect, it, vi } from 'vitest';
import {
  archiveSurvey,
  changeSurveyStatus,
  deleteSurvey,
  listSurveys,
  surveyResponseCount,
} from './surveys';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  select: vi.fn(),
  order: vi.fn(),
  eq: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  single: vi.fn(),
}));
vi.mock('./supabase', () => ({
  getSupabaseClient: () => ({ from: mocks.from, rpc: mocks.rpc }),
}));
const chain = {
  ...mocks,
  count: 3 as number | null,
  error: null as { message: string } | null,
};
beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
  for (const mock of [
    mocks.from,
    mocks.select,
    mocks.eq,
    mocks.update,
    mocks.delete,
  ])
    mock.mockReturnValue(chain);
  mocks.order.mockResolvedValue({ data: [], error: null });
  mocks.single.mockResolvedValue({ data: { id: 'survey-id' }, error: null });
  mocks.rpc.mockResolvedValue({ data: { id: 'survey-id' }, error: null });
  chain.count = 3;
  chain.error = null;
});

it('loads surveys newest first from the existing surveys table', async () => {
  expect(await listSurveys()).toEqual([]);
  expect(mocks.from).toHaveBeenCalledWith('surveys');
  expect(mocks.select).toHaveBeenCalledWith('*');
  expect(mocks.order).toHaveBeenCalledWith('created_at', { ascending: false });
});

it('gets only an exact response count for the selected survey', async () => {
  expect(await surveyResponseCount('survey-id')).toBe(3);
  expect(mocks.from).toHaveBeenCalledWith('responses');
  expect(mocks.select).toHaveBeenCalledWith('id', {
    count: 'exact',
    head: true,
  });
  expect(mocks.eq).toHaveBeenCalledWith('survey_id', 'survey-id');
});

it('fails safely when the response count is unavailable', async () => {
  chain.count = null;
  await expect(surveyResponseCount('survey-id')).rejects.toThrow(
    'The survey has not been deleted',
  );
});

it('archives without deleting responses or answers', async () => {
  await archiveSurvey('survey-id');
  expect(mocks.from).toHaveBeenCalledTimes(1);
  expect(mocks.from).toHaveBeenCalledWith('surveys');
  expect(mocks.update).toHaveBeenCalledWith({ status: 'archived' });
  expect(mocks.eq).toHaveBeenCalledWith('id', 'survey-id');
  expect(mocks.single).toHaveBeenCalled();
  expect(mocks.delete).not.toHaveBeenCalled();
});

it('deletes only the selected survey and relies on existing database cascades', async () => {
  await deleteSurvey('survey-id');
  expect(mocks.from).toHaveBeenCalledTimes(1);
  expect(mocks.from).toHaveBeenCalledWith('surveys');
  expect(mocks.delete).toHaveBeenCalled();
  expect(mocks.eq).toHaveBeenCalledWith('id', 'survey-id');
  expect(mocks.single).toHaveBeenCalled();
});

it.each(['activate', 'close'] as const)(
  'uses the existing %s_survey RPC with the correct argument',
  async (action) => {
    await changeSurveyStatus('survey-id', action);
    expect(mocks.rpc).toHaveBeenCalledWith(`${action}_survey`, {
      p_survey_id: 'survey-id',
    });
    expect(mocks.from).not.toHaveBeenCalled();
  },
);

it('maps activation validation errors to a helpful message', async () => {
  mocks.rpc.mockResolvedValue({
    data: null,
    error: { message: 'SURVEY_HAS_NO_QUESTIONS' },
  });
  await expect(changeSurveyStatus('survey-id', 'activate')).rejects.toThrow(
    'Add at least one question',
  );
});

it('does not show raw database errors from lifecycle RPCs', async () => {
  mocks.rpc.mockResolvedValue({
    data: null,
    error: { message: 'PRIVATE_DATABASE_DETAIL' },
  });
  await expect(changeSurveyStatus('survey-id', 'activate')).rejects.toThrow(
    'Unable to update the survey. Please refresh and try again.',
  );
});

it('rejects unconfirmed lifecycle updates', async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: null });
  await expect(changeSurveyStatus('survey-id', 'close')).rejects.toThrow(
    'Unable to confirm',
  );
});

it('sanitizes loading and mutation errors including zero rows changed', async () => {
  mocks.order.mockRejectedValue(new Error('PRIVATE_DATABASE_DETAIL'));
  await expect(listSurveys()).rejects.toThrow(
    'Unable to load surveys. Check your connection and try again.',
  );
  mocks.single.mockResolvedValue({
    data: null,
    error: { message: 'PRIVATE_DATABASE_DETAIL' },
  });
  await expect(deleteSurvey('survey-id')).rejects.toThrow(
    'Unable to delete the survey. Please refresh and try again.',
  );
  await expect(archiveSurvey('survey-id')).rejects.toThrow(
    'Unable to archive the survey. Please refresh and try again.',
  );
});

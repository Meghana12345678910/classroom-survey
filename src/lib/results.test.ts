import { beforeEach, expect, it, vi } from 'vitest';
import { loadSurveyResults, type SurveyResults } from './results';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('./supabase', () => ({ getSupabaseClient: () => ({ rpc }) }));
const fixture: SurveyResults = {
  survey_id: 's',
  title: 'Results',
  status: 'active',
  response_count: 3,
  questions: [
    {
      question_id: 'q',
      question_text: 'Choose',
      response_count: 2,
      unanswered_count: 1,
      unavailable_count: 0,
      choices: [
        { choice_id: 'a', choice_text: 'A', count: 2, percentage: 66.7 },
        { choice_id: 'b', choice_text: 'B', count: 0, percentage: 0 },
      ],
    },
  ],
};
beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ data: fixture, error: null });
});
it('loads one instructor-only aggregate snapshot for the requested survey', async () => {
  expect(await loadSurveyResults('s')).toEqual(fixture);
  expect(rpc).toHaveBeenCalledOnce();
  expect(rpc).toHaveBeenCalledWith('get_survey_results', { p_survey_id: 's' });
});
it('accepts a zero-response snapshot without NaN percentages', async () => {
  rpc.mockResolvedValue({
    data: {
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
    },
    error: null,
  });
  expect((await loadSurveyResults('s')).response_count).toBe(0);
});
it.each([
  [{ code: 'PGRST202' }, /not configured/],
  [{ message: 'SURVEY_NOT_FOUND' }, /Survey not found/],
  [{ code: '42501' }, /Instructor authentication/],
  [{ message: 'PRIVATE_RAW_ERROR' }, /Unable to load results/],
])('maps RPC errors safely: %j', async (error, message) => {
  rpc.mockResolvedValue({ data: null, error });
  await expect(loadSurveyResults('s')).rejects.toThrow(message);
});
it('sanitizes rejected network requests', async () => {
  rpc.mockRejectedValue(new Error('PRIVATE_RAW_ERROR'));
  await expect(loadSurveyResults('s')).rejects.toThrow(
    'Unable to load results. Check your connection and try again.',
  );
});
it.each([
  null,
  {},
  { ...fixture, survey_id: 'different' },
  { ...fixture, response_count: -1 },
  { ...fixture, questions: [{ ...fixture.questions[0], unanswered_count: 5 }] },
  {
    ...fixture,
    questions: [
      {
        ...fixture.questions[0],
        choices: [{ ...fixture.questions[0].choices[0], percentage: NaN }],
      },
    ],
  },
  { ...fixture, questions: [{ ...fixture.questions[0], response_count: 3 }] },
])('rejects malformed or inconsistent snapshots', async (data) => {
  rpc.mockResolvedValue({ data, error: null });
  await expect(loadSurveyResults('s')).rejects.toThrow(
    'Unable to read these results',
  );
});

it.each(['closed', 'archived'] as const)(
  'reads %s snapshots through the same read-only RPC',
  async (status) => {
    rpc.mockResolvedValue({ data: { ...fixture, status }, error: null });
    expect(await loadSurveyResults('s')).toEqual({ ...fixture, status });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('get_survey_results', {
      p_survey_id: 's',
    });
  },
);

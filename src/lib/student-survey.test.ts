import { beforeEach, expect, it, vi } from 'vitest';
import {
  loadStudentSurvey,
  newSubmissionRequestToken,
  submitStudentSurvey,
  type StudentSurvey,
} from './student-survey';
const api = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock('./supabase', () => ({ getPublicSupabaseClient: () => api }));
const survey: StudentSurvey = {
  id: 's',
  title: 'Test',
  description: null,
  questions: [
    {
      id: 'q',
      question_text: 'Question',
      question_type: 'multiple_choice',
      position: 1,
      choices: [
        { id: 'a', choice_text: 'A', position: 1 },
        { id: 'b', choice_text: 'B', position: 2 },
      ],
    },
  ],
};
beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset());
  api.from.mockReturnValue(api);
  api.select.mockReturnValue(api);
  api.eq.mockReturnValue(api);
  api.maybeSingle.mockResolvedValue({ data: survey, error: null });
  api.rpc.mockResolvedValue({
    data: { success: true, response_id: 'response-id' },
    error: null,
  });
});
it('queries only active survey content by public slug without fetching results', async () => {
  expect(await loadStudentSurvey('slug')).toMatchObject({
    kind: 'active',
    survey: { id: 's' },
  });
  expect(api.from).toHaveBeenCalledTimes(1);
  expect(api.from).toHaveBeenCalledWith('surveys');
  expect(api.eq).toHaveBeenCalledWith('public_slug', 'slug');
  expect(api.eq).toHaveBeenCalledWith('status', 'active');
  expect(api.select.mock.calls[0][0]).not.toMatch(
    /responses|answers|anonymous_token/,
  );
});
it('sorts questions and choices by position', async () => {
  api.maybeSingle.mockResolvedValue({
    data: {
      ...survey,
      questions: [
        { ...survey.questions[0], id: 'q2', position: 2 },
        {
          ...survey.questions[0],
          choices: [...survey.questions[0].choices].reverse(),
        },
      ],
    },
    error: null,
  });
  const result = await loadStudentSurvey('slug');
  if (result.kind !== 'active') throw new Error();
  expect(result.survey.questions.map((q) => q.id)).toEqual(['q', 'q2']);
  expect(result.survey.questions[0].choices[0].id).toBe('a');
});
it.each(['closed', 'not_found'])(
  'uses only the status lookup when active content is hidden: %s',
  async (kind) => {
    api.maybeSingle.mockResolvedValue({ data: null, error: null });
    api.rpc.mockResolvedValue({ data: kind, error: null });
    expect(await loadStudentSurvey('slug')).toEqual({ kind });
    expect(api.rpc).toHaveBeenCalledWith('get_public_survey_status', {
      p_public_slug: 'slug',
    });
  },
);
it('fails safely if status provisioning is missing or the lifecycle changes mid-load', async () => {
  api.maybeSingle.mockResolvedValue({ data: null, error: null });
  api.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } });
  await expect(loadStudentSurvey('slug')).rejects.toThrow('Unable to load');
  api.rpc.mockResolvedValue({ data: 'active', error: null });
  await expect(loadStudentSurvey('slug')).rejects.toThrow('Unable to load');
});
it('rejects an invalid route slug without querying Supabase', async () => {
  expect(await loadStudentSurvey('../admin')).toEqual({ kind: 'not_found' });
  expect(api.from).not.toHaveBeenCalled();
});
it('uses only the existing atomic RPC and sends exactly one choice per question', async () => {
  await submitStudentSurvey(
    survey,
    { q: 'b', extra: 'ignored' },
    'request-token-0001',
  );
  expect(api.rpc).toHaveBeenCalledWith('submit_survey_response', {
    p_survey_id: 's',
    p_anonymous_token: 'request-token-0001',
    p_answers: [{ question_id: 'q', choice_id: 'b' }],
  });
  expect(api.from).not.toHaveBeenCalled();
});
it('blocks missing or foreign choice answers before sending', async () => {
  await expect(submitStudentSurvey(survey, {}, 'token')).rejects.toThrow(
    'every question',
  );
  await expect(
    submitStudentSurvey(survey, { q: 'foreign' }, 'token'),
  ).rejects.toThrow('every question');
  expect(api.rpc).not.toHaveBeenCalled();
});
it.each([
  ['SURVEY_NOT_ACTIVE', 'closed'],
  ['DUPLICATE_RESPONSE', 'duplicate'],
  ['INVALID_QUESTION', 'validation'],
  ['INVALID_CHOICE', 'validation'],
  ['MISSING_REQUIRED_ANSWER', 'validation'],
  ['RAW_PRIVATE_DETAIL', 'network'],
])('maps RPC error %s to a safe %s state', async (message, code) => {
  api.rpc.mockResolvedValue({ data: null, error: { message } });
  await expect(
    submitStudentSurvey(survey, { q: 'a' }, 'token'),
  ).rejects.toMatchObject({ code });
});
it('does not confirm success for malformed responses or rejected network requests', async () => {
  api.rpc.mockResolvedValue({ data: {}, error: null });
  await expect(
    submitStudentSurvey(survey, { q: 'a' }, 'token'),
  ).rejects.toThrow('Unable to confirm');
  api.rpc.mockRejectedValue(new Error('RAW_PRIVATE_DETAIL'));
  await expect(
    submitStudentSurvey(survey, { q: 'a' }, 'token'),
  ).rejects.toThrow('Check your connection');
});
it('generates a valid in-memory request token without persistence', () => {
  expect(newSubmissionRequestToken()).toMatch(/^[a-f0-9]{32}$/);
  expect(newSubmissionRequestToken()).not.toBe(newSubmissionRequestToken());
});

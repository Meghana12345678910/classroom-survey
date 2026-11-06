import { beforeEach, expect, it, vi } from 'vitest';
import {
  loadEditor,
  newDraft,
  saveDraft,
  validateDraft,
} from './survey-editor';
const api = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  single: vi.fn(),
}));
vi.mock('./supabase', () => ({ getSupabaseClient: () => api }));
beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset());
  api.from.mockReturnValue(api);
  api.select.mockReturnValue(api);
  api.eq.mockReturnValue(api);
});
function validDraft() {
  const draft = newDraft();
  draft.title = ' Title ';
  draft.description = ' ';
  draft.questions[0].question_text = ' Question ';
  draft.questions[0].choices.forEach((c, i) => {
    c.choice_text = `Choice ${i + 1}`;
  });
  return draft;
}
it('validates empty drafts and malformed True / False choices', () => {
  expect(validateDraft(newDraft()).title).toBeDefined();
  const draft = validDraft();
  expect(validateDraft(draft)).toEqual({});
  draft.questions[0].question_type = 'true_false';
  expect(
    validateDraft(draft)[`${draft.questions[0].id}-choices`],
  ).toBeDefined();
});
it('saves the entire ordered payload in one RPC without direct table writes', async () => {
  const draft = validDraft();
  api.rpc.mockResolvedValue({
    data: { id: draft.id, updated_at: 'now' },
    error: null,
  });
  await saveDraft(draft);
  expect(api.rpc).toHaveBeenCalledWith(
    'save_survey_draft',
    expect.objectContaining({
      p_survey_id: draft.id,
      p_title: 'Title',
      p_description: null,
      p_expected_updated_at: null,
      p_questions: [
        expect.objectContaining({
          id: draft.questions[0].id,
          question_text: 'Question',
        }),
      ],
    }),
  );
  expect(api.from).not.toHaveBeenCalled();
});
it('never sends invalid drafts', async () => {
  await expect(saveDraft(newDraft())).rejects.toThrow('marked fields');
  expect(api.rpc).not.toHaveBeenCalled();
});
it.each([
  [{ code: 'PGRST202' }, /not configured/],
  [{ message: 'SURVEY_CHANGED' }, /changed in another tab/],
  [{ message: 'SURVEY_ACTIVE' }, /Close this survey/],
  [{ message: 'PRIVATE_RAW_DETAIL' }, /Unable to save the survey/],
])('maps save errors without exposing raw data: %j', async (error, message) => {
  api.rpc.mockResolvedValue({ error });
  await expect(saveDraft(validDraft())).rejects.toThrow(message);
});
it('loads nested questions/choices in position order and checks responses', async () => {
  api.single.mockResolvedValue({
    data: {
      id: 'id',
      title: 'Survey',
      description: null,
      status: 'draft',
      updated_at: 'time',
      questions: [
        {
          id: 'q2',
          question_text: 'Second',
          question_type: 'multiple_choice',
          position: 2,
          choices: [],
        },
        {
          id: 'q1',
          question_text: 'First',
          question_type: 'multiple_choice',
          position: 1,
          choices: [
            { id: 'c2', choice_text: 'B', position: 2 },
            { id: 'c1', choice_text: 'A', position: 1 },
          ],
        },
      ],
    },
    error: null,
  });
  api.eq
    .mockReturnValueOnce(api)
    .mockResolvedValueOnce({ count: 0, error: null });
  const result = await loadEditor('id');
  expect(result.questions.map((q) => q.id)).toEqual(['q1', 'q2']);
  expect(result.questions[0].choices.map((c) => c.id)).toEqual(['c1', 'c2']);
  expect(api.from).toHaveBeenCalledWith('responses');
});
it('sanitizes loader failures', async () => {
  api.single.mockRejectedValue(new Error('PRIVATE_RAW_DETAIL'));
  await expect(loadEditor('id')).rejects.toThrow(
    'Unable to load the survey. Check your connection and try again.',
  );
});

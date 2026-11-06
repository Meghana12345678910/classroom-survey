import { beforeEach, expect, it, vi } from 'vitest';
import { prepareSurveyCopy, createSurveyCopy } from './survey-duplication';
import type { LoadedEditor } from './survey-editor';
const api = vi.hoisted(() => ({ loadEditor: vi.fn(), saveDraft: vi.fn() }));
vi.mock('./survey-editor', () => api);
const source: LoadedEditor = {
  id: 'source',
  title: 'Original',
  description: 'Description',
  updated_at: 'old',
  status: 'archived',
  responseCount: 42,
  questions: [
    {
      id: 'q1',
      question_text: 'Choose',
      question_type: 'multiple_choice',
      choices: [
        { id: 'a', choice_text: 'A' },
        { id: 'b', choice_text: 'B' },
      ],
    },
    {
      id: 'q2',
      question_text: 'True?',
      question_type: 'true_false',
      choices: [
        { id: 't', choice_text: 'True' },
        { id: 'f', choice_text: 'False' },
      ],
    },
  ],
};
beforeEach(() => {
  api.loadEditor.mockReset().mockResolvedValue(structuredClone(source));
  api.saveDraft.mockReset().mockResolvedValue({});
});
it.each(['draft', 'active', 'closed', 'archived'])(
  'prepares a fresh ordered copy of a %s survey without results or lifecycle metadata',
  async (status) => {
    api.loadEditor.mockResolvedValue({ ...source, status });
    const copy = await prepareSurveyCopy('source');
    expect(copy.title).toBe('Copy of Original');
    expect(copy.description).toBe('Description');
    expect(copy.updated_at).toBeNull();
    expect(copy).not.toHaveProperty('status');
    expect(copy).not.toHaveProperty('responseCount');
    expect(copy).not.toHaveProperty('public_slug');
    const ids = [
      copy.id,
      ...copy.questions.flatMap((q) => [q.id, ...q.choices.map((c) => c.id)]),
    ];
    expect(new Set(ids).size).toBe(7);
    expect(
      ids.every(
        (id) => !['source', 'q1', 'q2', 'a', 'b', 't', 'f'].includes(id),
      ),
    ).toBe(true);
    expect(copy.questions.map((q) => q.question_text)).toEqual([
      'Choose',
      'True?',
    ]);
    expect(copy.questions[1].choices.map((c) => c.choice_text)).toEqual([
      'True',
      'False',
    ]);
    expect(api.saveDraft).not.toHaveBeenCalled();
  },
);
it('persists through the existing atomic draft RPC wrapper without modifying the source', async () => {
  const copy = await prepareSurveyCopy('source');
  expect(await createSurveyCopy(copy)).toBe(copy.id);
  expect(api.saveDraft).toHaveBeenCalledExactlyOnceWith(copy);
  expect(source.id).toBe('source');
  expect(source.questions[0].id).toBe('q1');
});
it('recovers a committed save whose HTTP response was lost', async () => {
  const copy = await prepareSurveyCopy('source');
  api.saveDraft.mockRejectedValue(new Error('network'));
  api.loadEditor.mockResolvedValue({
    ...copy,
    updated_at: 'new',
    status: 'draft',
    responseCount: 0,
  });
  expect(await createSurveyCopy(copy)).toBe(copy.id);
  expect(api.loadEditor).toHaveBeenLastCalledWith(copy.id);
});
it.each([
  { title: 'Other' },
  { status: 'active' },
  { responseCount: 1 },
  { questions: [] },
])(
  'does not accept a mismatched or modified recovery copy: %j',
  async (changes) => {
    const copy = await prepareSurveyCopy('source');
    api.saveDraft.mockRejectedValue(new Error('PRIVATE'));
    api.loadEditor.mockResolvedValue({
      ...copy,
      status: 'draft',
      responseCount: 0,
      ...changes,
    });
    await expect(createSurveyCopy(copy)).rejects.toThrow(
      'Unable to confirm the copy',
    );
  },
);
it('sanitizes missing recovery data without creating another identity', async () => {
  const copy = await prepareSurveyCopy('source');
  api.saveDraft.mockRejectedValue(new Error('PRIVATE'));
  api.loadEditor.mockRejectedValue(new Error('PRIVATE'));
  await expect(createSurveyCopy(copy)).rejects.toThrow(
    'Unable to confirm the copy',
  );
  await expect(createSurveyCopy(copy)).rejects.toThrow(
    'Unable to confirm the copy',
  );
  expect(
    api.saveDraft.mock.calls.every(([draft]) => draft.id === copy.id),
  ).toBe(true);
});

import { loadEditor, saveDraft, type EditorDraft } from './survey-editor';

export async function prepareSurveyCopy(
  sourceId: string,
): Promise<EditorDraft> {
  const source = await loadEditor(sourceId);
  return {
    id: crypto.randomUUID(),
    title: `Copy of ${source.title}`,
    description: source.description,
    updated_at: null,
    questions: source.questions.map((q) => ({
      id: crypto.randomUUID(),
      question_text: q.question_text,
      question_type: q.question_type,
      choices: q.choices.map((c) => ({
        id: crypto.randomUUID(),
        choice_text: c.choice_text,
      })),
    })),
  };
}

export async function createSurveyCopy(draft: EditorDraft): Promise<string> {
  try {
    await saveDraft(draft);
    return draft.id;
  } catch {
    // A lost HTTP response may hide a committed save. Reuse the same identity
    // and verify its contents rather than creating another survey on retry.
    try {
      const existing = await loadEditor(draft.id);
      const normalized = draft.questions.map((q) => ({
        ...q,
        question_text: q.question_text.trim(),
        choices: q.choices.map((c) => ({
          ...c,
          choice_text: c.choice_text.trim(),
        })),
      }));
      if (
        existing.status === 'draft' &&
        existing.responseCount === 0 &&
        existing.title === draft.title.trim() &&
        existing.description === draft.description.trim() &&
        JSON.stringify(existing.questions) === JSON.stringify(normalized)
      )
        return draft.id;
    } catch {
      /* No verified copy is available yet. */
    }
    throw new Error(
      'Unable to confirm the copy. Retry with this page open, or check the dashboard before starting another copy.',
    );
  }
}

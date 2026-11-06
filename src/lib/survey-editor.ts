import { getSupabaseClient } from './supabase';
import type { Survey, SurveyStatus } from './surveys';

export interface EditorChoice {
  id: string;
  choice_text: string;
}
export interface EditorQuestion {
  id: string;
  question_text: string;
  question_type: 'multiple_choice' | 'true_false';
  choices: EditorChoice[];
}
export interface EditorDraft {
  id: string;
  title: string;
  description: string;
  questions: EditorQuestion[];
  updated_at: string | null;
}
export interface LoadedEditor extends EditorDraft {
  status: SurveyStatus;
  responseCount: number;
}

export function newQuestion(): EditorQuestion {
  return {
    id: crypto.randomUUID(),
    question_text: '',
    question_type: 'multiple_choice',
    choices: [
      { id: crypto.randomUUID(), choice_text: '' },
      { id: crypto.randomUUID(), choice_text: '' },
    ],
  };
}
export function newDraft(): EditorDraft {
  return {
    id: crypto.randomUUID(),
    title: '',
    description: '',
    questions: [newQuestion()],
    updated_at: null,
  };
}
export function validateDraft(draft: EditorDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.title.trim()) errors.title = 'Enter a survey title.';
  if (!draft.questions.length) errors.questions = 'Add at least one question.';
  for (const question of draft.questions) {
    if (!question.question_text.trim())
      errors[question.id] = 'Enter question text.';
    if (question.choices.length < 2)
      errors[`${question.id}-choices`] = 'Add at least two choices.';
    for (const choice of question.choices) {
      if (!choice.choice_text.trim()) errors[choice.id] = 'Enter choice text.';
    }
    if (
      question.question_type === 'true_false' &&
      (question.choices.length !== 2 ||
        new Set(question.choices.map((c) => c.choice_text.toLowerCase()))
          .size !== 2 ||
        question.choices.some(
          (c) => !['true', 'false'].includes(c.choice_text.toLowerCase()),
        ))
    ) {
      errors[`${question.id}-choices`] =
        'True / False requires exactly True and False.';
    }
  }
  return errors;
}

export async function loadEditor(id: string): Promise<LoadedEditor> {
  let notFound = false;
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('surveys')
      .select('*, questions(*, choices(*))')
      .eq('id', id)
      .single();
    notFound = error?.code === 'PGRST116';
    if (error || !data) throw new Error();
    const result = await client
      .from('responses')
      .select('id', { count: 'exact', head: true })
      .eq('survey_id', id);
    if (result.error || result.count === null) throw new Error();
    type PositionedQuestion = EditorQuestion & {
      position: number;
      choices: (EditorChoice & { position: number })[];
    };
    const row = data as Survey & { questions: PositionedQuestion[] };
    return {
      id: row.id,
      title: row.title,
      description: row.description ?? '',
      status: row.status,
      updated_at: row.updated_at,
      responseCount: result.count,
      questions: [...row.questions]
        .sort((a, b) => a.position - b.position)
        .map((q) => ({
          id: q.id,
          question_text: q.question_text,
          question_type: q.question_type,
          choices: [...q.choices]
            .sort((a, b) => a.position - b.position)
            .map((c) => ({ id: c.id, choice_text: c.choice_text })),
        })),
    };
  } catch {
    if (notFound) throw new Error('Survey not found.');
    throw new Error(
      'Unable to load the survey. Check your connection and try again.',
    );
  }
}

export async function saveDraft(
  draft: EditorDraft,
): Promise<{ id: string; updated_at: string }> {
  if (Object.keys(validateDraft(draft)).length)
    throw new Error('Please correct the marked fields before saving.');
  let result;
  try {
    result = await getSupabaseClient().rpc('save_survey_draft', {
      p_survey_id: draft.id,
      p_title: draft.title.trim(),
      p_description: draft.description.trim() || null,
      p_expected_updated_at: draft.updated_at,
      p_questions: draft.questions.map((q) => ({
        ...q,
        question_text: q.question_text.trim(),
        choices: q.choices.map((c) => ({
          ...c,
          choice_text: c.choice_text.trim(),
        })),
      })),
    });
  } catch {
    throw new Error(
      'Unable to save the survey. Check your connection and try again. Your edits are still here.',
    );
  }
  if (result.error) {
    const messages: Record<string, string> = {
      PGRST202:
        'Survey saving is not configured yet. Run the Phase 5 SQL in Supabase SQL Editor.',
      SURVEY_ACTIVE: 'Close this survey on the dashboard before editing it.',
      SURVEY_STRUCTURE_LOCKED:
        'This survey has responses and cannot be edited.',
      SURVEY_ARCHIVED: 'Archived surveys cannot be edited.',
      SURVEY_CHANGED:
        'This survey changed in another tab. Reload before saving; your edits have not been overwritten.',
      AUTHENTICATION_REQUIRED: 'Please log in again before saving.',
    };
    throw new Error(
      messages[result.error.code] ??
        messages[result.error.message] ??
        'Unable to save the survey. Your edits are still here. Please try again.',
    );
  }
  if (!result.data || result.data.id !== draft.id || !result.data.updated_at)
    throw new Error(
      'Unable to confirm the save. Keep your edits and reload the survey in another tab to check it.',
    );
  return result.data;
}

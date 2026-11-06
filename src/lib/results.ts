import { getSupabaseClient } from './supabase';
import type { SurveyStatus } from './surveys';

export interface ChoiceResult {
  choice_id: string;
  choice_text: string;
  count: number;
  percentage: number;
}
export interface QuestionResult {
  question_id: string;
  question_text: string;
  response_count: number;
  unanswered_count: number;
  unavailable_count: number;
  choices: ChoiceResult[];
}
export interface SurveyResults {
  survey_id: string;
  title: string;
  status: SurveyStatus;
  response_count: number;
  questions: QuestionResult[];
}

function validResults(value: SurveyResults, id: string): boolean {
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
  return (
    value?.survey_id === id &&
    typeof value.title === 'string' &&
    ['draft', 'active', 'closed', 'archived'].includes(value.status) &&
    count(value.response_count) &&
    Array.isArray(value.questions) &&
    value.questions.every(
      (q) =>
        typeof q.question_id === 'string' &&
        typeof q.question_text === 'string' &&
        count(q.response_count) &&
        count(q.unanswered_count) &&
        count(q.unavailable_count) &&
        q.response_count + q.unanswered_count === value.response_count &&
        Array.isArray(q.choices) &&
        q.choices.every(
          (c) =>
            typeof c.choice_id === 'string' &&
            typeof c.choice_text === 'string' &&
            count(c.count) &&
            Number.isFinite(c.percentage) &&
            c.percentage >= 0 &&
            c.percentage <= 100,
        ) &&
        q.choices.reduce((sum, c) => sum + c.count, 0) + q.unavailable_count ===
          q.response_count,
    )
  );
}

export async function loadSurveyResults(id: string): Promise<SurveyResults> {
  let result;
  try {
    result = await getSupabaseClient().rpc('get_survey_results', {
      p_survey_id: id,
    });
  } catch {
    throw new Error(
      'Unable to load results. Check your connection and try again.',
    );
  }
  if (result.error) {
    if (result.error.code === 'PGRST202')
      throw new Error(
        'Results are not configured yet. Run the Phase 9 SQL in Supabase SQL Editor.',
      );
    if (result.error.message === 'SURVEY_NOT_FOUND')
      throw new Error('Survey not found.');
    if (result.error.code === '42501')
      throw new Error(
        'Instructor authentication is required to view results. Please log in again.',
      );
    throw new Error('Unable to load results. Please try again.');
  }
  try {
    if (validResults(result.data, id)) return result.data as SurveyResults;
  } catch {
    /* Reject malformed snapshots without exposing payloads. */
  }
  throw new Error(
    'Unable to read these results. Please refresh and try again.',
  );
}

import { getPublicSupabaseClient } from './supabase';

export function newSubmissionRequestToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

export interface StudentChoice {
  id: string;
  choice_text: string;
  position: number;
}
export interface StudentQuestion {
  id: string;
  question_text: string;
  question_type: 'multiple_choice' | 'true_false';
  position: number;
  choices: StudentChoice[];
}
export interface StudentSurvey {
  id: string;
  title: string;
  description: string | null;
  questions: StudentQuestion[];
}
export type StudentSurveyResult =
  | { kind: 'active'; survey: StudentSurvey }
  | { kind: 'closed' }
  | { kind: 'not_found' };

export async function loadStudentSurvey(
  slug: string,
): Promise<StudentSurveyResult> {
  if (!/^[a-zA-Z0-9_-]+$/.test(slug)) return { kind: 'not_found' };
  try {
    const client = getPublicSupabaseClient();
    const { data, error } = await client
      .from('surveys')
      .select(
        'id,title,description,questions(id,question_text,question_type,position,choices(id,choice_text,position))',
      )
      .eq('public_slug', slug)
      .eq('status', 'active')
      .maybeSingle();
    if (error) throw new Error();
    if (!data) {
      const status = await client.rpc('get_public_survey_status', {
        p_public_slug: slug,
      });
      if (status.error) throw new Error();
      if (status.data === 'closed') return { kind: 'closed' };
      if (status.data === 'not_found') return { kind: 'not_found' };
      // The lifecycle changed between requests. Ask for a retry rather than
      // pretending an active survey is missing or bypassing active-only RLS.
      throw new Error();
    }
    const survey = data as StudentSurvey;
    if (
      !survey.questions.length ||
      survey.questions.some(
        (q) =>
          !['multiple_choice', 'true_false'].includes(q.question_type) ||
          q.choices.length < 2,
      )
    )
      throw new Error();
    return {
      kind: 'active',
      survey: {
        ...survey,
        questions: [...survey.questions]
          .sort((a, b) => a.position - b.position)
          .map((q) => ({
            ...q,
            choices: [...q.choices].sort((a, b) => a.position - b.position),
          })),
      },
    };
  } catch {
    throw new Error(
      'Unable to load the survey. Check your connection and try again.',
    );
  }
}

export function validateStudentAnswers(
  survey: StudentSurvey,
  answers: Record<string, string>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const question of survey.questions) {
    if (!question.choices.some((choice) => choice.id === answers[question.id]))
      errors[question.id] = 'Please select an answer.';
  }
  return errors;
}

export class StudentSubmissionError extends Error {
  constructor(
    public readonly code: 'closed' | 'duplicate' | 'validation' | 'network',
    message: string,
  ) {
    super(message);
  }
}

export async function submitStudentSurvey(
  survey: StudentSurvey,
  answers: Record<string, string>,
  requestToken: string,
): Promise<void> {
  if (Object.keys(validateStudentAnswers(survey, answers)).length) {
    throw new StudentSubmissionError(
      'validation',
      'Please answer every question before submitting.',
    );
  }
  let result;
  try {
    result = await getPublicSupabaseClient().rpc('submit_survey_response', {
      p_survey_id: survey.id,
      p_anonymous_token: requestToken,
      p_answers: survey.questions.map((q) => ({
        question_id: q.id,
        choice_id: answers[q.id],
      })),
    });
  } catch {
    throw new StudentSubmissionError(
      'network',
      'Unable to confirm your submission. Check your connection and try again. Your answers are still here.',
    );
  }
  if (result.error) {
    if (result.error.message === 'SURVEY_NOT_ACTIVE')
      throw new StudentSubmissionError(
        'closed',
        'This survey is no longer accepting responses.',
      );
    if (result.error.message === 'DUPLICATE_RESPONSE')
      throw new StudentSubmissionError(
        'duplicate',
        'You have already submitted a response to this survey.',
      );
    if (
      [
        'INVALID_QUESTION',
        'INVALID_CHOICE',
        'MISSING_REQUIRED_ANSWER',
      ].includes(result.error.message)
    ) {
      throw new StudentSubmissionError(
        'validation',
        'The survey could not accept these answers. Check every answer and try again, or reload the survey.',
      );
    }
    throw new StudentSubmissionError(
      'network',
      'Unable to submit your response. Please try again. Your answers are still here.',
    );
  }
  if (
    result.data?.success !== true ||
    typeof result.data.response_id !== 'string'
  ) {
    throw new StudentSubmissionError(
      'network',
      'Unable to confirm your submission. Please retry with your answers unchanged.',
    );
  }
}

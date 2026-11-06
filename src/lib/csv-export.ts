import { getSupabaseClient } from './supabase';

interface Question {
  id: string;
  question_text: string;
}
interface Choice {
  id: string;
  question_id: string;
  choice_text: string;
}
interface Answer {
  response_id: string;
  question_id: string;
  choice_id: string | null;
  text_answer: string | null;
}
interface Response {
  id: string;
  submitted_at: string;
}
export interface CsvData {
  survey: {
    id: string;
    title: string;
    description: string | null;
    status: string;
    created_at: string;
  };
  questions: Question[];
  choices: Choice[];
  responses: Response[];
  answers: Answer[];
}

// Always quote fields; neutralize spreadsheet formulas even after whitespace.
export function csvCell(value: string): string {
  const safe =
    /^[\s\uFEFF]*[=+@-]/u.test(value) || /^[\t\r\n]/u.test(value)
      ? `'${value}`
      : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
export function buildSurveyCsv(data: CsvData): string {
  const { survey, questions, choices, responses, answers } = data;
  const byChoice = new Map(choices.map((c) => [c.id, c]));
  const byResponse = new Map<string, Map<string, Answer>>();
  for (const answer of answers) {
    if (!byResponse.has(answer.response_id))
      byResponse.set(answer.response_id, new Map());
    byResponse.get(answer.response_id)!.set(answer.question_id, answer);
  }
  const rows = [
    [
      'survey_id',
      'survey_title',
      'survey_description',
      'survey_status',
      'survey_created_at',
      'response_id',
      'submitted_at',
      ...questions.map((q) => q.question_text),
    ],
    ...responses.map((response) => [
      survey.id,
      survey.title,
      survey.description ?? '',
      survey.status,
      survey.created_at,
      response.id,
      response.submitted_at,
      ...questions.map((q) => {
        const answer = byResponse.get(response.id)?.get(q.id);
        if (!answer) return '[Unanswered]';
        const choice = answer.choice_id
          ? byChoice.get(answer.choice_id)
          : undefined;
        return choice?.question_id === q.id
          ? choice.choice_text
          : (answer.text_answer ?? '[Unavailable choice]');
      }),
    ]),
  ];
  return (
    '\uFEFF' +
    rows.map((row) => row.map(csvCell).join(',')).join('\r\n') +
    '\r\n'
  );
}

async function allRows<T>(
  fetch: (offset: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await fetch(rows.length);
    if (error || !data) throw new Error();
    if (!data.length) return rows;
    rows.push(...data);
  }
}

export async function loadSurveyCsv(id: string): Promise<string> {
  try {
    const client = getSupabaseClient();
    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError || !auth.user || auth.user.is_anonymous) throw new Error();
    const { data: survey, error } = await client
      .from('surveys')
      .select('id,title,description,status,created_at')
      .eq('id', id)
      .single();
    if (error || !survey) throw new Error();
    // A fixed cutoff excludes submissions arriving after export starts.
    const cutoff = new Date().toISOString();
    const questions = await allRows<Question>((offset) =>
      client
        .from('questions')
        .select('id,question_text')
        .eq('survey_id', id)
        .order('position')
        .order('id')
        .range(offset, offset + 499),
    );
    const choices = await allRows<Choice>((offset) =>
      client
        .from('choices')
        .select('id,question_id,choice_text,questions!inner(survey_id)')
        .eq('questions.survey_id', id)
        .order('id')
        .range(offset, offset + 499),
    );
    const responses = await allRows<Response>((offset) =>
      client
        .from('responses')
        .select('id,submitted_at')
        .eq('survey_id', id)
        .lt('submitted_at', cutoff)
        .order('submitted_at')
        .order('id')
        .range(offset, offset + 499),
    );
    const answers = await allRows<Answer>((offset) =>
      client
        .from('answers')
        .select(
          'response_id,question_id,choice_id,text_answer,responses!inner(survey_id,submitted_at)',
        )
        .eq('responses.survey_id', id)
        .lt('responses.submitted_at', cutoff)
        .order('id')
        .range(offset, offset + 499),
    );
    return buildSurveyCsv({ survey, questions, choices, responses, answers });
  } catch {
    throw new Error(
      'Unable to export results. Check your instructor session and connection, then try again.',
    );
  }
}

export function downloadSurveyCsv(csv: string, id: string) {
  const url = URL.createObjectURL(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `survey-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}-results.csv`;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Allow the browser to start consuming the download before releasing it.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

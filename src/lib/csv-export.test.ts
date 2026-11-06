import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import {
  buildSurveyCsv,
  csvCell,
  loadSurveyCsv,
  downloadSurveyCsv,
  type CsvData,
} from './csv-export';
const mocks = vi.hoisted(() => ({ from: vi.fn(), getUser: vi.fn() }));
vi.mock('./supabase', () => ({
  getSupabaseClient: () => ({
    from: mocks.from,
    auth: { getUser: mocks.getUser },
  }),
}));
const fixture: CsvData = {
  survey: {
    id: 's',
    title: 'R\u00e9sum\u00e9, "Quiz"',
    description: 'Line 1\nLine 2',
    status: 'archived',
    created_at: '2026-01-01T00:00:00Z',
  },
  questions: [
    { id: 'q', question_text: '=Unsafe header' },
    { id: 'tf', question_text: 'True or False?' },
  ],
  choices: [
    { id: 'c', question_id: 'q', choice_text: '\u65e5\u672c\u8a9e, "yes"' },
    { id: 't', question_id: 'tf', choice_text: 'True' },
  ],
  responses: [
    { id: 'r1', submitted_at: '2026-01-02T00:00:00Z' },
    { id: 'r2', submitted_at: '2026-01-03T00:00:00Z' },
  ],
  answers: [
    { response_id: 'r1', question_id: 'q', choice_id: 'c', text_answer: null },
    { response_id: 'r1', question_id: 'tf', choice_id: 't', text_answer: null },
    { response_id: 'r2', question_id: 'q', choice_id: null, text_answer: null },
  ],
};
let pages: Record<string, unknown[][]>;
let chains: Record<string, Record<string, ReturnType<typeof vi.fn>>>;
beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({
    data: { user: { is_anonymous: false } },
    error: null,
  });
  pages = {
    questions: [fixture.questions, []],
    choices: [fixture.choices, []],
    responses: [[fixture.responses[0]], [fixture.responses[1]], []],
    answers: [fixture.answers, []],
  };
  chains = {};
  mocks.from.mockImplementation((table: string) => {
    const chain: Record<string, ReturnType<typeof vi.fn>> = {};
    for (const method of ['select', 'eq', 'lt', 'order'])
      chain[method] = vi.fn(() => chain);
    chain.single = vi
      .fn()
      .mockResolvedValue({ data: fixture.survey, error: null });
    chain.range = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve({ data: pages[table].shift(), error: null }),
      );
    chains[table] = chain;
    return chain;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it('exports metadata, timestamp, ordered question headers, answers, and historical missing values', () => {
  const csv = buildSurveyCsv(fixture);
  expect(csv.startsWith('\uFEFF"survey_id","survey_title"')).toBe(true);
  expect(csv).toContain(
    '"submitted_at","\'=Unsafe header","True or False?"\r\n',
  );
  expect(csv).toContain(
    '"R\u00e9sum\u00e9, ""Quiz""","Line 1\nLine 2","archived"',
  );
  expect(csv).toContain(
    '"r1","2026-01-02T00:00:00Z","\u65e5\u672c\u8a9e, ""yes""","True"\r\n',
  );
  expect(csv).toContain(
    '"r2","2026-01-03T00:00:00Z","[Unavailable choice]","[Unanswered]"\r\n',
  );
  expect(csv).not.toContain('anonymous_token');
});
it.each([
  '=SUM(A1)',
  '+1',
  '-1',
  '@SUM(A1)',
  '  =1',
  '\t=1',
  '\rtest',
  '\ntest',
])('neutralizes spreadsheet formula/control prefixes %j', (value) => {
  expect(csvCell(value)).toBe(`"'${value}"`);
});
it('escapes quotes, commas, and line breaks without losing Unicode', () => {
  expect(csvCell('\u00e9,"x"\r\ny')).toBe('"\u00e9,""x""\r\ny"');
});
it('exports a header only for zero responses and supports a survey with no questions', () => {
  expect(
    buildSurveyCsv({ ...fixture, responses: [] }).split('\r\n'),
  ).toHaveLength(2);
  expect(buildSurveyCsv({ ...fixture, questions: [] })).toContain(
    '"r2","2026-01-03T00:00:00Z"\r\n',
  );
});
it('paginates until empty even when the server returns fewer rows than requested', async () => {
  expect(await loadSurveyCsv('s')).toBe(buildSurveyCsv(fixture));
  expect(chains.responses.range).toHaveBeenCalledWith(2, 501);
  expect(chains.responses.select).toHaveBeenCalledWith('id,submitted_at');
  expect(chains.answers.eq).toHaveBeenCalledWith('responses.survey_id', 's');
  expect(chains.choices.eq).toHaveBeenCalledWith('questions.survey_id', 's');
  expect(chains.responses.lt.mock.calls[0][1]).toBe(
    chains.answers.lt.mock.calls[0][1],
  );
});
it.each([null, { is_anonymous: true }])(
  'rejects non-instructor sessions before reading data',
  async (user) => {
    mocks.getUser.mockResolvedValue({ data: { user }, error: null });
    await expect(loadSurveyCsv('s')).rejects.toThrow(
      'Check your instructor session',
    );
    expect(mocks.from).not.toHaveBeenCalled();
  },
);
it('fails without returning a partial download when a later page fails', async () => {
  pages.answers = [fixture.answers];
  await expect(loadSurveyCsv('s')).rejects.toThrow('Unable to export results');
});
it('does not expose raw service failures', async () => {
  mocks.from.mockImplementation(() => {
    throw new Error('PRIVATE');
  });
  await expect(loadSurveyCsv('s')).rejects.toThrow('Unable to export results');
});
it('downloads a UTF-8 CSV and releases its object URL', async () => {
  vi.useFakeTimers();
  const create = vi.fn(() => 'blob:csv');
  const revoke = vi.fn();
  vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: revoke });
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('survey-s-results.csv');
      expect(this.href).toBe('blob:csv');
      expect(this.isConnected).toBe(true);
    });
  downloadSurveyCsv(buildSurveyCsv(fixture), 's');
  expect(click).toHaveBeenCalledOnce();
  expect(create.mock.calls).toHaveLength(1);
  expect(document.querySelector('a')).toBeNull();
  await vi.runAllTimersAsync();
  expect(revoke).toHaveBeenCalledWith('blob:csv');
});

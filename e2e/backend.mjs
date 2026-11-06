import { randomUUID } from 'node:crypto';

export const origin = 'https://survey-test.invalid';
const timestamp = '2026-08-17T12:00:00Z';
export function makeSurvey(status = 'draft', title = 'Browser Survey') {
  const id = randomUUID();
  return {
    id,
    title,
    description: 'Synthetic classroom check',
    status,
    public_slug: `slug-${id}`,
    created_at: timestamp,
    updated_at: timestamp,
    questions: [
      {
        id: randomUUID(),
        question_text: 'Choose a letter',
        question_type: 'multiple_choice',
        position: 1,
        choices: [
          { id: randomUUID(), choice_text: 'A', position: 1 },
          { id: randomUUID(), choice_text: 'B', position: 2 },
        ],
      },
      {
        id: randomUUID(),
        question_text: 'A base case is needed',
        question_type: 'true_false',
        position: 2,
        choices: [
          { id: randomUUID(), choice_text: 'True', position: 1 },
          { id: randomUUID(), choice_text: 'False', position: 2 },
        ],
      },
    ],
  };
}
export async function mockBackend(context, seeds = []) {
  const state = {
    surveys: seeds,
    responses: [],
    fail: false,
    delay: 0,
    requests: [],
  };
  const user = {
    id: randomUUID(),
    email: 'instructor@example.test',
    aud: 'authenticated',
    role: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    created_at: timestamp,
    is_anonymous: false,
  };
  const accessToken = `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: user.id, exp: 4070908800, role: 'authenticated' })).toString('base64url')}.synthetic`;
  await context.route(`${origin}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    state.requests.push({ path: url.pathname, method: request.method() });
    const json = (body, status = 200, headers = {}) =>
      route.fulfill({
        status,
        json: body,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-expose-headers':
            'content-range,x-supabase-api-version',
          'x-supabase-api-version': '2024-01-01',
          ...headers,
        },
      });
    const error = (message, status = 400, code = 'P0001') =>
      json({ message, code }, status);
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204 });
    if (state.delay) await new Promise((done) => setTimeout(done, state.delay));
    if (state.fail) return error('SYNTHETIC_SERVICE_FAILURE', 503);
    if (url.pathname.includes('/auth/v1/token')) {
      if (request.postDataJSON().password !== 'correct-password')
        return error('Invalid login credentials', 400, 'invalid_credentials');
      return json({
        access_token: accessToken,
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: 'synthetic-refresh',
        user,
      });
    }
    if (url.pathname.includes('/auth/v1/user')) return json(user);
    if (url.pathname.includes('/auth/v1/logout'))
      return route.fulfill({ status: 204 });
    const table = url.pathname.split('/').at(-1);
    const eq = (key) => url.searchParams.get(key)?.replace(/^eq\./, '');
    const survey = state.surveys.find((s) => s.id === eq('id'));
    const privileged =
      request.headers().authorization === `Bearer ${accessToken}`;
    if (url.pathname.includes('/rpc/')) {
      const body = request.postDataJSON();
      if (table === 'get_public_survey_status')
        return json(
          state.surveys.some(
            (s) =>
              s.public_slug === body.p_public_slug &&
              ['closed', 'archived'].includes(s.status),
          )
            ? 'closed'
            : 'not_found',
        );
      if (table === 'submit_survey_response') {
        const s = state.surveys.find((s) => s.id === body.p_survey_id);
        if (s?.status !== 'active') return error('SURVEY_NOT_ACTIVE');
        if (
          state.responses.some(
            (r) => r.survey_id === s.id && r.token === body.p_anonymous_token,
          )
        )
          return error('DUPLICATE_RESPONSE');
        const response = {
          id: randomUUID(),
          survey_id: s.id,
          token: body.p_anonymous_token,
          submitted_at: new Date().toISOString(),
          answers: body.p_answers,
        };
        state.responses.push(response);
        return json({ success: true, response_id: response.id });
      }
      if (!privileged) return error('permission denied', 403, '42501');
      if (table === 'save_survey_draft') {
        const s = state.surveys.find((s) => s.id === body.p_survey_id);
        const values = {
          id: body.p_survey_id,
          title: body.p_title,
          description: body.p_description,
          status: 'draft',
          public_slug: null,
          created_at: s?.created_at ?? new Date().toISOString(),
          updated_at: new Date().toISOString(),
          questions: body.p_questions.map((q, i) => ({
            ...q,
            position: i + 1,
            choices: q.choices.map((c, j) => ({ ...c, position: j + 1 })),
          })),
        };
        if (s) Object.assign(s, values);
        else state.surveys.push(values);
        return json({
          id: values.id,
          status: 'draft',
          updated_at: values.updated_at,
        });
      }
      const s = state.surveys.find((s) => s.id === body.p_survey_id);
      if (!s) return error('SURVEY_NOT_FOUND');
      if (table === 'activate_survey') {
        state.surveys
          .filter((s) => s.status === 'active')
          .forEach((s) => {
            s.status = 'closed';
          });
        s.status = 'active';
        s.public_slug ??= `slug-${s.id}`;
        return json(s);
      }
      if (table === 'close_survey') {
        s.status = 'closed';
        return json(s);
      }
      if (table === 'get_survey_results') {
        const responses = state.responses.filter((r) => r.survey_id === s.id);
        return json({
          survey_id: s.id,
          title: s.title,
          status: s.status,
          response_count: responses.length,
          questions: s.questions.map((q) => {
            const answers = responses.flatMap((r) =>
              r.answers.filter((a) => a.question_id === q.id),
            );
            return {
              question_id: q.id,
              question_text: q.question_text,
              response_count: answers.length,
              unanswered_count: responses.length - answers.length,
              unavailable_count: 0,
              choices: q.choices.map((c) => {
                const count = answers.filter(
                  (a) => a.choice_id === c.id,
                ).length;
                return {
                  choice_id: c.id,
                  choice_text: c.choice_text,
                  count,
                  percentage: responses.length
                    ? Math.round((count / responses.length) * 1000) / 10
                    : 0,
                };
              }),
            };
          }),
        });
      }
      return error('Unknown synthetic RPC');
    }
    if (table === 'surveys') {
      if (request.method() === 'PATCH') {
        Object.assign(survey, request.postDataJSON());
        return json({ id: survey.id });
      }
      let rows = state.surveys.filter(
        (s) =>
          (!eq('id') || s.id === eq('id')) &&
          (!eq('public_slug') || s.public_slug === eq('public_slug')) &&
          (!eq('status') || s.status === eq('status')) &&
          (privileged || s.status === 'active'),
      );
      if (request.headers().accept?.includes('vnd.pgrst.object'))
        return rows.length
          ? json(rows[0])
          : error('Not found', 406, 'PGRST116');
      return json(rows);
    }
    if (!privileged) return error('permission denied', 403, '42501');
    let rows = [];
    if (table === 'responses')
      rows = state.responses
        .filter((r) => r.survey_id === eq('survey_id'))
        .map((r) => ({ id: r.id, submitted_at: r.submitted_at }));
    if (request.method() === 'HEAD')
      return route.fulfill({
        status: 200,
        headers: {
          'content-range': `0-0/${rows.length}`,
          'access-control-allow-origin': '*',
          'access-control-expose-headers': 'content-range',
        },
      });
    if (table === 'questions')
      rows =
        state.surveys.find((s) => s.id === eq('survey_id'))?.questions ?? [];
    if (table === 'choices')
      rows =
        state.surveys
          .find((s) => s.id === eq('questions.survey_id'))
          ?.questions.flatMap((q) =>
            q.choices.map((c) => ({ ...c, question_id: q.id })),
          ) ?? [];
    if (table === 'answers')
      rows = state.responses
        .filter((r) => r.survey_id === eq('responses.survey_id'))
        .flatMap((r) =>
          r.answers.map((a) => ({
            ...a,
            response_id: r.id,
            text_answer: null,
          })),
        );
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const limit = Number(url.searchParams.get('limit') ?? 500);
    return json(rows.slice(offset, offset + limit));
  });
  return state;
}
export async function login(page) {
  await page.goto('/login');
  await page
    .getByLabel('Email', { exact: true })
    .fill('instructor@example.test');
  await page.getByLabel('Password', { exact: true }).fill('correct-password');
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();
}

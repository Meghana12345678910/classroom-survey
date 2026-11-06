import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { mockBackend, makeSurvey, login, origin } from './backend.mjs';

async function answer(page) {
  await page.getByRole('radio', { name: 'A', exact: true }).check();
  await page.getByRole('radio', { name: 'True', exact: true }).check();
}

test('incorrect login, instructor login, refresh restoration, logout and protected routes', async ({
  page,
  context,
}) => {
  await mockBackend(context);
  for (const path of [
    '/dashboard',
    '/surveys/new',
    '/surveys/id/edit',
    '/surveys/id/results',
    '/surveys/id/present',
    '/surveys/id/duplicate',
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  await page
    .getByLabel('Email', { exact: true })
    .fill('instructor@example.test');
  await page.getByLabel('Password', { exact: true }).fill('wrong');
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Email or password is incorrect',
  );
  await login(page);
  await page.reload();
  await expect(
    page.getByText('Signed in as instructor@example.test'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Logout', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
});

test('create, validate, reorder MC and True/False, edit, save and reload', async ({
  page,
  context,
}) => {
  const state = await mockBackend(context);
  await login(page);
  await page.getByRole('link', { name: 'New Survey', exact: true }).click();
  await page.getByRole('button', { name: 'Save Draft', exact: true }).click();
  await expect(page.getByText('Enter a survey title.')).toBeVisible();
  expect(state.surveys).toHaveLength(0);
  await page
    .getByLabel('Survey Title', { exact: true })
    .fill('Created in browser');
  await page
    .getByLabel('Description (optional)', { exact: true })
    .fill('Description');
  await page
    .getByLabel('Question text', { exact: true })
    .fill('Choose a letter');
  await page.getByLabel('Choice 1', { exact: true }).fill('A');
  await page.getByLabel('Choice 2', { exact: true }).fill('B');
  await page
    .getByRole('button', { name: 'Move choice 2 up', exact: true })
    .click();
  await expect(page.getByLabel('Choice 1', { exact: true })).toHaveValue('B');
  await page.getByRole('button', { name: 'Add Question', exact: true }).click();
  const q2 = page.getByRole('region', { name: 'Question 2', exact: true });
  await q2.getByLabel('Question text', { exact: true }).fill('True statement?');
  page.once('dialog', (dialog) => dialog.accept());
  await q2.getByLabel('Type', { exact: true }).selectOption('true_false');
  await page
    .getByRole('button', { name: 'Move question 2 up', exact: true })
    .click();
  await expect(
    page.getByLabel('Question text', { exact: true }).first(),
  ).toHaveValue('True statement?');
  await page.getByRole('button', { name: 'Save Draft', exact: true }).click();
  await expect(page).toHaveURL(/\/surveys\/[^/]+\/edit$/);
  expect(state.surveys).toHaveLength(1);
  expect(state.surveys[0].status).toBe('draft');
  expect(state.surveys[0].questions.map((q) => q.question_type)).toEqual([
    'true_false',
    'multiple_choice',
  ]);
  await page
    .getByLabel('Survey Title', { exact: true })
    .fill('Edited in browser');
  await page.getByRole('button', { name: 'Save Draft', exact: true }).click();
  await expect(
    page.getByText('Saved as Draft.', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Survey Title', { exact: true })).toHaveValue(
    'Edited in browser',
  );
  expect(state.surveys).toHaveLength(1);
});

test('activation, one active survey, actual QR PNG/link, projection and closing', async ({
  page,
  context,
}) => {
  const old = makeSurvey('active', 'Previous Active');
  const target = makeSurvey('draft', 'Next Survey');
  const state = await mockBackend(context, [old, target]);
  await login(page);
  page.once('dialog', (dialog) => dialog.accept());
  await page
    .getByRole('article', { name: 'Next Survey', exact: true })
    .getByRole('button', { name: 'Activate', exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`${target.id}/present$`));
  expect(state.surveys.filter((s) => s.status === 'active')).toHaveLength(1);
  expect(old.status).toBe('closed');
  const image = page.getByRole('img', {
    name: 'QR code to answer Next Survey',
  });
  await expect(image).toHaveAttribute('src', /^data:image\/png;base64,/);
  expect(await image.evaluate((img) => img.naturalWidth)).toBe(1024);
  const link = page.getByRole('link', {
    name: new RegExp(`/s/${target.public_slug}$`),
  });
  await expect(link).toHaveAttribute(
    'href',
    `http://127.0.0.1:4174/s/${target.public_slug}`,
  );
  const student = await context.newPage();
  await student.goto(await link.getAttribute('href'));
  await expect(
    student.getByRole('heading', { name: 'Next Survey' }),
  ).toBeVisible();
  await student.close();
  await page
    .getByRole('button', { name: 'Projection mode', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Close Survey', exact: true }),
  ).toBeHidden();
  await page
    .getByRole('button', { name: 'Exit projection mode', exact: true })
    .press('Space');
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Close Survey', exact: true }).click();
  expect(target.status).toBe('active');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Close Survey', exact: true }).click();
  await expect(image).toBeHidden();
  expect(target.status).toBe('closed');
});

test('anonymous loading, required answers, submission, refresh duplicate, closed and missing links', async ({
  page,
  context,
}) => {
  const survey = makeSurvey('active');
  const state = await mockBackend(context, [survey]);
  await page.goto(`/s/${survey.public_slug}`);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('answer every question');
  expect(state.responses).toHaveLength(0);
  await answer(page);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thank you!' })).toBeVisible();
  expect(state.responses).toHaveLength(1);
  await page.reload();
  await answer(page);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('already submitted');
  expect(state.responses).toHaveLength(1);
  survey.status = 'closed';
  await page.reload();
  await expect(page.getByRole('status')).toContainText(
    'no longer accepting responses',
  );
  await page.goto('/s/not-found');
  await expect(
    page.getByRole('heading', { name: 'Survey not found.' }),
  ).toBeVisible();
  expect(state.requests.some((r) => r.path.startsWith('/auth/'))).toBe(false);
});

test('closing after student load rejects submission and network failures retain answers', async ({
  page,
  context,
}) => {
  const survey = makeSurvey('active');
  const state = await mockBackend(context, [survey]);
  await page.goto(`/s/${survey.public_slug}`);
  await answer(page);
  state.fail = true;
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Unable');
  await expect(
    page.getByRole('radio', { name: 'A', exact: true }),
  ).toBeChecked();
  expect(state.responses).toHaveLength(0);
  state.fail = false;
  survey.status = 'closed';
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('no longer accepting');
  expect(state.responses).toHaveLength(0);
});

test('results counts, percentages, actual charts, CSV download and historical filters', async ({
  page,
  context,
}) => {
  const survey = makeSurvey('closed', 'Historical Browser Quiz');
  const state = await mockBackend(context, [survey]);
  for (let i = 0; i < 3; i++)
    state.responses.push({
      id: `r${i}`,
      survey_id: survey.id,
      submitted_at: '2026-08-17T13:00:00Z',
      token: `synthetic-token-${i}`,
      answers: survey.questions.map((q) => ({
        question_id: q.id,
        choice_id: q.choices[i === 2 ? 1 : 0].id,
      })),
    });
  await login(page);
  await page.getByLabel('Status', { exact: true }).selectOption('closed');
  await page
    .getByLabel('Search by survey title', { exact: true })
    .fill('historical');
  await page.getByLabel('Created from', { exact: true }).fill('2026-08-17');
  await page.getByLabel('Created through', { exact: true }).fill('2026-08-17');
  await page.getByRole('link', { name: 'View Results', exact: true }).click();
  await expect(page.getByText('3 responses', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('row', { name: 'A 2 66.7%', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('row', { name: 'B 1 33.3%', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible();
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV', exact: true }).click();
  const download = await downloadEvent;
  const csv = await readFile(await download.path(), 'utf8');
  expect(csv).toContain(
    '"submitted_at","Choose a letter","A base case is needed"',
  );
  expect(csv.match(/"r[0-2]"/g)).toHaveLength(3);
  expect(csv).not.toContain('synthetic-token');
  await page
    .getByRole('link', { name: 'Back to Dashboard', exact: true })
    .click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  await page.getByLabel('Status', { exact: true }).selectOption('archived');
  await page.getByRole('link', { name: 'View Results', exact: true }).click();
  await expect(
    page.getByText('Status: Archived', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('3 responses', { exact: true })).toBeVisible();
});

test('duplication persists fresh Draft, ordered content, no response copy and original unchanged', async ({
  page,
  context,
}) => {
  const source = makeSurvey('archived');
  const state = await mockBackend(context, [source]);
  await login(page);
  await page.getByRole('link', { name: 'Duplicate', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Copy of Browser Survey' }),
  ).toBeVisible();
  expect(state.surveys).toHaveLength(1);
  await page
    .getByRole('button', { name: 'Create Draft Copy', exact: true })
    .click();
  await expect(page.getByLabel('Survey Title', { exact: true })).toHaveValue(
    'Copy of Browser Survey',
  );
  const copy = state.surveys.find((s) => s.id !== source.id);
  expect(copy.status).toBe('draft');
  expect(copy.public_slug).toBeNull();
  expect(source.status).toBe('archived');
  expect(copy.questions.map((q) => q.question_text)).toEqual(
    source.questions.map((q) => q.question_text),
  );
  expect(copy.questions[0].id).not.toBe(source.questions[0].id);
  expect(state.responses).toHaveLength(0);
});

test('mobile and desktop reflow, 44px answer targets, keyboard navigation and projection sizing', async ({
  page,
  context,
}) => {
  const survey = makeSurvey('active', 'LongTitle'.repeat(15));
  await mockBackend(context, [survey]);
  await login(page);
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [
      '/dashboard',
      '/surveys/new',
      `/surveys/${survey.id}/edit`,
      `/surveys/${survey.id}/results`,
      `/surveys/${survey.id}/present`,
      `/surveys/${survey.id}/duplicate`,
      `/s/${survey.public_slug}`,
    ]) {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
      await expect(
        page.getByRole('status').filter({ hasText: /Loading/ }),
      ).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
  }
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`/s/${survey.public_slug}`);
  const radio = page.getByRole('radio', { name: 'A', exact: true });
  await expect(radio).toBeVisible();
  expect(
    (await radio.locator('..').boundingBox()).height,
  ).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to main content' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await radio.focus();
  await page.keyboard.press('Space');
  await expect(radio).toBeChecked();
  await page.goto(`/surveys/${survey.id}/present`);
  await page
    .getByRole('button', { name: 'Projection mode', exact: true })
    .click();
  const box = await page.getByRole('img').boundingBox();
  expect(box.width).toBeLessThanOrEqual(320);
  expect(box.height).toBeLessThanOrEqual(520);
});

test('loading, empty and error states with retry and no raw service error', async ({
  page,
  context,
}) => {
  const state = await mockBackend(context);
  state.delay = 300;
  await login(page);
  await expect(
    page.getByText('You have not created any surveys yet.'),
  ).toBeVisible();
  state.fail = true;
  await page.goto('/dashboard');
  await expect(page.getByRole('alert')).toContainText(
    'Unable to load surveys',
    { timeout: 20000 },
  );
  await expect(page.getByText('SYNTHETIC_SERVICE_FAILURE')).toHaveCount(0);
  state.fail = false;
  await page.getByRole('button', { name: 'Retry loading surveys' }).click();
  await expect(page.getByRole('status')).toContainText('Loading surveys');
  await expect(
    page.getByText('You have not created any surveys yet.'),
  ).toBeVisible();
});

test('anonymous HTTP attempts cannot obtain results from the test API contract', async ({
  page,
  context,
}) => {
  const survey = makeSurvey('active');
  await mockBackend(context, [survey]);
  await page.goto('/');
  const result = await page.evaluate(
    async ({ url, id }) => {
      const response = await fetch(`${url}/rest/v1/rpc/get_survey_results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_survey_id: id }),
      });
      return response.status;
    },
    { url: origin, id: survey.id },
  );
  expect(result).toBe(403);
});

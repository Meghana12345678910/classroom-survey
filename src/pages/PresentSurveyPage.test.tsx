import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import PresentSurveyPage from './PresentSurveyPage';
import type { Survey } from '../lib/surveys';

const api = vi.hoisted(() => ({
  loadPresentation: vi.fn(),
  generateQrPng: vi.fn(),
  changeSurveyStatus: vi.fn(),
}));
vi.mock('../lib/presentation', async (original) => ({
  ...(await original<typeof import('../lib/presentation')>()),
  loadPresentation: api.loadPresentation,
  generateQrPng: api.generateQrPng,
}));
vi.mock('../lib/surveys', async (original) => ({
  ...(await original<typeof import('../lib/surveys')>()),
  changeSurveyStatus: api.changeSurveyStatus,
}));
const survey: Survey = {
  id: 'survey-id',
  title: 'Recursion Check',
  description: null,
  status: 'active',
  public_slug: 'public-slug',
  created_at: '2026-11-01T12:00:00Z',
  updated_at: '2026-11-01T12:00:00Z',
};
const png = 'data:image/png;base64,c3ludGhldGlj';
function show() {
  return render(
    <MemoryRouter>
      <PresentSurveyPage surveyId="survey-id" />
    </MemoryRouter>,
  );
}
beforeEach(() => {
  api.loadPresentation
    .mockReset()
    .mockResolvedValue({ survey, responseCount: 42 });
  api.generateQrPng.mockReset().mockResolvedValue(png);
  api.changeSurveyStatus.mockReset().mockResolvedValue(undefined);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

it('shows title, QR, current-origin URL, response count, and a matching PNG download', async () => {
  show();
  expect(screen.getByText('Loading presentation…')).toBeInTheDocument();
  const image = await screen.findByRole('img');
  expect(image).toHaveAttribute('alt', 'QR code to answer Recursion Check');
  expect(image).toHaveAttribute('src', png);
  expect(
    screen.getByRole('heading', { name: 'Recursion Check' }),
  ).toBeInTheDocument();
  const url = `${window.location.origin}/s/public-slug`;
  expect(screen.getByRole('link', { name: url })).toHaveAttribute('href', url);
  expect(api.generateQrPng).toHaveBeenCalledWith(url);
  expect(screen.getByText('Responses: 42')).toBeInTheDocument();
  const download = screen.getByRole('link', { name: 'Download QR Code' });
  expect(download).toHaveAttribute('href', png);
  expect(download).toHaveAttribute('download', 'survey-survey-id-qr.png');
  expect(screen.getByRole('link', { name: 'View Results' })).toHaveAttribute(
    'href',
    '/surveys/survey-id/results',
  );
});
it('refreshes the count and status without a realtime subscription', async () => {
  api.loadPresentation
    .mockResolvedValueOnce({ survey, responseCount: 0 })
    .mockResolvedValue({ survey, responseCount: 12 });
  show();
  await screen.findByRole('img');
  await userEvent.click(
    screen.getByRole('button', { name: 'Refresh count and status' }),
  );
  expect(await screen.findByText('Responses: 12')).toBeInTheDocument();
  expect(api.loadPresentation).toHaveBeenCalledTimes(2);
});
it('confirms closing and removes the QR/link/download after success', async () => {
  show();
  await screen.findByRole('img');
  await userEvent.click(screen.getByRole('button', { name: 'Close Survey' }));
  expect(window.confirm).toHaveBeenCalledWith(
    expect.stringContaining('no longer be able to submit'),
  );
  expect(api.changeSurveyStatus).toHaveBeenCalledWith('survey-id', 'close');
  expect(
    await screen.findByText('This survey is no longer accepting responses.'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('link', { name: 'Download QR Code' }),
  ).not.toBeInTheDocument();
});
it('does not close when confirmation is canceled', async () => {
  vi.mocked(window.confirm).mockReturnValue(false);
  show();
  await screen.findByRole('img');
  await userEvent.click(screen.getByRole('button', { name: 'Close Survey' }));
  expect(api.changeSurveyStatus).not.toHaveBeenCalled();
  expect(screen.getByRole('img')).toBeInTheDocument();
});
it('disables duplicate close/refresh requests and retains the active view on close failure', async () => {
  let reject!: (error: Error) => void;
  api.changeSurveyStatus.mockReturnValue(
    new Promise((_resolve, fail) => {
      reject = fail;
    }),
  );
  show();
  await screen.findByRole('img');
  await userEvent.click(screen.getByRole('button', { name: 'Close Survey' }));
  expect(screen.getByRole('button', { name: 'Closing…' })).toBeDisabled();
  expect(
    screen.getByRole('button', { name: 'Refresh count and status' }),
  ).toBeDisabled();
  await act(async () => reject(new Error('Unable to close the survey.')));
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to close');
  expect(screen.getByRole('img')).toBeInTheDocument();
});
it.each(['draft', 'closed', 'archived'] as const)(
  'does not show joining QR for a %s survey',
  async (status) => {
    api.loadPresentation.mockResolvedValue({
      survey: { ...survey, status },
      responseCount: 0,
    });
    show();
    await screen.findByRole('heading', { name: 'Recursion Check' });
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Close Survey' }),
    ).not.toBeInTheDocument();
    expect(api.generateQrPng).not.toHaveBeenCalled();
  },
);
it('keeps a readable fallback URL when QR generation fails', async () => {
  api.generateQrPng.mockRejectedValue(new Error('RAW_DETAIL'));
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to display the QR code',
  );
  expect(
    screen.getByRole('link', {
      name: `${window.location.origin}/s/public-slug`,
    }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});
it('offers retry after a loading error', async () => {
  api.loadPresentation
    .mockRejectedValueOnce(new Error('Survey not found.'))
    .mockResolvedValue({ survey, responseCount: 0 });
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Survey not found.',
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Retry loading presentation' }),
  );
  expect(await screen.findByRole('img')).toBeInTheDocument();
});
it('hides the QR if refresh discovers the survey was closed elsewhere', async () => {
  show();
  await screen.findByRole('img');
  api.loadPresentation.mockResolvedValue({
    survey: { ...survey, status: 'closed' },
    responseCount: 42,
  });
  await userEvent.click(
    screen.getByRole('button', { name: 'Refresh count and status' }),
  );
  expect(
    await screen.findByText('This survey is no longer accepting responses.'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

it('toggles projection mode with the keyboard while preserving the QR, URL, and count', async () => {
  show();
  await screen.findByRole('img');
  const toggle = screen.getByRole('button', { name: 'Projection mode' });
  toggle.focus();
  await userEvent.keyboard('{Enter}');
  expect(
    screen.getByRole('button', { name: 'Exit projection mode' }),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('main')).toHaveClass('projection-mode');
  expect(screen.getByRole('img')).toBeVisible();
  expect(screen.getByText('Responses: 42')).toBeVisible();
  expect(
    screen.getByRole('link', {
      name: `${window.location.origin}/s/public-slug`,
    }),
  ).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Close Survey' }),
  ).not.toBeInTheDocument();
  await userEvent.keyboard(' ');
  expect(
    screen.getByRole('button', { name: 'Projection mode' }),
  ).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByRole('button', { name: 'Close Survey' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Back to Dashboard' })).toBeVisible();
});
it('does not offer projection controls for closed surveys', async () => {
  api.loadPresentation.mockResolvedValue({
    survey: { ...survey, status: 'closed' },
    responseCount: 42,
  });
  show();
  await screen.findByText('Responses: 42');
  expect(
    screen.queryByRole('button', { name: 'Projection mode' }),
  ).not.toBeInTheDocument();
});

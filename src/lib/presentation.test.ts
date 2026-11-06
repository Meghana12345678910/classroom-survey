// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import QRCode from 'qrcode';
import {
  generateQrPng,
  loadPresentation,
  publicSurveyUrl,
} from './presentation';

const api = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  single: vi.fn(),
  count: vi.fn(),
}));
vi.mock('./supabase', () => ({ getSupabaseClient: () => api }));
vi.mock('./surveys', async (original) => ({
  ...(await original<typeof import('./surveys')>()),
  surveyResponseCount: api.count,
}));
afterEach(() => vi.restoreAllMocks());

it('uses the current website origin and public slug rather than a hardcoded host or survey ID', () => {
  expect(publicSurveyUrl('x7kf2q', 'https://classroom.example')).toBe(
    'https://classroom.example/s/x7kf2q',
  );
  expect(publicSurveyUrl('uuid-with-dashes', 'http://localhost:5173')).toBe(
    'http://localhost:5173/s/uuid-with-dashes',
  );
});
it.each([null, '', '../login', 'https://evil.example'])(
  'rejects an absent or unsafe public slug: %s',
  (slug) => {
    expect(() => publicSurveyUrl(slug, 'https://classroom.example')).toThrow(
      'public identifier',
    );
  },
);
it('generates a real 1024px PNG with the same URL used by the fallback link', async () => {
  const spy = vi.spyOn(QRCode, 'toDataURL');
  const url = publicSurveyUrl('test-slug', 'https://classroom.example');
  const png = await generateQrPng(url);
  const buffer = Buffer.from(png.split(',')[1], 'base64');
  expect(png).toMatch(/^data:image\/png;base64,/);
  expect(buffer.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(buffer.readUInt32BE(16)).toBe(1024);
  expect(buffer.readUInt32BE(20)).toBe(1024);
  expect(spy).toHaveBeenCalledWith(
    url,
    expect.objectContaining({ type: 'image/png', margin: 4, width: 1024 }),
  );
});
it('sanitizes QR generation errors', async () => {
  vi.spyOn(QRCode, 'toDataURL').mockRejectedValueOnce(
    new Error('RAW_PRIVATE_DETAIL'),
  );
  await expect(
    generateQrPng('https://classroom.example/s/test'),
  ).rejects.toThrow('Unable to generate the QR code');
});
it('loads the survey and its instructor-only response count', async () => {
  api.from.mockReturnValue(api);
  api.select.mockReturnValue(api);
  api.eq.mockReturnValue(api);
  api.single.mockResolvedValue({
    data: { id: 'id', status: 'active', public_slug: 'slug' },
    error: null,
  });
  api.count.mockResolvedValue(42);
  expect(await loadPresentation('id')).toMatchObject({
    responseCount: 42,
    survey: { id: 'id' },
  });
  expect(api.eq).toHaveBeenCalledWith('id', 'id');
  expect(api.count).toHaveBeenCalledWith('id');
});
it('maps a missing survey without leaking a database error', async () => {
  api.from.mockReturnValue(api);
  api.select.mockReturnValue(api);
  api.eq.mockReturnValue(api);
  api.single.mockResolvedValue({
    data: null,
    error: { code: 'PGRST116', message: 'RAW_PRIVATE_DETAIL' },
  });
  await expect(loadPresentation('missing')).rejects.toThrow(
    'Survey not found.',
  );
});

it.each(['https://classroom-survey.pages.dev', 'https://surveys.example.edu'])(
  'uses a representative production origin for QR and public links: %s',
  (origin) => {
    expect(publicSurveyUrl('non-sequential-slug', origin)).toBe(
      `${origin}/s/non-sequential-slug`,
    );
  },
);

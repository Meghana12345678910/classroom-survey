import QRCode from 'qrcode';
import { getSupabaseClient } from './supabase';
import { surveyResponseCount, type Survey } from './surveys';

export function publicSurveyUrl(slug: string | null, origin: string): string {
  if (!slug || !/^[a-zA-Z0-9_-]+$/.test(slug)) {
    throw new Error(
      'This survey has no valid public identifier. Activate it from the dashboard.',
    );
  }
  const base = new URL(origin);
  if (!['http:', 'https:'].includes(base.protocol))
    throw new Error('A browser website address is required.');
  return new URL(`/s/${encodeURIComponent(slug)}`, base.origin).href;
}

export async function generateQrPng(url: string): Promise<string> {
  try {
    return await QRCode.toDataURL(url, {
      type: 'image/png',
      width: 1024,
      margin: 4,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    });
  } catch {
    throw new Error(
      'Unable to generate the QR code. Use the survey link or refresh to try again.',
    );
  }
}

export async function loadPresentation(
  id: string,
): Promise<{ survey: Survey; responseCount: number }> {
  let notFound = false;
  try {
    const { data, error } = await getSupabaseClient()
      .from('surveys')
      .select('*')
      .eq('id', id)
      .single();
    notFound = error?.code === 'PGRST116';
    if (error || !data) throw new Error();
    const responseCount = await surveyResponseCount(id);
    return { survey: data as Survey, responseCount };
  } catch {
    if (notFound) throw new Error('Survey not found.');
    throw new Error(
      'Unable to load the presentation. Check your connection and try again.',
    );
  }
}

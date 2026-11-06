import { getSupabaseClient } from './supabase';

export type SurveyStatus = 'draft' | 'active' | 'closed' | 'archived';
export const statusLabels: Record<SurveyStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  closed: 'Closed',
  archived: 'Archived',
};
export interface Survey {
  id: string;
  title: string;
  description: string | null;
  status: SurveyStatus;
  public_slug: string | null;
  created_at: string;
  updated_at: string;
}

export async function listSurveys(): Promise<Survey[]> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('surveys')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !data) throw new Error();
    return data as Survey[];
  } catch {
    throw new Error(
      'Unable to load surveys. Check your connection and try again.',
    );
  }
}

export async function surveyResponseCount(id: string): Promise<number> {
  try {
    const { count, error } = await getSupabaseClient()
      .from('responses')
      .select('id', { count: 'exact', head: true })
      .eq('survey_id', id);
    if (error || count === null) throw new Error();
    return count;
  } catch {
    throw new Error(
      'Unable to check responses. The survey has not been deleted. Please try again.',
    );
  }
}

export async function deleteSurvey(id: string): Promise<void> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('surveys')
      .delete()
      .eq('id', id)
      .select('id')
      .single();
    if (error || !data) throw new Error();
  } catch {
    throw new Error(
      'Unable to delete the survey. Please refresh and try again.',
    );
  }
}

export async function archiveSurvey(id: string): Promise<void> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('surveys')
      .update({ status: 'archived' })
      .eq('id', id)
      .select('id')
      .single();
    if (error || !data) throw new Error();
  } catch {
    throw new Error(
      'Unable to archive the survey. Please refresh and try again.',
    );
  }
}

const lifecycleMessages: Record<string, string> = {
  SURVEY_HAS_NO_QUESTIONS:
    'Add at least one question before activating this survey.',
  INVALID_SURVEY_CHOICES:
    'Each question needs valid choices before activation.',
  SURVEY_ARCHIVED: 'Archived surveys cannot be activated.',
  SURVEY_NOT_FOUND:
    'This survey no longer exists. Please refresh the dashboard.',
  SURVEY_NOT_ACTIVE:
    'This survey is no longer active. Please refresh the dashboard.',
  AUTHENTICATION_REQUIRED: 'Please log in again to manage surveys.',
};

export async function changeSurveyStatus(
  id: string,
  action: 'activate' | 'close',
): Promise<void> {
  let result;
  try {
    result = await getSupabaseClient().rpc(`${action}_survey`, {
      p_survey_id: id,
    });
  } catch {
    throw new Error(
      'Unable to update the survey. Check your connection and try again.',
    );
  }
  if (result.error) {
    throw new Error(
      lifecycleMessages[result.error.message] ??
        'Unable to update the survey. Please refresh and try again.',
    );
  }
  if (!result.data || result.data.id !== id) {
    throw new Error(
      'Unable to confirm the survey update. Please refresh the dashboard.',
    );
  }
}

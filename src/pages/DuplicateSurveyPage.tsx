import PageLayout from '../components/PageLayout';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { prepareSurveyCopy, createSurveyCopy } from '../lib/survey-duplication';
import { validateDraft, type EditorDraft } from '../lib/survey-editor';

export default function DuplicateSurveyPage({
  surveyId,
}: {
  surveyId: string;
}) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<EditorDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    void prepareSurveyCopy(surveyId).then(
      (copy) => {
        if (active) {
          setDraft(copy);
          setLoading(false);
        }
      },
      () => {
        if (active) {
          setError(
            'Unable to load the survey to duplicate. It may no longer exist, or your connection may be unavailable.',
          );
          setLoading(false);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [surveyId, revision]);
  async function duplicate() {
    if (!draft || lock.current) return;
    lock.current = true;
    setPending(true);
    setError(null);
    try {
      const id = await createSurveyCopy(draft);
      if (mounted.current)
        navigate(`/surveys/${encodeURIComponent(id)}/edit`, { replace: true });
    } catch {
      if (mounted.current)
        setError(
          'Unable to confirm the copy. Retry with this page open, or check the dashboard before starting another copy.',
        );
    } finally {
      lock.current = false;
      if (mounted.current) setPending(false);
    }
  }
  const invalid = draft && Object.keys(validateDraft(draft)).length > 0;
  return (
    <PageLayout className="min-h-svh bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-3xl">
        <Link to="/dashboard" className="inline-block min-h-11 py-3 underline">
          Back to Dashboard
        </Link>
        <h1 className="mt-4 text-3xl font-semibold">Duplicate Survey</h1>
        {loading && (
          <p role="status" className="mt-6">
            Loading survey to duplicate...
          </p>
        )}
        {error && (
          <p role="alert" className="mt-6 text-red-800">
            {error}
          </p>
        )}
        {!loading && !draft && (
          <button
            className="mt-4 min-h-11 underline"
            onClick={() => {
              setLoading(true);
              setError(null);
              setRevision((r) => r + 1);
            }}
          >
            Retry loading survey
          </button>
        )}
        {draft && (
          <>
            <h2 className="mt-6 break-words text-xl font-medium">
              {draft.title}
            </h2>
            <p className="mt-3">
              Create a new Draft with {draft.questions.length} question(s).
              Questions and choices keep their order. Responses and public links
              are not copied; the original survey is preserved.
            </p>
            {invalid && (
              <p role="alert" className="mt-4 text-red-800">
                This survey has incomplete questions or choices and cannot be
                copied as a saved Draft. Review its content first.
              </p>
            )}
            <button
              type="button"
              disabled={pending || Boolean(invalid)}
              onClick={() => void duplicate()}
              className="mt-6 min-h-11 rounded-lg bg-slate-900 px-6 py-3 font-semibold text-white disabled:opacity-50"
            >
              {pending ? 'Creating copy...' : 'Create Draft Copy'}
            </button>
            {pending && (
              <p role="status" className="mt-4">
                Creating copy...
              </p>
            )}
          </>
        )}
      </div>
    </PageLayout>
  );
}

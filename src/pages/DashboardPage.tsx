import PageLayout from '../components/PageLayout';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth/useAuth';
import SurveyCard, { type SurveyAction } from '../components/SurveyCard';
import {
  archiveSurvey,
  changeSurveyStatus,
  deleteSurvey,
  listSurveys,
  surveyResponseCount,
  statusLabels,
  type Survey,
  type SurveyStatus,
} from '../lib/surveys';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { session, signOut } = useAuth();
  const [pending, setPending] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateThrough, setDateThrough] = useState('');
  const [status, setStatus] = useState<SurveyStatus | 'all'>('all');
  const [reload, setReload] = useState(0);
  const [listing, setListing] = useState<{
    surveys: Survey[];
    loading: boolean;
    error: string | null;
  }>({ surveys: [], loading: true, error: null });
  const actionLock = useRef(false);

  useEffect(() => {
    let active = true;
    void listSurveys().then(
      (surveys) => {
        if (active) setListing({ surveys, loading: false, error: null });
      },
      () => {
        if (active)
          setListing({
            surveys: [],
            loading: false,
            error:
              'Unable to load surveys. Check your connection and try again.',
          });
      },
    );
    return () => {
      active = false;
    };
  }, [reload]);

  function refresh() {
    setListing({ surveys: [], loading: true, error: null });
    setReload((value) => value + 1);
  }

  async function manage(survey: Survey, action: SurveyAction) {
    if (actionLock.current) return;
    actionLock.current = true;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      if (action === 'delete') {
        const count = await surveyResponseCount(survey.id);
        const warning =
          count > 0
            ? `This survey has ${count} recorded response(s). Archive instead to preserve results.\n\n`
            : '';
        if (
          !window.confirm(
            `${warning}Delete "${survey.title}"? This permanently deletes the survey, all questions, choices, responses, and answers.`,
          )
        )
          return;
        await deleteSurvey(survey.id);
      } else if (action === 'archive') {
        if (
          !window.confirm(
            `Archive "${survey.title}"? It will stop accepting responses. Existing results will be preserved.`,
          )
        )
          return;
        await archiveSurvey(survey.id);
      } else if (action === 'close') {
        if (
          !window.confirm(
            `Close "${survey.title}"? Students will no longer be able to submit responses.`,
          )
        )
          return;
        await changeSurveyStatus(survey.id, 'close');
      } else {
        const otherActive = listing.surveys.find(
          (item) => item.status === 'active' && item.id !== survey.id,
        );
        if (
          otherActive &&
          !window.confirm(
            `Activate "${survey.title}"? This will close "${otherActive.title}".`,
          )
        )
          return;
        await changeSurveyStatus(survey.id, 'activate');
      }
      setNotice(
        {
          delete: 'Survey deleted.',
          archive: 'Survey archived.',
          close: 'Survey closed.',
          activate: 'Survey activated.',
        }[action],
      );
      refresh();
      if (action === 'activate')
        navigate(`/surveys/${encodeURIComponent(survey.id)}/present`);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Unable to update the survey. Please try again.',
      );
    } finally {
      actionLock.current = false;
      setPending(false);
    }
  }
  async function logout() {
    if (actionLock.current) return;
    actionLock.current = true;
    setPending(true);
    setLoggingOut(true);
    setError(null);
    try {
      await signOut();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Unable to log out. Please try again.',
      );
    } finally {
      actionLock.current = false;
      setPending(false);
      setLoggingOut(false);
    }
  }
  const invalidRange = Boolean(
    dateFrom && dateThrough && dateFrom > dateThrough,
  );
  const visibleSurveys = listing.surveys.filter((survey) => {
    const created = new Date(survey.created_at);
    // Match the local calendar date displayed on each survey card, not UTC.
    const day = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}-${String(created.getDate()).padStart(2, '0')}`;
    return (
      !invalidRange &&
      (!dateFrom || day >= dateFrom) &&
      (!dateThrough || day <= dateThrough) &&
      (status === 'all' || survey.status === status) &&
      survey.title
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase())
    );
  });
  return (
    <PageLayout className="min-h-svh bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-5xl">
        <p className="text-sm font-medium text-slate-600">Classroom Survey</p>
        <h1 className="mt-2 text-3xl font-semibold">Dashboard</h1>
        <p className="mt-6 break-words">
          Signed in as {session?.user.email ?? session?.user.id}
        </p>
        <Link
          to="/surveys/new"
          aria-disabled={pending}
          onClick={(event) => {
            if (pending) event.preventDefault();
          }}
          className="mr-3 mt-6 inline-flex min-h-11 items-center rounded-lg border border-slate-500 bg-white px-6 py-3 font-semibold"
        >
          New Survey
        </Link>
        <button
          onClick={() => void logout()}
          disabled={pending}
          className="mt-6 min-h-11 rounded-lg bg-slate-900 px-6 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loggingOut ? 'Logging out…' : 'Logout'}
        </button>
        {error && (
          <p role="alert" className="mt-4 text-red-800">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-4 text-green-900">
            {notice}
          </p>
        )}
        {pending && (
          <p role="status" className="mt-4">
            {loggingOut ? 'Logging out…' : 'Updating survey…'}
          </p>
        )}
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="survey-search" className="block font-medium">
              Search by survey title
            </label>
            <input
              id="survey-search"
              type="search"
              value={search}
              disabled={pending}
              onChange={(event) => setSearch(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-lg border border-slate-500 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="survey-status" className="block font-medium">
              Status
            </label>
            <select
              id="survey-status"
              value={status}
              disabled={pending}
              onChange={(event) =>
                setStatus(event.target.value as SurveyStatus | 'all')
              }
              className="mt-2 min-h-11 w-full rounded-lg border border-slate-500 bg-white px-3 py-2"
            >
              <option value="all">All</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p id="history-help" className="mt-4 text-sm text-slate-600">
          To browse historical results, choose Closed or Archived and select
          View Results. Dates filter survey creation dates in your local time,
          including both endpoints. Archive surveys to preserve their responses.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="survey-date-from" className="block font-medium">
              Created from
            </label>
            <input
              id="survey-date-from"
              type="date"
              value={dateFrom}
              aria-describedby="history-help"
              disabled={pending}
              onChange={(event) => setDateFrom(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-lg border border-slate-500 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="survey-date-through" className="block font-medium">
              Created through
            </label>
            <input
              id="survey-date-through"
              type="date"
              value={dateThrough}
              aria-describedby={
                invalidRange ? 'history-help date-range-error' : 'history-help'
              }
              aria-invalid={invalidRange}
              disabled={pending}
              onChange={(event) => setDateThrough(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-lg border border-slate-500 bg-white px-3 py-2"
            />
          </div>
        </div>
        {invalidRange && (
          <p id="date-range-error" role="alert" className="mt-3 text-red-800">
            Created through must be on or after Created from.
          </p>
        )}
        {listing.loading ? (
          <p role="status" className="mt-8">
            Loading surveys…
          </p>
        ) : listing.error ? (
          <div className="mt-8">
            <p role="alert">{listing.error}</p>
            <button
              type="button"
              onClick={refresh}
              className="mt-3 min-h-11 underline"
            >
              Retry loading surveys
            </button>
          </div>
        ) : listing.surveys.length === 0 ? (
          <div className="mt-8">
            <p>You have not created any surveys yet.</p>
            <Link
              to="/surveys/new"
              className="mt-3 inline-block min-h-11 underline"
            >
              Create Your First Survey
            </Link>
          </div>
        ) : (
          <section aria-label="Surveys" className="mt-8 space-y-4">
            {visibleSurveys.map((survey) => (
              <SurveyCard
                key={survey.id}
                survey={survey}
                busy={pending}
                onAction={(item, action) => void manage(item, action)}
              />
            ))}
            {!invalidRange && visibleSurveys.length === 0 && (
              <p>No surveys match your search.</p>
            )}
          </section>
        )}
      </div>
    </PageLayout>
  );
}

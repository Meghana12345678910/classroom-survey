import PageLayout from '../components/PageLayout';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import ResultsChart from '../components/ResultsChart';
import { loadSurveyResults, type SurveyResults } from '../lib/results';
import { statusLabels } from '../lib/surveys';
import { downloadSurveyCsv, loadSurveyCsv } from '../lib/csv-export';

export default function ResultsPage({ surveyId }: { surveyId: string }) {
  const [data, setData] = useState<SurveyResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportLock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function exportCsv() {
    if (exportLock.current) return;
    exportLock.current = true;
    setExporting(true);
    setExportError(null);
    try {
      const csv = await loadSurveyCsv(surveyId);
      if (mounted.current) downloadSurveyCsv(csv, surveyId);
    } catch {
      if (mounted.current)
        setExportError(
          'Unable to export results. Check your instructor session and connection, then try again.',
        );
    } finally {
      exportLock.current = false;
      if (mounted.current) setExporting(false);
    }
  }
  useEffect(() => {
    let active = true;
    void loadSurveyResults(surveyId).then(
      (loaded) => {
        if (active) {
          setData(loaded);
          setLoading(false);
        }
      },
      (failure) => {
        if (active) {
          setError(
            failure instanceof Error
              ? failure.message
              : 'Unable to load results.',
          );
          setLoading(false);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [surveyId, revision]);
  function refresh() {
    setLoading(true);
    setError(null);
    setData(null);
    setRevision((value) => value + 1);
  }
  return (
    <PageLayout className="min-h-svh bg-slate-50 px-4 py-10 text-slate-950 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link to="/dashboard" className="inline-block min-h-11 py-3 underline">
          Back to Dashboard
        </Link>
        <h1 className="mt-4 break-words text-3xl font-semibold">
          {data ? data.title : 'Survey Results'}
        </h1>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={loading || exporting}
            onClick={refresh}
            className="min-h-11 rounded-lg border border-slate-500 bg-white px-5 py-3 font-medium disabled:opacity-50"
          >
            {loading ? 'Loading results…' : 'Refresh Results'}
          </button>
          <button
            type="button"
            disabled={loading || !data || exporting}
            onClick={() => void exportCsv()}
            className="min-h-11 rounded-lg border border-slate-500 bg-white px-5 py-3 font-medium disabled:opacity-50"
          >
            {exporting ? 'Exporting CSV…' : 'Export CSV'}
          </button>
          {data?.status === 'active' && (
            <Link
              to={`/surveys/${encodeURIComponent(surveyId)}/present`}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-500 bg-white px-5 py-3"
            >
              Present QR
            </Link>
          )}
        </div>
        {exportError && (
          <p role="alert" className="mt-6 text-red-800">
            {exportError}
          </p>
        )}
        {exporting && (
          <p role="status" className="mt-4">
            Preparing CSV download…
          </p>
        )}
        {error && (
          <p role="alert" className="mt-6 text-red-800">
            {error}
          </p>
        )}
        {loading ? (
          <p role="status" className="mt-6">
            Loading results…
          </p>
        ) : data ? (
          <>
            <p className="mt-6 text-xl font-medium">
              {data.response_count} responses
            </p>
            <p className="mt-2 text-slate-600">
              Status: {statusLabels[data.status]}
            </p>
            <p className="mt-3 text-sm text-slate-600">
              Percentages use all survey responses, including unanswered
              questions, and are rounded to one decimal place.
            </p>
            {data.response_count === 0 && (
              <p
                role="status"
                className="mt-6 rounded-lg border border-slate-300 bg-white p-4"
              >
                {data.status === 'active'
                  ? 'No responses yet. Display the QR code so students can join.'
                  : 'No responses recorded for this survey.'}
              </p>
            )}
            {data.questions.length === 0 && (
              <p className="mt-6">This survey has no questions.</p>
            )}
            <div className="mt-8 space-y-6">
              {data.questions.map((question, index) => (
                <section
                  key={question.question_id}
                  aria-labelledby={`question-${question.question_id}`}
                  className="min-w-0 rounded-xl border border-slate-300 bg-white p-5 sm:p-6"
                >
                  <h2
                    id={`question-${question.question_id}`}
                    className="break-words text-xl font-semibold"
                  >
                    {index + 1}. {question.question_text}
                  </h2>
                  <p className="mt-3">
                    Recorded answers: {question.response_count} of{' '}
                    {data.response_count}
                  </p>
                  <p className="mt-1 font-medium">
                    Unanswered: {question.unanswered_count}
                  </p>
                  {question.unavailable_count > 0 && (
                    <p className="mt-2 text-amber-900">
                      Unavailable choices: {question.unavailable_count}. These
                      recorded answers no longer reference an available choice.
                    </p>
                  )}
                  <ResultsChart
                    choices={question.choices}
                    total={data.response_count}
                    question={question.question_text}
                  />
                  <table className="mt-5 w-full table-fixed text-left text-sm">
                    <caption className="sr-only">
                      Choice counts and percentages for {question.question_text}
                    </caption>
                    <thead>
                      <tr className="border-b border-slate-300">
                        <th scope="col" className="w-3/5 py-3 pr-3">
                          Choice
                        </th>
                        <th scope="col" className="py-3 text-right">
                          Count
                        </th>
                        <th scope="col" className="py-3 text-right">
                          Percent
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {question.choices.map((choice) => (
                        <tr
                          key={choice.choice_id}
                          className="border-b border-slate-200"
                        >
                          <th
                            scope="row"
                            className="break-words py-3 pr-3 font-normal"
                          >
                            {choice.choice_text}
                          </th>
                          <td className="py-3 text-right tabular-nums">
                            {choice.count}
                          </td>
                          <td className="py-3 text-right tabular-nums">
                            {choice.percentage.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {question.choices.length === 0 && (
                    <p className="mt-3">
                      No choices are available for this question.
                    </p>
                  )}
                </section>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </PageLayout>
  );
}

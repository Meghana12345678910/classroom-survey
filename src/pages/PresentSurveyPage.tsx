import PageLayout from '../components/PageLayout';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  generateQrPng,
  loadPresentation,
  publicSurveyUrl,
} from '../lib/presentation';
import { changeSurveyStatus, type Survey } from '../lib/surveys';

interface Presentation {
  survey: Survey;
  responseCount: number;
  url: string | null;
  png: string | null;
  qrError: string | null;
}
const buttonStyle =
  'inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-500 bg-white px-5 py-3 font-medium disabled:cursor-not-allowed disabled:opacity-50';

export default function PresentSurveyPage({ surveyId }: { surveyId: string }) {
  const [data, setData] = useState<Presentation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [reload, setReload] = useState(0);
  const [projection, setProjection] = useState(false);
  const actionLock = useRef(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const result = await loadPresentation(surveyId);
        let url: string | null = null;
        let png: string | null = null;
        let qrError: string | null = null;
        if (result.survey.status === 'active') {
          try {
            url = publicSurveyUrl(
              result.survey.public_slug,
              window.location.origin,
            );
            png = await generateQrPng(url);
          } catch {
            qrError =
              'Unable to display the QR code. Refresh to try again, or use the survey link if shown.';
          }
        }
        if (mounted) {
          setData({ ...result, url, png, qrError });
          setLoading(false);
        }
      } catch (failure) {
        if (mounted) {
          setError(
            failure instanceof Error
              ? failure.message
              : 'Unable to load the presentation.',
          );
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, [surveyId, reload]);

  function refresh() {
    setLoading(true);
    setError(null);
    setData(null);
    setReload((value) => value + 1);
  }
  async function close() {
    if (actionLock.current || !data || data.survey.status !== 'active') return;
    if (
      !window.confirm(
        `Close "${data.survey.title}"? Students will no longer be able to submit responses.`,
      )
    )
      return;
    actionLock.current = true;
    setClosing(true);
    setError(null);
    try {
      await changeSurveyStatus(surveyId, 'close');
      setData({
        ...data,
        survey: { ...data.survey, status: 'closed' },
        url: null,
        png: null,
        qrError: null,
      });
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Unable to close the survey.',
      );
    } finally {
      actionLock.current = false;
      setClosing(false);
    }
  }

  return (
    <PageLayout
      className={`min-h-svh bg-white px-6 py-10 text-center text-slate-950 ${projection ? 'projection-mode' : ''}`}
    >
      <div className="mx-auto max-w-5xl">
        {loading ? (
          <p role="status">Loading presentation…</p>
        ) : data ? (
          <>
            <h1 className="break-words text-3xl font-semibold sm:text-5xl">
              {data.survey.title}
            </h1>
            {data.survey.status === 'active' ? (
              <>
                {data.png && (
                  <img
                    src={data.png}
                    alt={`QR code to answer ${data.survey.title}`}
                    width={1024}
                    height={1024}
                    className="presentation-qr mx-auto mt-8"
                  />
                )}
                {data.url && (
                  <a
                    href={data.url}
                    className="mt-6 inline-block break-all text-xl underline sm:text-3xl"
                  >
                    {data.url}
                  </a>
                )}
                {data.qrError && (
                  <p role="alert" className="mt-4 text-red-800">
                    {data.qrError}
                  </p>
                )}
              </>
            ) : (
              <p role="status" className="mt-10 text-2xl">
                {data.survey.status === 'draft'
                  ? 'This survey is a Draft. Activate it from the dashboard to present it.'
                  : 'This survey is no longer accepting responses.'}
              </p>
            )}
            <p className="mt-6 text-2xl font-medium" aria-live="polite">
              Responses: {data.responseCount}
            </p>
            {data.survey.status === 'active' && (
              <button
                type="button"
                aria-pressed={projection}
                className={`${buttonStyle} mt-6`}
                onClick={() => setProjection((value) => !value)}
              >
                {projection ? 'Exit projection mode' : 'Projection mode'}
              </button>
            )}
            <div
              hidden={projection && data.survey.status === 'active'}
              className="mt-8 flex flex-wrap justify-center gap-3"
            >
              <button
                type="button"
                className={buttonStyle}
                disabled={closing}
                onClick={refresh}
              >
                Refresh count and status
              </button>
              {data.survey.status === 'active' && (
                <button
                  type="button"
                  className={buttonStyle}
                  disabled={closing}
                  onClick={() => void close()}
                >
                  {closing ? 'Closing…' : 'Close Survey'}
                </button>
              )}
              {data.png && (
                <a
                  href={data.png}
                  download={`survey-${surveyId}-qr.png`}
                  className={buttonStyle}
                >
                  Download QR Code
                </a>
              )}
              <Link
                to={`/surveys/${encodeURIComponent(surveyId)}/results`}
                className={buttonStyle}
              >
                View Results
              </Link>
            </div>
          </>
        ) : null}
        {error && (
          <div className="mt-6">
            <p role="alert" className="text-red-800">
              {error}
            </p>
            {!data && (
              <button
                type="button"
                className={`${buttonStyle} mt-4`}
                onClick={refresh}
              >
                Retry loading presentation
              </button>
            )}
          </div>
        )}
        <Link
          to="/dashboard"
          hidden={projection && data?.survey.status === 'active'}
          className="mt-8 inline-block min-h-11 py-3 underline"
        >
          Back to Dashboard
        </Link>
      </div>
    </PageLayout>
  );
}

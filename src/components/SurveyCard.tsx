import { Link } from 'react-router';
import { statusLabels, type Survey, type SurveyStatus } from '../lib/surveys';

export type SurveyAction = 'delete' | 'archive' | 'activate' | 'close';
const badgeStyles: Record<SurveyStatus, string> = {
  draft: 'bg-slate-100 text-slate-800',
  active: 'bg-green-100 text-green-900',
  closed: 'bg-amber-100 text-amber-900',
  archived: 'bg-violet-100 text-violet-900',
};
const actionStyle =
  'inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50';

export default function SurveyCard({
  survey,
  busy,
  onAction,
}: {
  survey: Survey;
  busy: boolean;
  onAction: (survey: Survey, action: SurveyAction) => void;
}) {
  const base = `/surveys/${encodeURIComponent(survey.id)}`;
  const linkProps = {
    className: actionStyle,
    'aria-disabled': busy,
    tabIndex: busy ? -1 : undefined,
    onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (busy) event.preventDefault();
    },
  };
  return (
    <article
      aria-labelledby={`survey-${survey.id}`}
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2
          id={`survey-${survey.id}`}
          className="min-w-0 break-words text-xl font-semibold"
        >
          {survey.title}
        </h2>
        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${badgeStyles[survey.status]}`}
        >
          Status: {statusLabels[survey.status]}
        </span>
      </div>
      <p className="mt-3 text-sm text-slate-600">
        Created:{' '}
        <time dateTime={survey.created_at}>
          {new Date(survey.created_at).toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          })}
        </time>
      </p>
      <div
        className="mt-5 flex flex-wrap gap-2"
        aria-label={`Actions for ${survey.title}`}
      >
        {(survey.status === 'draft' || survey.status === 'closed') && (
          <Link to={`${base}/edit`} {...linkProps}>
            Edit
          </Link>
        )}
        <Link to={`${base}/duplicate`} {...linkProps}>
          Duplicate
        </Link>
        <Link to={`${base}/results`} {...linkProps}>
          View Results
        </Link>
        {survey.status === 'active' && (
          <Link to={`${base}/present`} {...linkProps}>
            Present QR
          </Link>
        )}
        {(survey.status === 'draft' || survey.status === 'closed') && (
          <button
            type="button"
            className={actionStyle}
            disabled={busy}
            onClick={() => onAction(survey, 'activate')}
          >
            Activate
          </button>
        )}
        {survey.status === 'active' && (
          <button
            type="button"
            className={actionStyle}
            disabled={busy}
            onClick={() => onAction(survey, 'close')}
          >
            Close
          </button>
        )}
        {survey.status !== 'archived' && (
          <button
            type="button"
            className={actionStyle}
            disabled={busy}
            onClick={() => onAction(survey, 'archive')}
          >
            Archive
          </button>
        )}
        <button
          type="button"
          className={`${actionStyle} text-red-800`}
          disabled={busy}
          onClick={() => onAction(survey, 'delete')}
        >
          Delete
        </button>
      </div>
    </article>
  );
}

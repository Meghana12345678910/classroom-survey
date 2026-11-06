import PageLayout from '../components/PageLayout';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import {
  loadStudentSurvey,
  StudentSubmissionError,
  submitStudentSurvey,
  validateStudentAnswers,
  type StudentSurveyResult,
} from '../lib/student-survey';
import {
  AnonymousTokenError,
  getAnonymousBrowserToken,
} from '../lib/anonymous-token';

export default function StudentSurveyPage({ slug }: { slug: string }) {
  const [result, setResult] = useState<StudentSurveyResult | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [finished, setFinished] = useState<'success' | 'duplicate' | null>(
    null,
  );
  const submitLock = useRef(false);

  useEffect(() => {
    let active = true;
    void loadStudentSurvey(slug).then(
      (loaded) => {
        if (active) setResult(loaded);
      },
      () => {
        if (active)
          setLoadError(
            'Unable to load the survey. Check your connection and try again.',
          );
      },
    );
    return () => {
      active = false;
    };
  }, [slug, reload]);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current || result?.kind !== 'active' || finished) return;
    const validation = validateStudentAnswers(result.survey, answers);
    setErrors(validation);
    setError(null);
    if (Object.keys(validation).length) {
      setError('Please answer every question before submitting.');
      return;
    }
    submitLock.current = true;
    setPending(true);
    try {
      const requestToken = await getAnonymousBrowserToken();
      await submitStudentSurvey(result.survey, answers, requestToken);
      setFinished('success');
    } catch (failure) {
      if (
        failure instanceof StudentSubmissionError &&
        failure.code === 'closed'
      )
        setResult({ kind: 'closed' });
      else if (
        failure instanceof StudentSubmissionError &&
        failure.code === 'duplicate'
      )
        setFinished('duplicate');
      else
        setError(
          failure instanceof StudentSubmissionError ||
            failure instanceof AnonymousTokenError
            ? failure.message
            : 'Unable to submit your response. Please try again. Your answers are still here.',
        );
    } finally {
      submitLock.current = false;
      setPending(false);
    }
  }

  return (
    <PageLayout className="min-h-svh bg-slate-50 px-4 py-8 text-slate-950 sm:px-6">
      <div className="mx-auto max-w-2xl">
        {finished === 'success' ? (
          <section role="status" className="rounded-xl bg-white p-8">
            <h1 className="text-3xl font-semibold">Thank you!</h1>
            <p className="mt-4 text-lg">Your response has been recorded.</p>
          </section>
        ) : finished === 'duplicate' ? (
          <p role="status" className="text-xl">
            You have already submitted a response to this survey.
          </p>
        ) : loadError ? (
          <>
            <p role="alert">{loadError}</p>
            <button
              type="button"
              className="mt-4 min-h-11 rounded-lg border border-slate-500 px-5 py-3"
              onClick={() => {
                setLoadError(null);
                setReload((value) => value + 1);
              }}
            >
              Retry loading survey
            </button>
          </>
        ) : !result ? (
          <p role="status">Loading survey…</p>
        ) : result.kind === 'closed' ? (
          <p role="status" className="text-xl">
            This survey is no longer accepting responses.
          </p>
        ) : result.kind === 'not_found' ? (
          <h1 className="text-2xl font-semibold">Survey not found.</h1>
        ) : (
          <>
            <h1 className="break-words text-3xl font-semibold">
              {result.survey.title}
            </h1>
            {result.survey.description && (
              <p className="mt-4 whitespace-pre-wrap break-words text-lg leading-relaxed text-slate-700">
                {result.survey.description}
              </p>
            )}
            <form
              noValidate
              onSubmit={submit}
              aria-busy={pending}
              className="mt-8 space-y-6"
            >
              {result.survey.questions.map((question, index) => (
                <fieldset
                  key={question.id}
                  disabled={pending}
                  aria-describedby={
                    errors[question.id]
                      ? `answer-error-${question.id}`
                      : undefined
                  }
                  aria-invalid={Boolean(errors[question.id])}
                  className="min-w-0 rounded-xl border border-slate-300 bg-white p-5"
                >
                  <legend className="max-w-full break-words px-2 text-lg font-semibold">
                    {index + 1}. {question.question_text}
                  </legend>
                  <div className="mt-2 space-y-3">
                    {question.choices.map((choice) => (
                      <label
                        key={choice.id}
                        htmlFor={`answer-${choice.id}`}
                        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-slate-300 px-4 py-3"
                      >
                        <input
                          id={`answer-${choice.id}`}
                          type="radio"
                          name={`question-${question.id}`}
                          value={choice.id}
                          required
                          checked={answers[question.id] === choice.id}
                          onChange={() => {
                            setAnswers((current) => ({
                              ...current,
                              [question.id]: choice.id,
                            }));
                            setErrors((current) => {
                              const next = { ...current };
                              delete next[question.id];
                              return next;
                            });
                            setError(null);
                          }}
                          className="h-5 w-5 shrink-0"
                        />
                        <span className="min-w-0 break-words text-base">
                          {choice.choice_text}
                        </span>
                      </label>
                    ))}
                  </div>
                  {errors[question.id] && (
                    <p
                      id={`answer-error-${question.id}`}
                      className="mt-3 text-sm text-red-800"
                    >
                      {errors[question.id]}
                    </p>
                  )}
                </fieldset>
              ))}
              {error && (
                <p role="alert" className="text-red-800">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={pending}
                className="min-h-12 w-full rounded-lg bg-slate-950 px-6 py-4 text-lg font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending ? 'Submitting…' : 'Submit'}
              </button>
            </form>
          </>
        )}
      </div>
    </PageLayout>
  );
}

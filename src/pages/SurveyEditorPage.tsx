import PageLayout from '../components/PageLayout';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  loadEditor,
  newDraft,
  newQuestion,
  saveDraft,
  validateDraft,
  type EditorDraft,
  type EditorQuestion,
} from '../lib/survey-editor';
import { changeSurveyStatus } from '../lib/surveys';

const inputStyle =
  'mt-2 min-h-11 w-full rounded-lg border border-slate-500 bg-white px-3 py-2';
const buttonStyle =
  'min-h-11 rounded-lg border border-slate-500 bg-white px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50';

function move<T>(items: T[], index: number, delta: number): T[] {
  const result = [...items];
  const target = index + delta;
  if (target < 0 || target >= items.length) return result;
  [result[index], result[target]] = [result[target], result[index]];
  return result;
}

export default function SurveyEditorPage({ surveyId }: { surveyId?: string }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<EditorDraft>(newDraft);
  const [loading, setLoading] = useState(Boolean(surveyId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [locked, setLocked] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const saveLock = useRef(false);

  useEffect(() => {
    if (!surveyId) return;
    let active = true;
    void loadEditor(surveyId).then(
      (loaded) => {
        if (!active) return;
        setDraft(loaded);
        setLocked(
          loaded.status === 'active'
            ? 'Close this survey on the dashboard before editing it.'
            : loaded.status === 'archived'
              ? 'Archived surveys cannot be edited.'
              : loaded.responseCount > 0
                ? 'This survey has responses and cannot be edited. Existing results are preserved.'
                : null,
        );
        setLoading(false);
      },
      (failure) => {
        if (active) {
          setLoadError(
            failure instanceof Error
              ? failure.message
              : 'Unable to load the survey.',
          );
          setLoading(false);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [surveyId]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function edit(next: EditorDraft) {
    setDraft(next);
    setDirty(true);
    setNotice(null);
    setError(null);
    setErrors({});
  }
  function changeQuestion(id: string, patch: Partial<EditorQuestion>) {
    edit({
      ...draft,
      questions: draft.questions.map((q) =>
        q.id === id ? { ...q, ...patch } : q,
      ),
    });
  }
  async function submit(event: SubmitEvent<HTMLFormElement>, activate = false) {
    event.preventDefault();
    if (saveLock.current || locked) return;
    const validation = validateDraft(draft);
    setErrors(validation);
    setNotice(null);
    setError(null);
    if (Object.keys(validation).length) {
      setError('Please correct the marked fields before saving.');
      return;
    }
    if (
      activate &&
      !window.confirm(
        'Save and activate this survey? Any currently active survey will be closed.',
      )
    )
      return;
    saveLock.current = true;
    setSaving(true);
    try {
      const saved = await saveDraft(draft);
      setDraft({ ...draft, updated_at: saved.updated_at });
      setDirty(false);
      setNotice('Saved as Draft.');
      if (activate) {
        await changeSurveyStatus(saved.id, 'activate');
        navigate(`/surveys/${encodeURIComponent(saved.id)}/present`);
      } else if (!surveyId)
        navigate(`/surveys/${encodeURIComponent(saved.id)}/edit`, {
          replace: true,
        });
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Unable to save. Your edits are still here.',
      );
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }
  function fieldError(key: string) {
    return errors[key] ? (
      <p id={`error-${key}`} className="mt-1 text-sm text-red-800">
        {errors[key]}
      </p>
    ) : null;
  }

  return (
    <PageLayout className="min-h-svh bg-slate-50 px-6 py-10 text-slate-900">
      <div className="mx-auto max-w-3xl">
        <Link
          to="/dashboard"
          className="underline"
          onClick={(event) => {
            if (
              saving ||
              (dirty &&
                !window.confirm(
                  'Leave the editor? Unsaved changes will be lost.',
                ))
            )
              event.preventDefault();
          }}
        >
          Back to Dashboard
        </Link>
        <h1 className="mt-5 text-3xl font-semibold">
          {surveyId ? 'Edit Survey' : 'New Survey'}
        </h1>
        {loading ? (
          <p role="status" className="mt-6">
            Loading survey…
          </p>
        ) : loadError ? (
          <div className="mt-6">
            <p role="alert">{loadError}</p>
            <button
              type="button"
              className={`${buttonStyle} mt-4`}
              onClick={() => window.location.reload()}
            >
              Retry loading survey
            </button>
          </div>
        ) : (
          <>
            {locked && (
              <p role="alert" className="mt-6">
                {locked}
              </p>
            )}
            <form
              noValidate
              onSubmit={(event) => {
                const activate =
                  (
                    event.nativeEvent as globalThis.SubmitEvent
                  ).submitter?.getAttribute('value') === 'activate';
                void submit(event, activate);
              }}
              className="mt-6 space-y-6"
              aria-busy={saving}
            >
              <fieldset
                disabled={saving || Boolean(locked)}
                className="min-w-0 space-y-6"
              >
                <div>
                  <label htmlFor="survey-title" className="font-medium">
                    Survey Title
                  </label>
                  <input
                    id="survey-title"
                    required
                    value={draft.title}
                    onChange={(e) => edit({ ...draft, title: e.target.value })}
                    className={inputStyle}
                    aria-invalid={Boolean(errors.title)}
                    aria-describedby={errors.title ? 'error-title' : undefined}
                  />
                  {fieldError('title')}
                </div>
                <div>
                  <label htmlFor="survey-description" className="font-medium">
                    Description (optional)
                  </label>
                  <textarea
                    id="survey-description"
                    value={draft.description}
                    onChange={(e) =>
                      edit({ ...draft, description: e.target.value })
                    }
                    className={inputStyle}
                    rows={3}
                  />
                </div>
                {draft.questions.map((question, index) => (
                  <section
                    key={question.id}
                    aria-label={`Question ${index + 1}`}
                    className="rounded-xl border border-slate-300 bg-white p-5"
                  >
                    <h2 className="text-xl font-semibold">
                      Question {index + 1}
                    </h2>
                    <label
                      htmlFor={`text-${question.id}`}
                      className="mt-4 block font-medium"
                    >
                      Question text
                    </label>
                    <textarea
                      id={`text-${question.id}`}
                      required
                      value={question.question_text}
                      onChange={(e) =>
                        changeQuestion(question.id, {
                          question_text: e.target.value,
                        })
                      }
                      className={inputStyle}
                      aria-invalid={Boolean(errors[question.id])}
                      aria-describedby={
                        errors[question.id] ? `error-${question.id}` : undefined
                      }
                    />
                    {fieldError(question.id)}
                    <label
                      htmlFor={`type-${question.id}`}
                      className="mt-4 block font-medium"
                    >
                      Type
                    </label>
                    <select
                      id={`type-${question.id}`}
                      value={question.question_type}
                      className={inputStyle}
                      onChange={(e) => {
                        const type = e.target
                          .value as EditorQuestion['question_type'];
                        if (type === question.question_type) return;
                        if (
                          type === 'true_false' &&
                          question.choices.some((c) => c.choice_text.trim()) &&
                          !window.confirm(
                            'Switch to True / False? Existing choices will be replaced.',
                          )
                        )
                          return;
                        changeQuestion(question.id, {
                          question_type: type,
                          choices:
                            type === 'true_false'
                              ? ['True', 'False'].map((choice_text) => ({
                                  id: crypto.randomUUID(),
                                  choice_text,
                                }))
                              : question.choices,
                        });
                      }}
                    >
                      <option value="multiple_choice">Multiple Choice</option>
                      <option value="true_false">True / False</option>
                    </select>
                    <div className="mt-4 space-y-4">
                      {question.choices.map((choice, ci) => (
                        <div key={choice.id}>
                          <label
                            htmlFor={`choice-${choice.id}`}
                            className="font-medium"
                          >
                            Choice {ci + 1}
                          </label>
                          <input
                            id={`choice-${choice.id}`}
                            required
                            readOnly={question.question_type === 'true_false'}
                            value={choice.choice_text}
                            onChange={(e) =>
                              changeQuestion(question.id, {
                                choices: question.choices.map((c) =>
                                  c.id === choice.id
                                    ? { ...c, choice_text: e.target.value }
                                    : c,
                                ),
                              })
                            }
                            className={inputStyle}
                            aria-invalid={Boolean(errors[choice.id])}
                            aria-describedby={
                              errors[choice.id]
                                ? `error-${choice.id}`
                                : undefined
                            }
                          />
                          {fieldError(choice.id)}
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              className={buttonStyle}
                              disabled={ci === 0}
                              aria-label={`Move choice ${ci + 1} up`}
                              onClick={() =>
                                changeQuestion(question.id, {
                                  choices: move(question.choices, ci, -1),
                                })
                              }
                            >
                              Move up
                            </button>
                            <button
                              type="button"
                              className={buttonStyle}
                              disabled={ci === question.choices.length - 1}
                              aria-label={`Move choice ${ci + 1} down`}
                              onClick={() =>
                                changeQuestion(question.id, {
                                  choices: move(question.choices, ci, 1),
                                })
                              }
                            >
                              Move down
                            </button>
                            {question.question_type === 'multiple_choice' && (
                              <button
                                type="button"
                                className={buttonStyle}
                                aria-label={`Delete choice ${ci + 1}`}
                                onClick={() => {
                                  if (window.confirm('Delete this choice?'))
                                    changeQuestion(question.id, {
                                      choices: question.choices.filter(
                                        (c) => c.id !== choice.id,
                                      ),
                                    });
                                }}
                              >
                                Delete Choice
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    {fieldError(`${question.id}-choices`)}
                    <div className="mt-5 flex flex-wrap gap-2">
                      {question.question_type === 'multiple_choice' && (
                        <button
                          type="button"
                          className={buttonStyle}
                          onClick={() =>
                            changeQuestion(question.id, {
                              choices: [
                                ...question.choices,
                                { id: crypto.randomUUID(), choice_text: '' },
                              ],
                            })
                          }
                        >
                          Add Choice
                        </button>
                      )}
                      <button
                        type="button"
                        className={buttonStyle}
                        disabled={index === 0}
                        aria-label={`Move question ${index + 1} up`}
                        onClick={() =>
                          edit({
                            ...draft,
                            questions: move(draft.questions, index, -1),
                          })
                        }
                      >
                        Move Question Up
                      </button>
                      <button
                        type="button"
                        className={buttonStyle}
                        disabled={index === draft.questions.length - 1}
                        aria-label={`Move question ${index + 1} down`}
                        onClick={() =>
                          edit({
                            ...draft,
                            questions: move(draft.questions, index, 1),
                          })
                        }
                      >
                        Move Question Down
                      </button>
                      <button
                        type="button"
                        className={`${buttonStyle} text-red-800`}
                        onClick={() => {
                          if (
                            window.confirm(
                              'Delete this question and all its choices?',
                            )
                          )
                            edit({
                              ...draft,
                              questions: draft.questions.filter(
                                (q) => q.id !== question.id,
                              ),
                            });
                        }}
                      >
                        Delete Question
                      </button>
                    </div>
                  </section>
                ))}
                {fieldError('questions')}
                <button
                  type="button"
                  className={buttonStyle}
                  onClick={() =>
                    edit({
                      ...draft,
                      questions: [...draft.questions, newQuestion()],
                    })
                  }
                >
                  Add Question
                </button>
                <div>
                  <button
                    type="submit"
                    className="min-h-11 rounded-lg bg-slate-900 px-6 py-3 font-semibold text-white disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save Draft'}
                  </button>
                  <button
                    type="submit"
                    value="activate"
                    className="ml-3 min-h-11 rounded-lg border border-slate-500 px-6 py-3 font-semibold"
                  >
                    Activate
                  </button>
                </div>
              </fieldset>
              {error && (
                <p role="alert" className="text-red-800">
                  {error}
                </p>
              )}
              {notice && (
                <p role="status" className="text-green-900">
                  {notice}
                </p>
              )}
            </form>
          </>
        )}
      </div>
    </PageLayout>
  );
}

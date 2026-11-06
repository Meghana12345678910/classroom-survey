import PageLayout from '../components/PageLayout';
import { useState, type SubmitEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/useAuth';

export default function LoginPage() {
  const { session, loading, error: sessionError, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading)
    return (
      <PageLayout className="bg-slate-50 p-8 text-slate-900">
        <p role="status">Restoring session…</p>
      </PageLayout>
    );
  if (session) return <Navigate to="/dashboard" replace />;

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || sessionError) return;
    setPending(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Unable to sign in. Please try again.',
      );
    } finally {
      setPassword('');
      setPending(false);
    }
  }

  return (
    <PageLayout className="flex min-h-svh items-center justify-center bg-slate-50 px-6 py-12 text-slate-900">
      <section
        aria-labelledby="login-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
      >
        <Link to="/" className="text-sm text-slate-600 underline">
          Classroom Survey
        </Link>
        <h1 id="login-title" className="mt-4 text-3xl font-semibold">
          Instructor Login
        </h1>
        <form onSubmit={submit} className="mt-8 space-y-5" aria-busy={pending}>
          <div>
            <label htmlFor="email" className="block font-medium">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={pending}
              className="mt-2 min-h-11 w-full rounded-lg border border-slate-500 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="password" className="block font-medium">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={pending}
              className="mt-2 min-h-11 w-full rounded-lg border border-slate-500 px-3 py-2"
            />
          </div>
          {(error || sessionError) && (
            <p role="alert" className="text-sm text-red-800">
              {error || sessionError}
            </p>
          )}
          {sessionError && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-11 underline"
            >
              Reload
            </button>
          )}
          <button
            type="submit"
            disabled={pending || Boolean(sessionError)}
            className="min-h-11 w-full rounded-lg bg-slate-900 px-6 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? 'Logging in…' : 'Log In'}
          </button>
        </form>
      </section>
    </PageLayout>
  );
}

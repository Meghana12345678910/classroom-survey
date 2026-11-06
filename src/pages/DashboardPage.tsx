import { useState } from 'react';
import { useAuth } from '../auth/useAuth';

/** Phase 3 identity/logout shell only. Survey management belongs to Phase 4. */
export default function DashboardPage() {
  const { session, signOut } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function logout() {
    if (pending) return;
    setPending(true);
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
      setPending(false);
    }
  }
  return (
    <main className="min-h-svh bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-slate-600">Classroom Survey</p>
        <h1 className="mt-2 text-3xl font-semibold">Dashboard</h1>
        <p className="mt-6 break-words">
          Signed in as {session?.user.email ?? session?.user.id}
        </p>
        <button
          onClick={() => void logout()}
          disabled={pending}
          className="mt-6 min-h-11 rounded-lg bg-slate-900 px-6 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? 'Logging out…' : 'Logout'}
        </button>
        {error && (
          <p role="alert" className="mt-4 text-red-800">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}

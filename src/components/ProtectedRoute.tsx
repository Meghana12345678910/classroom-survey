import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../auth/useAuth';

export default function ProtectedRoute() {
  const { session, loading, error } = useAuth();
  if (loading)
    return (
      <main className="p-8" role="status">
        Restoring session…
      </main>
    );
  if (error)
    return (
      <main className="p-8">
        <p role="alert">{error}</p>
        <button
          className="mt-4 min-h-11 rounded-lg bg-slate-900 px-6 py-3 text-white"
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
      </main>
    );
  return session ? <Outlet /> : <Navigate to="/login" replace />;
}

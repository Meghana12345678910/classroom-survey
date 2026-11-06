import PageLayout from './PageLayout';
import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../auth/useAuth';

export default function ProtectedRoute() {
  const { session, loading, error } = useAuth();
  if (loading)
    return (
      <PageLayout className="bg-slate-50 p-8 text-slate-900">
        <p role="status">Restoring session…</p>
      </PageLayout>
    );
  if (error)
    return (
      <PageLayout className="p-8">
        <p role="alert">{error}</p>
        <button
          className="mt-4 min-h-11 rounded-lg bg-slate-900 px-6 py-3 text-white"
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
      </PageLayout>
    );
  return session ? <Outlet /> : <Navigate to="/login" replace />;
}

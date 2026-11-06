import { Link, Outlet, Route, Routes, useParams } from 'react-router';
import AuthProvider from './auth/AuthProvider';
import ProtectedRoute from './components/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import { lazy, Suspense } from 'react';

const PresentSurveyPage = lazy(() => import('./pages/PresentSurveyPage'));
const SurveyEditorPage = lazy(() => import('./pages/SurveyEditorPage'));
const StudentSurveyPage = lazy(() => import('./pages/StudentSurveyPage'));
const ResultsPage = lazy(() => import('./pages/ResultsPage'));

function ResultsRoute() {
  const { id } = useParams();
  return (
    <Suspense fallback={<p role="status">Loading results…</p>}>
      <ResultsPage key={id} surveyId={id!} />
    </Suspense>
  );
}

function StudentRoute() {
  const { slug } = useParams();
  return (
    <Suspense fallback={<p role="status">Loading survey…</p>}>
      <StudentSurveyPage key={slug} slug={slug!} />
    </Suspense>
  );
}

function PresentRoute() {
  const { id } = useParams();
  return (
    <Suspense fallback={<p role="status">Loading presentation…</p>}>
      <PresentSurveyPage key={id} surveyId={id!} />
    </Suspense>
  );
}

function EditorRoute() {
  const { id } = useParams();
  return (
    <Suspense fallback={<p role="status">Loading editor…</p>}>
      <SurveyEditorPage key={id ?? 'new'} surveyId={id} />
    </Suspense>
  );
}

function InstructorRoutes() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}

function UnavailablePage() {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-semibold">Page not available</h1>
      <Link to="/" className="mt-4 inline-block underline">
        Back to home
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/s/:slug" element={<StudentRoute />} />
      <Route element={<InstructorRoutes />}>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/surveys/new" element={<EditorRoute />} />
          <Route path="/surveys/:id/edit" element={<EditorRoute />} />
          <Route path="/surveys/:id/present" element={<PresentRoute />} />
          <Route path="/surveys/:id/results" element={<ResultsRoute />} />
          <Route path="/surveys/*" element={<UnavailablePage />} />
        </Route>
      </Route>
      <Route path="*" element={<UnavailablePage />} />
    </Routes>
  );
}

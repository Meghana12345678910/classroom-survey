import { Link, Outlet, Route, Routes } from 'react-router';
import AuthProvider from './auth/AuthProvider';
import ProtectedRoute from './components/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';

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
      <Route element={<InstructorRoutes />}>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/surveys/*" element={<UnavailablePage />} />
        </Route>
      </Route>
      <Route path="*" element={<UnavailablePage />} />
    </Routes>
  );
}

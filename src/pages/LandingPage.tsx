import PageLayout from '../components/PageLayout';
import { Link } from 'react-router';

export default function LandingPage() {
  return (
    <PageLayout className="flex min-h-svh items-center justify-center bg-slate-50 px-6 py-12 text-slate-900">
      <section
        aria-labelledby="page-title"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm sm:px-12"
      >
        <h1
          id="page-title"
          className="text-3xl font-semibold tracking-tight sm:text-4xl"
        >
          Classroom Survey
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Quick in-class understanding checks
        </p>
        <Link
          to="/login"
          className="mt-8 inline-block min-h-11 w-full rounded-lg bg-slate-900 px-6 py-3 font-semibold text-white sm:w-auto"
        >
          Instructor Login
        </Link>
      </section>
    </PageLayout>
  );
}

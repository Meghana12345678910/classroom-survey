export default function LandingPage() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-slate-50 px-6 py-12 text-slate-900">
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
        <button
          type="button"
          disabled
          aria-describedby="login-availability"
          className="mt-8 min-h-11 w-full rounded-lg bg-slate-200 px-6 py-3 font-semibold text-slate-600 disabled:cursor-not-allowed sm:w-auto"
        >
          Instructor Login
        </button>
        <p
          id="login-availability"
          className="mt-3 text-sm leading-relaxed text-slate-600"
        >
          Instructor login is not available yet.
        </p>
      </section>
    </main>
  );
}

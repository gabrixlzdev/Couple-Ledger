/**
 * Root UI component (Renderer layer).
 * Holds presentation layout only — business rules live in src/domain and src/application.
 */
export function App() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      {/* Centered summary card verifying React + Tailwind CSS rendering */}
      <section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
        <span className="inline-block rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
          Phase 0 • Renderer Ready
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">Couple Ledger</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Local-first household finance planner built with Clean Architecture, integer-cent math,
          React, Tailwind CSS, Electron, and SQLite.
        </p>
      </section>
    </main>
  );
}

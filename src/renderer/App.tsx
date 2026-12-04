/**
 * Root UI component (Renderer layer).
 * Holds presentation layout only — business rules live in src/domain and src/application.
 */
import { useEffect, useState } from 'react';

export function App() {
  // Stores the status of the Preload -> Main IPC bridge check.
  const [bridgeStatus, setBridgeStatus] = useState<string>('Checking IPC bridge...');

  useEffect(() => {
    // When running in a regular browser (dev:renderer), window.api is undefined.
    if (!window.api) {
      setBridgeStatus('Browser Mode (Vite Dev Server)');
      return;
    }

    // Inside Electron, verify the Renderer -> Preload -> Main round-trip.
    void window.api
      .ping()
      .then((reply) => {
        setBridgeStatus(`Electron IPC Ready (${reply})`);
      })
      .catch(() => {
        setBridgeStatus('Electron IPC Error');
      });
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      {/* Centered summary card verifying React + Tailwind CSS + Electron IPC */}
      <section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
        <span className="inline-block rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
          Phase 0 • {bridgeStatus}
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

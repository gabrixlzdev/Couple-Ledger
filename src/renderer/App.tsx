/**
 * Root React component (Renderer layer).
 * Manages UI navigation, EN/PT-BR & ISO/BR preferences, and loads monthly data via window.api.
 */
import { useEffect, useState } from 'react';
import type { BootstrapDataDto, MonthlySummaryDto } from '../preload/api.d.ts';
import { type DateFormat, formatCents, formatIsoDate, type Language } from './formatters';
import { TRANSLATIONS } from './i18n/translations';

type TabId = 'dashboard' | 'transactions' | 'budgets' | 'debts' | 'goals';

export function App() {
  // UI state: active sidebar tab, user display preferences, and selected YYYY-MM month.
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [language, setLanguage] = useState<Language>('en');
  const [dateFormat, setDateFormat] = useState<DateFormat>('ISO');
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-12');

  // Data state loaded asynchronously from Electron Main -> SQLite via window.api.
  const [bootstrap, setBootstrap] = useState<BootstrapDataDto | null>(null);
  const [summary, setSummary] = useState<MonthlySummaryDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Pick the active language dictionary ('en' or 'pt-BR').
  const t = TRANSLATIONS[language];

  // Fetch initial owners, categories, debts, and goals once when the app mounts.
  useEffect(() => {
    if (!window.api) {
      setLoading(false);
      return;
    }

    void window.api.getBootstrapData().then((res) => {
      if (res.ok) {
        setBootstrap(res.data);
      } else {
        setError(res.error);
      }
    });
  }, []);

  // Re-fetch the monthly summary every time the user switches selectedMonth.
  useEffect(() => {
    if (!window.api) {
      return;
    }

    setLoading(true);
    setError(null);

    void window.api.getMonthlySummary(selectedMonth).then((res) => {
      if (res.ok) {
        setSummary(res.data);
      } else {
        setError(res.error);
      }
      setLoading(false);
    });
  }, [selectedMonth]);

  const navItems: { id: TabId; label: string }[] = [
    { id: 'dashboard', label: t.nav.dashboard },
    { id: 'transactions', label: t.nav.transactions },
    { id: 'budgets', label: t.nav.budgets },
    { id: 'debts', label: t.nav.debts },
    { id: 'goals', label: t.nav.goals },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      {/* Left Navigation Sidebar */}
      <aside className="flex w-60 flex-col border-r border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-6 px-2">
          <h1 className="text-lg font-bold tracking-tight text-white">{t.appTitle}</h1>
          <p className="text-xs text-slate-400">{t.appSubtitle}</p>
        </div>

        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Quick live status footer showing loaded household owners & date preview */}
        <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
          <p>
            {t.status.ownersLoaded}:{' '}
            <span className="font-semibold text-slate-200">{bootstrap?.owners.length ?? 0}</span>
          </p>
          <p className="mt-1">
            {t.status.sampleDate}:{' '}
            <span className="font-mono text-emerald-400">
              {formatIsoDate(`${selectedMonth}-15`, dateFormat)}
            </span>
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col">
        {/* Top Preference Bar: Month selector + Date Format + Language switchers */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-slate-900/40 px-6 py-3">
          <div className="flex items-center gap-2">
            <label htmlFor="month-picker" className="text-xs font-medium text-slate-400">
              {t.topbar.monthLabel}
            </label>
            <input
              id="month-picker"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            {/* ISO vs. BR Date Format Switcher */}
            <div className="flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDateFormat('ISO')}
                className={`rounded px-2 py-1 ${
                  dateFormat === 'ISO' ? 'bg-slate-700 text-white' : 'text-slate-400'
                }`}
              >
                YYYY-MM-DD
              </button>
              <button
                type="button"
                onClick={() => setDateFormat('BR')}
                className={`rounded px-2 py-1 ${
                  dateFormat === 'BR' ? 'bg-slate-700 text-white' : 'text-slate-400'
                }`}
              >
                DD/MM/YYYY
              </button>
            </div>

            {/* EN vs. PT-BR Language Switcher */}
            <div className="flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded px-2 py-1 ${
                  language === 'en' ? 'bg-emerald-600 text-white' : 'text-slate-400'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('pt-BR')}
                className={`rounded px-2 py-1 ${
                  language === 'pt-BR' ? 'bg-emerald-600 text-white' : 'text-slate-400'
                }`}
              >
                PT-BR
              </button>
            </div>
          </div>
        </header>

        {/* Active View Panel */}
        <main className="flex-1 p-6">
          {!window.api && (
            <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-300">
              {t.status.browserPreview}
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
              {error}
            </div>
          )}

          {activeTab === 'dashboard' ? (
            <section>
              <h2 className="mb-4 text-xl font-semibold text-white">{t.nav.dashboard}</h2>
              {loading ? (
                <p className="text-sm text-slate-400">{t.status.loading}</p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {/* KPI Card 1: Total Income */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                    <p className="text-xs font-medium text-slate-400">{t.kpi.income}</p>
                    <p className="mt-2 text-2xl font-bold text-emerald-400">
                      {formatCents(summary?.totalIncomeCents ?? 0, language)}
                    </p>
                  </div>

                  {/* KPI Card 2: Total Expenses */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                    <p className="text-xs font-medium text-slate-400">{t.kpi.expenses}</p>
                    <p className="mt-2 text-2xl font-bold text-rose-400">
                      {formatCents(summary?.totalExpenseCents ?? 0, language)}
                    </p>
                  </div>

                  {/* KPI Card 3: Net Balance */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                    <p className="text-xs font-medium text-slate-400">{t.kpi.netBalance}</p>
                    <p className="mt-2 text-2xl font-bold text-sky-400">
                      {formatCents(summary?.netBalanceCents ?? 0, language)}
                    </p>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
              <h2 className="text-xl font-semibold text-white">{t.nav[activeTab]}</h2>
              <p className="mt-2 text-sm text-slate-400">{t.status.comingNext}</p>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

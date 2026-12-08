/**
 * Root React component (Renderer layer).
 * Manages UI navigation, EN/PT-BR & ISO/BR preferences, and loads monthly data via window.api.
 */
import { useCallback, useEffect, useState } from 'react';
import type {
  BootstrapDataDto,
  CashflowMonthDto,
  MonthlySummaryDto,
  TransactionDto,
} from '../preload/api.d.ts';
import { BudgetsView } from './components/BudgetsView';
import { DashboardView } from './components/DashboardView';
import { DebtsView } from './components/DebtsView';
import { GoalsView } from './components/GoalsView';
import { SettingsView } from './components/SettingsView';
import { TransactionsView } from './components/TransactionsView';
import { type DateFormat, formatIsoDate, type Language, shiftYearMonth } from './formatters';
import { TRANSLATIONS } from './i18n/translations';

type TabId = 'dashboard' | 'transactions' | 'budgets' | 'debts' | 'goals' | 'settings';

export function App() {
  // UI state: active sidebar tab, user display preferences, and selected YYYY-MM month.
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [language, setLanguage] = useState<Language>('en');
  const [dateFormat, setDateFormat] = useState<DateFormat>('ISO');
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-12');

  // Data state loaded asynchronously from Electron Main -> SQLite via window.api.
  const [bootstrap, setBootstrap] = useState<BootstrapDataDto | null>(null);
  const [summary, setSummary] = useState<MonthlySummaryDto | null>(null);
  const [transactions, setTransactions] = useState<TransactionDto[]>([]);
  const [cashflowTrend, setCashflowTrend] = useState<CashflowMonthDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Pick the active language dictionary ('en' or 'pt-BR').
  const t = TRANSLATIONS[language];

  // Reusable loader for bootstrap reference data (owners, categories, debts, goals).
  const refreshBootstrapData = useCallback(() => {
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

  // Fetch initial owners, categories, debts, and goals once when the app mounts.
  useEffect(() => {
    refreshBootstrapData();
  }, [refreshBootstrapData]);

  // Reusable loader for the active month's summary and transactions.
  const refreshMonthData = useCallback(() => {
    if (!window.api) {
      return;
    }

    setLoading(true);
    setError(null);

    void Promise.all([
      window.api.getMonthlySummary(selectedMonth),
      window.api.listTransactionsByMonth(selectedMonth),
      window.api.getCashflowTrend(selectedMonth, 6),
    ]).then(([summaryRes, txRes, trendRes]) => {
      if (summaryRes.ok) {
        setSummary(summaryRes.data);
      } else {
        setError(summaryRes.error);
      }

      if (txRes.ok) {
        setTransactions(txRes.data);
      } else {
        setError(txRes.error);
      }

      if (trendRes.ok) {
        setCashflowTrend(trendRes.data);
      }

      setLoading(false);
    });
  }, [selectedMonth]);

  // Re-fetch monthly summary and transactions every time selectedMonth changes.
  useEffect(() => {
    refreshMonthData();
  }, [refreshMonthData]);

  const refreshAllData = useCallback(() => {
    refreshBootstrapData();
    refreshMonthData();
  }, [refreshBootstrapData, refreshMonthData]);

  const navItems: { id: TabId; label: string }[] = [
    { id: 'dashboard', label: t.nav.dashboard },
    { id: 'transactions', label: t.nav.transactions },
    { id: 'budgets', label: t.nav.budgets },
    { id: 'debts', label: t.nav.debts },
    { id: 'goals', label: t.nav.goals },
    { id: 'settings', label: t.nav.settings },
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
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setSelectedMonth((prev) => shiftYearMonth(prev, -1))}
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200 transition hover:bg-slate-800"
            >
              ◀
            </button>
            <input
              id="month-picker"
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedMonth(e.target.value);
                }
              }}
              className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm text-white [color-scheme:dark] focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setSelectedMonth((prev) => shiftYearMonth(prev, 1))}
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200 transition hover:bg-slate-800"
            >
              ▶
            </button>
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
            <DashboardView
              summary={summary}
              transactions={transactions}
              cashflowTrend={cashflowTrend}
              owners={bootstrap?.owners ?? []}
              categories={bootstrap?.categories ?? []}
              language={language}
              t={t}
              loading={loading}
            />
          ) : activeTab === 'transactions' ? (
            <TransactionsView
              selectedMonth={selectedMonth}
              transactions={transactions}
              owners={bootstrap?.owners ?? []}
              categories={bootstrap?.categories ?? []}
              language={language}
              dateFormat={dateFormat}
              t={t}
              onDataChanged={refreshMonthData}
            />
          ) : activeTab === 'budgets' ? (
            <BudgetsView
              selectedMonth={selectedMonth}
              summary={summary}
              categories={bootstrap?.categories ?? []}
              language={language}
              t={t}
              onDataChanged={refreshMonthData}
            />
          ) : activeTab === 'debts' ? (
            <DebtsView
              debts={bootstrap?.debts ?? []}
              owners={bootstrap?.owners ?? []}
              language={language}
              t={t}
              onDataChanged={refreshAllData}
            />
          ) : activeTab === 'goals' ? (
            <GoalsView
              goals={bootstrap?.goals ?? []}
              owners={bootstrap?.owners ?? []}
              language={language}
              t={t}
              onDataChanged={refreshAllData}
            />
          ) : (
            <SettingsView
              owners={bootstrap?.owners ?? []}
              categories={bootstrap?.categories ?? []}
              language={language}
              t={t}
              onFullRefresh={refreshAllData}
            />
          )}
        </main>
      </div>
    </div>
  );
}

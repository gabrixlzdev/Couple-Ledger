/**
 * Monthly Planning & Category Budgets screen (Renderer layer).
 * Allows editing planned spending limits per expense category via window.api.upsertMonthlyBudget
 * and displays live actual-vs-planned progress bars.
 */
import { useEffect, useState } from 'react';
import type { CategoryDto, MonthlySummaryDto } from '../../preload/api.d.ts';
import { formatCents, type Language, parseCurrencyToCents } from '../formatters';
import { getCategoryDisplayName, type Translations } from '../i18n/translations';

interface BudgetsViewProps {
  readonly selectedMonth: string;
  readonly summary: MonthlySummaryDto | null;
  readonly categories: readonly CategoryDto[];
  readonly language: Language;
  readonly t: Translations;
  readonly onDataChanged: () => void;
}

/** Formats integer cents into a plain decimal string for controlled text inputs (e.g., 150000 -> "1500.00"). */
function centsToInputValue(cents: number): string {
  const whole = Math.floor(cents / 100);
  const frac = String(cents % 100).padStart(2, '0');
  return `${whole}.${frac}`;
}

/** Parses non-negative budget text (allowing "0" / "0.00" / "0,00" to clear a limit). */
function parseBudgetCents(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (normalized === '0' || normalized === '0.0' || normalized === '0.00') {
    return 0;
  }
  return parseCurrencyToCents(raw);
}

export function BudgetsView({
  selectedMonth,
  summary,
  categories,
  language,
  t,
  onDataChanged,
}: BudgetsViewProps) {
  // Only expense categories have spending limits in the monthly plan.
  const expenseCategories = categories.filter((c) => c.type === 'expense');

  // Map summary.categoryBudgets by categoryId for fast O(1) lookups per row.
  const budgetByCategory = new Map(
    (summary?.categoryBudgets ?? []).map((item) => [item.categoryId, item]),
  );

  // Per-category draft input text, saving state, and inline feedback.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [copying, setCopying] = useState<boolean>(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  // Reset draft inputs whenever the user switches months or fresh summary data arrives.
  useEffect(() => {
    const nextDrafts: Record<string, string> = {};
    for (const category of categories) {
      if (category.type !== 'expense') {
        continue;
      }
      const existing = summary?.categoryBudgets.find((b) => b.categoryId === category.id);
      nextDrafts[category.id] = existing ? centsToInputValue(existing.plannedCents) : '0.00';
    }
    setDrafts(nextDrafts);
    setRowError(null);
  }, [selectedMonth, summary, categories]);

  // Aggregate totals across all expense categories for the top summary cards.
  let totalPlannedCents = 0;
  let totalActualCents = 0;
  for (const category of expenseCategories) {
    const entry = budgetByCategory.get(category.id);
    totalPlannedCents += entry?.plannedCents ?? 0;
    totalActualCents += entry?.actualCents ?? 0;
  }
  const totalRemainingCents = totalPlannedCents - totalActualCents;

  // Persists a single category's planned monthly limit through typed IPC.
  async function handleSave(categoryId: string): Promise<void> {
    setRowError(null);
    setSavedId(null);

    const raw = drafts[categoryId] ?? '';
    const plannedCents = parseBudgetCents(raw);
    if (plannedCents === null) {
      setRowError(t.budgets.invalidAmount);
      return;
    }

    if (!window.api) {
      return;
    }

    setSavingId(categoryId);
    const res = await window.api.upsertMonthlyBudget({
      month: selectedMonth,
      categoryId,
      plannedCents,
    });
    setSavingId(null);

    if (!res.ok) {
      setRowError(res.error);
      return;
    }

    setSavedId(categoryId);
    onDataChanged();
  }

  // Copies all planned category limits from the previous calendar month into selectedMonth.
  async function handleCopyFromPreviousMonth(): Promise<void> {
    setRowError(null);
    setCopyNotice(null);
    if (!window.api) return;

    setCopying(true);
    const res = await window.api.copyBudgetsFromPreviousMonth(selectedMonth);
    setCopying(false);

    if (!res.ok) {
      setRowError(res.error);
      return;
    }

    if (res.data === 0) {
      setCopyNotice(t.budgets.noPrevBudgets);
    } else {
      setCopyNotice(`${t.budgets.copiedNotice}: ${res.data}`);
      onDataChanged();
    }
  }

  return (
    <div className="space-y-6">
      {/* Monthly Plan Summary KPIs */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {t.budgets.totalPlanned}
          </p>
          <p className="mt-2 text-2xl font-bold text-white">
            {formatCents(totalPlannedCents, language)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {t.budgets.totalActual}
          </p>
          <p className="mt-2 text-2xl font-bold text-rose-400">
            {formatCents(totalActualCents, language)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {t.budgets.totalRemaining}
          </p>
          <p
            className={`mt-2 text-2xl font-bold ${
              totalRemainingCents >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatCents(totalRemainingCents, language)}
          </p>
        </div>
      </section>

      {/* Editable Category Budgets Panel */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">{t.budgets.title}</h2>
            <p className="mt-1 text-xs text-slate-400">{t.budgets.subtitle}</p>
          </div>

          <button
            type="button"
            disabled={copying}
            onClick={() => void handleCopyFromPreviousMonth()}
            className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            {t.budgets.copyPrevButton}
          </button>
        </div>

        {copyNotice && (
          <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            {copyNotice}
          </div>
        )}

        {rowError && (
          <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {rowError}
          </div>
        )}

        <div className="space-y-4">
          {expenseCategories.map((category) => {
            const entry = budgetByCategory.get(category.id);
            const plannedCents = entry?.plannedCents ?? 0;
            const actualCents = entry?.actualCents ?? 0;
            const remainingCents = plannedCents - actualCents;
            const isOver = plannedCents > 0 && actualCents > plannedCents;
            const pct =
              plannedCents > 0 ? Math.min(100, Math.round((actualCents / plannedCents) * 100)) : 0;

            return (
              <div
                key={category.id}
                className="rounded-lg border border-slate-800 bg-slate-950/50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  {/* Category Name + Bucket Badge */}
                  <div className="flex items-center gap-3">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    <div>
                      <p className="text-sm font-medium text-white">
                        {getCategoryDisplayName(category, language)}
                      </p>
                      <span className="text-xs text-slate-400">
                        {t.budgets.buckets[category.bucket]}
                      </span>
                    </div>
                  </div>

                  {/* Actual Spent + Inline Planned Limit Editor */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wider text-slate-400">
                        {t.budgets.actualSpent}
                      </p>
                      <p className="font-mono text-sm font-semibold text-slate-200">
                        {formatCents(actualCents, language)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <label htmlFor={`budget-${category.id}`} className="sr-only">
                        {t.budgets.plannedLimit}
                      </label>
                      <input
                        id={`budget-${category.id}`}
                        type="text"
                        inputMode="decimal"
                        value={drafts[category.id] ?? ''}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [category.id]: e.target.value }))
                        }
                        className="w-28 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={savingId === category.id}
                        onClick={() => void handleSave(category.id)}
                        className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {savingId === category.id ? t.budgets.saving : t.budgets.saveButton}
                      </button>
                      {savedId === category.id && (
                        <span className="text-xs font-medium text-emerald-400">
                          {t.budgets.saved}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Progress Bar & Remaining / Over-Budget Status */}
                <div className="mt-3">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOver ? 'bg-rose-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
                    <span>{plannedCents > 0 ? `${pct}%` : t.budgets.notSet}</span>
                    <span className={isOver ? 'font-medium text-rose-400' : 'text-emerald-400'}>
                      {plannedCents === 0
                        ? t.budgets.notSet
                        : isOver
                          ? `${t.dashboard.overBudget}: ${formatCents(Math.abs(remainingCents), language)}`
                          : `${t.dashboard.remaining}: ${formatCents(remainingCents, language)}`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

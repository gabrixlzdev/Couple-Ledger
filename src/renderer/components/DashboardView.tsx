/**
 * Monthly Dashboard presentation component (Renderer layer).
 * Renders KPI summary cards, a Recharts Donut chart (expenses by category),
 * a Recharts Pie chart (expenses by owner), and Planned vs. Actual budget progress bars.
 */
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type {
  CategoryDto,
  MonthlySummaryDto,
  OwnerDto,
  TransactionDto,
} from '../../preload/api.d.ts';
import { formatCents, type Language } from '../formatters';
import {
  getCategoryDisplayName,
  getOwnerDisplayName,
  type Translations,
} from '../i18n/translations';

interface DashboardViewProps {
  readonly summary: MonthlySummaryDto | null;
  readonly transactions: readonly TransactionDto[];
  readonly owners: readonly OwnerDto[];
  readonly categories: readonly CategoryDto[];
  readonly language: Language;
  readonly t: Translations;
  readonly loading: boolean;
}

// Distinct accessible palette for owner slices in the Pie chart.
const OWNER_COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6'];

export function DashboardView({
  summary,
  transactions,
  owners,
  categories,
  language,
  t,
  loading,
}: DashboardViewProps) {
  if (loading) {
    return <p className="text-sm text-slate-400">{t.status.loading}</p>;
  }

  // Lookup maps for O(1) category and owner label resolution.
  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));
  const ownerMap = new Map(owners.map((owner) => [owner.id, owner]));

  // Group expense transactions by category for the Donut chart (display-only aggregation).
  const categoryTotals = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type === 'expense') {
      categoryTotals.set(tx.categoryId, (categoryTotals.get(tx.categoryId) ?? 0) + tx.amountCents);
    }
  }

  const categoryChartData = [...categoryTotals.entries()].map(([categoryId, value]) => {
    const cat = categoryMap.get(categoryId);
    return {
      name: cat ? getCategoryDisplayName(cat, language) : categoryId,
      value,
      color: cat?.color ?? '#64748b',
    };
  });

  // Map summary.expensesByOwner to labeled slices for the Owner Pie chart.
  const ownerChartData = (summary?.expensesByOwner ?? []).map((entry, idx) => {
    const owner = ownerMap.get(entry.ownerId);
    return {
      name: owner ? getOwnerDisplayName(owner, language) : entry.ownerId,
      value: entry.totalCents,
      color: OWNER_COLORS[idx % OWNER_COLORS.length] ?? '#10b981',
    };
  });

  const budgets = summary?.categoryBudgets ?? [];

  return (
    <section className="space-y-6">
      <h2 className="text-xl font-semibold text-white">{t.nav.dashboard}</h2>

      {/* Row 1: Top 3 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">{t.kpi.income}</p>
          <p className="mt-2 text-2xl font-bold text-emerald-400">
            {formatCents(summary?.totalIncomeCents ?? 0, language)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">{t.kpi.expenses}</p>
          <p className="mt-2 text-2xl font-bold text-rose-400">
            {formatCents(summary?.totalExpenseCents ?? 0, language)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">{t.kpi.netBalance}</p>
          <p className="mt-2 text-2xl font-bold text-sky-400">
            {formatCents(summary?.netBalanceCents ?? 0, language)}
          </p>
        </div>
      </div>

      {/* Row 2: Recharts Donut (Category) & Pie (Owner) Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Donut Chart: Expenses by Category */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="mb-4 text-sm font-semibold text-slate-200">
            {t.dashboard.expensesByCategory}
          </h3>
          {categoryChartData.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">{t.dashboard.noExpenses}</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {categoryChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => formatCents(Number(value), language)}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '0.5rem',
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Pie Chart: Expenses by Owner */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="mb-4 text-sm font-semibold text-slate-200">
            {t.dashboard.expensesByOwner}
          </h3>
          {ownerChartData.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">{t.dashboard.noExpenses}</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={ownerChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={88}
                  >
                    {ownerChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => formatCents(Number(value), language)}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '0.5rem',
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Planned vs. Actual Category Budget Progress Bars */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h3 className="mb-4 text-sm font-semibold text-slate-200">{t.dashboard.plannedVsActual}</h3>
        {budgets.length === 0 ? (
          <p className="text-sm text-slate-500">{t.dashboard.noBudgets}</p>
        ) : (
          <div className="space-y-4">
            {budgets.map((budget) => {
              const cat = categoryMap.get(budget.categoryId);
              const catName = cat ? getCategoryDisplayName(cat, language) : budget.categoryId;
              const pct =
                budget.plannedCents > 0
                  ? Math.min(100, Math.round((budget.actualCents / budget.plannedCents) * 100))
                  : budget.actualCents > 0
                    ? 100
                    : 0;

              return (
                <div key={budget.categoryId} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">{catName}</span>
                    <span className="text-slate-400">
                      {t.dashboard.actual}:{' '}
                      <strong className={budget.isOverBudget ? 'text-rose-400' : 'text-slate-100'}>
                        {formatCents(budget.actualCents, language)}
                      </strong>{' '}
                      / {t.dashboard.planned}: {formatCents(budget.plannedCents, language)} (
                      {budget.isOverBudget ? t.dashboard.overBudget : t.dashboard.remaining}:{' '}
                      {formatCents(Math.abs(budget.remainingCents), language)})
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        budget.isOverBudget ? 'bg-rose-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

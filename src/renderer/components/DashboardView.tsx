/**
 * Monthly Dashboard presentation component (Renderer layer).
 * Renders KPI summary cards, a Recharts Donut chart (expenses by category),
 * a Recharts Pie chart (expenses by owner), and Planned vs. Actual budget progress bars.
 */
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CashflowMonthDto,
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
  readonly cashflowTrend: readonly CashflowMonthDto[];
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
  cashflowTrend,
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
  const settlement = summary?.coupleSettlement;

  // Compute 50/30/20 bucket totals (Needs / Wants / Savings) from this month's expenses.
  const bucketTotals = { needs: 0, wants: 0, savings: 0 };
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const cat = categoryMap.get(tx.categoryId);
    if (cat) {
      bucketTotals[cat.bucket] += tx.amountCents;
    }
  }
  const totalBucketExpenseCents = bucketTotals.needs + bucketTotals.wants + bucketTotals.savings;
  const bucketRows: {
    key: 'needs' | 'wants' | 'savings';
    targetPct: number;
    cents: number;
    color: string;
  }[] = [
    { key: 'needs', targetPct: 50, cents: bucketTotals.needs, color: 'bg-sky-500' },
    { key: 'wants', targetPct: 30, cents: bucketTotals.wants, color: 'bg-amber-500' },
    { key: 'savings', targetPct: 20, cents: bucketTotals.savings, color: 'bg-emerald-500' },
  ];

  const partnerAOwner = settlement ? ownerMap.get(settlement.partnerAId) : undefined;
  const partnerBOwner = settlement ? ownerMap.get(settlement.partnerBId) : undefined;
  const partnerAName = partnerAOwner ? getOwnerDisplayName(partnerAOwner, language) : 'Partner A';
  const partnerBName = partnerBOwner ? getOwnerDisplayName(partnerBOwner, language) : 'Partner B';
  const splitAPct = settlement ? Math.round(settlement.sharedSplitBps / 100) : 50;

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

      {/* Row 2.5: Couple Monthly Split & 50/30/20 Rule Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Couple Settlement Card */}
        {settlement && (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-200">
                {t.dashboard.settlementTitle}
              </h3>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-xs text-slate-300">
                {splitAPct}/{100 - splitAPct}
              </span>
            </div>

            <div className="mb-4 rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-2.5 text-xs">
              <span className="text-slate-400">{t.dashboard.sharedPool}: </span>
              <span className="font-mono font-semibold text-white">
                {formatCents(settlement.sharedTotalCents, language)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  name: partnerAName,
                  shared: settlement.partnerASharedResponsibilityCents,
                  direct: settlement.partnerADirectExpenseCents,
                  total: settlement.partnerATotalShareCents,
                },
                {
                  name: partnerBName,
                  shared: settlement.partnerBSharedResponsibilityCents,
                  direct: settlement.partnerBDirectExpenseCents,
                  total: settlement.partnerBTotalShareCents,
                },
              ].map((partner) => (
                <div
                  key={partner.name}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs"
                >
                  <p className="font-semibold text-white">{partner.name}</p>
                  <dl className="mt-2 space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <dt>{t.dashboard.sharedResponsibility}</dt>
                      <dd className="font-mono text-slate-200">
                        {formatCents(partner.shared, language)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <dt>{t.dashboard.directExpenses}</dt>
                      <dd className="font-mono text-slate-200">
                        {formatCents(partner.direct, language)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-800 pt-1.5 font-semibold">
                      <dt className="text-slate-300">{t.dashboard.totalResponsibility}</dt>
                      <dd className="font-mono text-emerald-400">
                        {formatCents(partner.total, language)}
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 50 / 30 / 20 Bucket Breakdown Card */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="mb-4 text-sm font-semibold text-slate-200">
            {t.dashboard.rule503020Title}
          </h3>
          {totalBucketExpenseCents === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">{t.dashboard.noExpenses}</p>
          ) : (
            <div className="space-y-4">
              {bucketRows.map((row) => {
                const actualPct = Math.round((row.cents / totalBucketExpenseCents) * 100);
                return (
                  <div key={row.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">
                        {t.budgets.buckets[row.key]}
                      </span>
                      <span className="text-slate-400">
                        <strong className="font-mono text-slate-100">{actualPct}%</strong> (
                        {formatCents(row.cents, language)}) • {t.dashboard.targetLabel}{' '}
                        {row.targetPct}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${row.color}`}
                        style={{ width: `${Math.min(100, actualPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Row 3: 6-Month Cashflow Trend (Income vs. Expenses) */}
      {cashflowTrend.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="mb-4 text-sm font-semibold text-slate-200">
            {t.dashboard.cashflowTrendTitle}
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[...cashflowTrend]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={11}
                  tickFormatter={(v) => formatCents(Number(v), language)}
                  width={84}
                />
                <Tooltip
                  formatter={(value) => formatCents(Number(value), language)}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                  }}
                />
                <Legend />
                <Bar
                  dataKey="incomeCents"
                  name={t.kpi.income}
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="expenseCents"
                  name={t.kpi.expenses}
                  fill="#f43f5e"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Row 4: Planned vs. Actual Category Budget Progress Bars */}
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

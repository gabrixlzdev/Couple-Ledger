/**
 * Couple Goals & Wishlist screen (Renderer layer).
 * Supports adding goals, contributing savings (auto-completing at target), and deleting goals.
 */
import { type FormEvent, useState } from 'react';
import type { GoalDto, OwnerDto } from '../../preload/api.d.ts';
import { formatCents, type Language, parseCurrencyToCents } from '../formatters';
import { getGoalDisplayTitle, getOwnerDisplayName, type Translations } from '../i18n/translations';

interface GoalsViewProps {
  readonly goals: readonly GoalDto[];
  readonly owners: readonly OwnerDto[];
  readonly language: Language;
  readonly t: Translations;
  readonly onDataChanged: () => void;
}

const PRIORITY_STYLES: Record<GoalDto['priority'], string> = {
  high: 'bg-rose-500/15 text-rose-300',
  medium: 'bg-amber-500/15 text-amber-300',
  low: 'bg-slate-700/60 text-slate-300',
};

/** Parses non-negative initial saved amount (allowing empty or "0" -> 0 cents). */
function parseNonNegativeCents(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (trimmed === '' || trimmed === '0' || trimmed === '0.0' || trimmed === '0.00') {
    return 0;
  }
  return parseCurrencyToCents(raw);
}

export function GoalsView({ goals, owners, language, t, onDataChanged }: GoalsViewProps) {
  // Lookup map to resolve ownerId into human-readable partner/shared names.
  const ownerMap = new Map(owners.map((o) => [o.id, getOwnerDisplayName(o, language)]));

  // Aggregate KPI totals across all goals.
  const totalTargetCents = goals.reduce((acc, g) => acc + g.targetCents, 0);
  const totalSavedCents = goals.reduce((acc, g) => acc + g.savedCents, 0);
  const totalRemainingCents = Math.max(0, totalTargetCents - totalSavedCents);

  // Add Goal form state.
  const [title, setTitle] = useState<string>('');
  const [ownerId, setOwnerId] = useState<string>(owners[0]?.id ?? '');
  const [targetInput, setTargetInput] = useState<string>('');
  const [savedInput, setSavedInput] = useState<string>('0');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [targetMonth, setTargetMonth] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [crudError, setCrudError] = useState<string | null>(null);

  // Per-goal inline savings contribution draft inputs.
  const [contribDrafts, setContribDrafts] = useState<Record<string, string>>({});
  const [contributingId, setContributingId] = useState<string | null>(null);

  const effectiveOwnerId = ownerId || owners[0]?.id || '';

  // Creates a new couple goal or wishlist item via typed IPC.
  async function handleAddGoal(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setCrudError(null);

    if (!window.api) {
      setCrudError(t.status.browserPreview);
      return;
    }

    const targetCents = parseCurrencyToCents(targetInput);
    const savedCents = parseNonNegativeCents(savedInput);
    if (targetCents === null || savedCents === null) {
      setCrudError(t.goals.invalidValues);
      return;
    }

    setSubmitting(true);
    const res = await window.api.addGoal({
      title,
      ownerId: effectiveOwnerId,
      targetCents,
      savedCents,
      priority,
      targetMonth: targetMonth || undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setCrudError(res.error);
      return;
    }

    setTitle('');
    setTargetInput('');
    setSavedInput('0');
    setTargetMonth('');
    onDataChanged();
  }

  // Contributes positive savings toward a planned goal via Goal.addSavings in Main.
  async function handleAddSavings(goalId: string): Promise<void> {
    setCrudError(null);
    if (!window.api) return;

    const amountCents = parseCurrencyToCents(contribDrafts[goalId] ?? '');
    if (amountCents === null) {
      setCrudError(t.goals.invalidValues);
      return;
    }

    setContributingId(goalId);
    const res = await window.api.addGoalSavings({ id: goalId, amountCents });
    setContributingId(null);

    if (!res.ok) {
      setCrudError(res.error);
      return;
    }

    setContribDrafts((prev) => ({ ...prev, [goalId]: '' }));
    onDataChanged();
  }

  // Deletes a goal by id.
  async function handleDeleteGoal(goalId: string): Promise<void> {
    setCrudError(null);
    if (!window.api) return;

    const res = await window.api.deleteGoal(goalId);
    if (!res.ok) {
      setCrudError(res.error);
      return;
    }

    onDataChanged();
  }

  return (
    <div className="space-y-6">
      {/* Top Goals KPI Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {t.goals.totalTarget}
          </p>
          <p className="mt-2 text-2xl font-bold text-white">
            {formatCents(totalTargetCents, language)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {t.goals.totalSaved}
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-400">
            {formatCents(totalSavedCents, language)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {t.goals.totalRemaining}
          </p>
          <p className="mt-2 text-2xl font-bold text-sky-400">
            {formatCents(totalRemainingCents, language)}
          </p>
        </div>
      </section>

      {/* Add New Goal Form */}
      <form
        onSubmit={(e) => void handleAddGoal(e)}
        className="rounded-xl border border-slate-800 bg-slate-900 p-5"
      >
        <h2 className="mb-4 text-base font-semibold text-white">{t.goals.addTitle}</h2>

        {crudError && (
          <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {crudError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.goals.titleLabel}
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.goals.titlePlaceholder}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.goals.targetLabel}
            <input
              type="text"
              inputMode="decimal"
              required
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder="5000,00"
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.goals.savedLabel}
            <input
              type="text"
              inputMode="decimal"
              value={savedInput}
              onChange={(e) => setSavedInput(e.target.value)}
              placeholder="0,00"
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.transactions.owner}
            <select
              value={effectiveOwnerId}
              onChange={(e) => setOwnerId(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {getOwnerDisplayName(owner, language)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.goals.priorityLabel}
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="high">{t.goals.priorities.high}</option>
              <option value="medium">{t.goals.priorities.medium}</option>
              <option value="low">{t.goals.priorities.low}</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.goals.targetMonthLabel}
            <input
              type="month"
              value={targetMonth}
              onChange={(e) => setTargetMonth(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {submitting ? t.goals.saving : t.goals.addButton}
          </button>
        </div>
      </form>

      {/* Goals Progress Cards */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="mb-4 text-base font-semibold text-white">{t.goals.listTitle}</h2>

        {goals.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">{t.goals.emptyList}</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {goals.map((goal) => {
              const pct =
                goal.targetCents > 0
                  ? Math.min(100, Math.round((goal.savedCents / goal.targetCents) * 100))
                  : 0;

              return (
                <div
                  key={goal.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        {getGoalDisplayTitle(goal, language)}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {ownerMap.get(goal.ownerId) ?? goal.ownerId} • {t.goals.targetMonth}:{' '}
                        <span className="font-mono text-slate-300">
                          {goal.targetMonth ?? t.goals.noTargetMonth}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${PRIORITY_STYLES[goal.priority]}`}
                      >
                        {t.goals.priorities[goal.priority]}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {goal.status === 'completed' ? t.goals.completed : t.goals.planned}
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar & Saved vs Target */}
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-baseline justify-between text-xs">
                      <span className="font-mono font-semibold text-emerald-400">
                        {formatCents(goal.savedCents, language)}{' '}
                        <span className="font-sans font-normal text-slate-400">
                          {t.goals.savedOf}
                        </span>{' '}
                        <span className="text-slate-200">
                          {formatCents(goal.targetCents, language)}
                        </span>
                      </span>
                      <span className="font-mono text-slate-300">{pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          goal.status === 'completed' ? 'bg-emerald-400' : 'bg-sky-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Inline Savings Contribution & Delete Actions */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                    {goal.status !== 'completed' ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={contribDrafts[goal.id] ?? ''}
                          onChange={(e) =>
                            setContribDrafts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                          }
                          placeholder={t.goals.contributePlaceholder}
                          className="w-28 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={contributingId === goal.id}
                          onClick={() => void handleAddSavings(goal.id)}
                          className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          {t.goals.contributeButton}
                        </button>
                      </div>
                    ) : (
                      <span />
                    )}

                    <button
                      type="button"
                      onClick={() => void handleDeleteGoal(goal.id)}
                      className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      {t.goals.deleteButton}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

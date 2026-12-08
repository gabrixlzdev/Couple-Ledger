/**
 * Couple Goals & Wishlist screen (Renderer layer).
 * Displays household savings targets, priority badges, target months, and progress bars.
 */
import type { GoalDto, OwnerDto } from '../../preload/api.d.ts';
import { formatCents, type Language } from '../formatters';
import { getGoalDisplayTitle, getOwnerDisplayName, type Translations } from '../i18n/translations';

interface GoalsViewProps {
  readonly goals: readonly GoalDto[];
  readonly owners: readonly OwnerDto[];
  readonly language: Language;
  readonly t: Translations;
}

const PRIORITY_STYLES: Record<GoalDto['priority'], string> = {
  high: 'bg-rose-500/15 text-rose-300',
  medium: 'bg-amber-500/15 text-amber-300',
  low: 'bg-slate-700/60 text-slate-300',
};

export function GoalsView({ goals, owners, language, t }: GoalsViewProps) {
  // Lookup map to resolve ownerId into human-readable partner/shared names.
  const ownerMap = new Map(owners.map((o) => [o.id, getOwnerDisplayName(o, language)]));

  // Aggregate KPI totals across all goals.
  const totalTargetCents = goals.reduce((acc, g) => acc + g.targetCents, 0);
  const totalSavedCents = goals.reduce((acc, g) => acc + g.savedCents, 0);
  const totalRemainingCents = Math.max(0, totalTargetCents - totalSavedCents);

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
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

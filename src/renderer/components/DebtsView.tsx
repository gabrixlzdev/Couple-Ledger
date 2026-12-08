/**
 * Pending Debts & Payoff Simulator screen (Renderer layer).
 * Supports adding debts, recording payments, deleting debts, and comparing
 * Snowball vs. Avalanche payoff timelines via window.api.
 */
import { type FormEvent, useState } from 'react';
import type { DebtDto, OwnerDto, PayoffSimulationDto } from '../../preload/api.d.ts';
import {
  formatBpsAsPercent,
  formatCents,
  type Language,
  parseCurrencyToCents,
} from '../formatters';
import { getDebtDisplayLabels, getOwnerDisplayName, type Translations } from '../i18n/translations';

interface DebtsViewProps {
  readonly debts: readonly DebtDto[];
  readonly owners: readonly OwnerDto[];
  readonly language: Language;
  readonly t: Translations;
  readonly onDataChanged: () => void;
}

/** Parses non-negative percentage text into integer basis points (e.g., "4.5" -> 450, "0" -> 0). */
function parsePercentToBps(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const [whole = '0', frac = ''] = normalized.split('.');
  const bps = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return Number.isSafeInteger(bps) && bps >= 0 ? bps : null;
}

export function DebtsView({ debts, owners, language, t, onDataChanged }: DebtsViewProps) {
  // Lookup maps for owner names and debt names (used to render payoffOrder ids).
  const ownerMap = new Map(owners.map((o) => [o.id, getOwnerDisplayName(o, language)]));
  const debtMap = new Map(debts.map((d) => [d.id, getDebtDisplayLabels(d, language).name]));

  // Aggregate KPI totals across active debts.
  const activeDebts = debts.filter((d) => d.status === 'active');
  const totalRemainingCents = activeDebts.reduce((acc, d) => acc + d.remainingCents, 0);
  const totalMinimumCents = activeDebts.reduce((acc, d) => acc + d.minimumPaymentCents, 0);

  // Add Debt form state.
  const [name, setName] = useState<string>('');
  const [creditor, setCreditor] = useState<string>('');
  const [ownerId, setOwnerId] = useState<string>(owners[0]?.id ?? '');
  const [totalInput, setTotalInput] = useState<string>('');
  const [remainingInput, setRemainingInput] = useState<string>('');
  const [interestInput, setInterestInput] = useState<string>('0');
  const [minPaymentInput, setMinPaymentInput] = useState<string>('');
  const [dueDayInput, setDueDayInput] = useState<string>('10');
  const [submittingDebt, setSubmittingDebt] = useState<boolean>(false);
  const [crudError, setCrudError] = useState<string | null>(null);

  // Per-debt inline payment draft inputs.
  const [paymentDrafts, setPaymentDrafts] = useState<Record<string, string>>({});
  const [payingId, setPayingId] = useState<string | null>(null);

  const effectiveOwnerId = ownerId || owners[0]?.id || '';

  // Suggest a default monthly budget slightly above total minimums so the simulator works immediately.
  const suggestedBudgetReais = Math.max(100, Math.ceil((totalMinimumCents + 30_000) / 100));

  // Simulator form and side-by-side comparison results.
  const [monthlyBudgetText, setMonthlyBudgetText] = useState<string>(
    `${suggestedBudgetReais.toFixed(2)}`,
  );
  const [snowball, setSnowball] = useState<PayoffSimulationDto | null>(null);
  const [avalanche, setAvalanche] = useState<PayoffSimulationDto | null>(null);
  const [simError, setSimError] = useState<string | null>(null);
  const [simulating, setSimulating] = useState<boolean>(false);

  // Creates a new debt after parsing currency & percentage fields into integer cents/bps.
  async function handleAddDebt(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setCrudError(null);

    if (!window.api) {
      setCrudError(t.status.browserPreview);
      return;
    }

    const totalCents = parseCurrencyToCents(totalInput);
    const remainingCents =
      remainingInput.trim() === '' ? totalCents : parseCurrencyToCents(remainingInput);
    const minimumPaymentCents = parseCurrencyToCents(minPaymentInput);
    const interestBps = parsePercentToBps(interestInput);
    const dueDay = Number(dueDayInput);

    if (
      totalCents === null ||
      remainingCents === null ||
      minimumPaymentCents === null ||
      interestBps === null ||
      !Number.isInteger(dueDay) ||
      dueDay < 1 ||
      dueDay > 31
    ) {
      setCrudError(t.debts.invalidValues);
      return;
    }

    setSubmittingDebt(true);
    const res = await window.api.addDebt({
      name,
      creditor,
      ownerId: effectiveOwnerId,
      totalCents,
      remainingCents,
      interestBps,
      minimumPaymentCents,
      dueDay,
    });
    setSubmittingDebt(false);

    if (!res.ok) {
      setCrudError(res.error);
      return;
    }

    setName('');
    setCreditor('');
    setTotalInput('');
    setRemainingInput('');
    setInterestInput('0');
    setMinPaymentInput('');
    onDataChanged();
  }

  // Records a payment against an active debt via Debt.applyPayment in Main.
  async function handleRecordPayment(debtId: string): Promise<void> {
    setCrudError(null);
    if (!window.api) return;

    const amountCents = parseCurrencyToCents(paymentDrafts[debtId] ?? '');
    if (amountCents === null) {
      setCrudError(t.debts.invalidValues);
      return;
    }

    setPayingId(debtId);
    const res = await window.api.recordDebtPayment({ id: debtId, amountCents });
    setPayingId(null);

    if (!res.ok) {
      setCrudError(res.error);
      return;
    }

    setPaymentDrafts((prev) => ({ ...prev, [debtId]: '' }));
    onDataChanged();
  }

  // Deletes a debt record by id.
  async function handleDeleteDebt(debtId: string): Promise<void> {
    setCrudError(null);
    if (!window.api) return;

    const res = await window.api.deleteDebt(debtId);
    if (!res.ok) {
      setCrudError(res.error);
      return;
    }

    onDataChanged();
  }

  // Runs both Snowball and Avalanche strategies in parallel over typed IPC.
  async function handleSimulate(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSimError(null);

    const monthlyBudgetCents = parseCurrencyToCents(monthlyBudgetText);
    if (monthlyBudgetCents === null) {
      setSimError(t.debts.invalidBudget);
      return;
    }

    if (!window.api) {
      return;
    }

    setSimulating(true);
    const [snowballRes, avalancheRes] = await Promise.all([
      window.api.simulateDebtPayoff({ monthlyBudgetCents, strategy: 'snowball' }),
      window.api.simulateDebtPayoff({ monthlyBudgetCents, strategy: 'avalanche' }),
    ]);
    setSimulating(false);

    if (!snowballRes.ok) {
      setSimError(snowballRes.error);
      setSnowball(null);
      setAvalanche(null);
      return;
    }
    if (!avalancheRes.ok) {
      setSimError(avalancheRes.error);
      setSnowball(null);
      setAvalanche(null);
      return;
    }

    setSnowball(snowballRes.data);
    setAvalanche(avalancheRes.data);
  }

  // Positive value means Avalanche saves interest compared to Snowball.
  const interestSavedCents =
    snowball && avalanche
      ? snowball.totalInterestPaidCents - avalanche.totalInterestPaidCents
      : null;

  return (
    <div className="space-y-6">
      {/* Top Debt KPI Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {t.debts.totalRemaining}
          </p>
          <p className="mt-2 text-2xl font-bold text-rose-400">
            {formatCents(totalRemainingCents, language)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {t.debts.totalMinimum}
          </p>
          <p className="mt-2 text-2xl font-bold text-amber-400">
            {formatCents(totalMinimumCents, language)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {t.debts.activeCount}
          </p>
          <p className="mt-2 text-2xl font-bold text-white">{activeDebts.length}</p>
        </div>
      </section>

      {/* Add New Debt Form */}
      <form
        onSubmit={(e) => void handleAddDebt(e)}
        className="rounded-xl border border-slate-800 bg-slate-900 p-5"
      >
        <h2 className="mb-4 text-base font-semibold text-white">{t.debts.addTitle}</h2>

        {crudError && (
          <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {crudError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.debts.nameLabel}
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.debts.namePlaceholder}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.debts.creditor}
            <input
              type="text"
              required
              value={creditor}
              onChange={(e) => setCreditor(e.target.value)}
              placeholder={t.debts.creditorPlaceholder}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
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
            {t.debts.dueDayLabel}
            <input
              type="number"
              min={1}
              max={31}
              required
              value={dueDayInput}
              onChange={(e) => setDueDayInput(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.debts.totalLabel}
            <input
              type="text"
              inputMode="decimal"
              required
              value={totalInput}
              onChange={(e) => setTotalInput(e.target.value)}
              placeholder="3500,00"
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.debts.remainingLabel}
            <input
              type="text"
              inputMode="decimal"
              value={remainingInput}
              onChange={(e) => setRemainingInput(e.target.value)}
              placeholder="2200,00"
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.debts.interestPercentLabel}
            <input
              type="text"
              inputMode="decimal"
              required
              value={interestInput}
              onChange={(e) => setInterestInput(e.target.value)}
              placeholder="2,50"
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.debts.minPaymentLabel}
            <input
              type="text"
              inputMode="decimal"
              required
              value={minPaymentInput}
              onChange={(e) => setMinPaymentInput(e.target.value)}
              placeholder="250,00"
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={submittingDebt}
            className="rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {submittingDebt ? t.debts.saving : t.debts.addButton}
          </button>
        </div>
      </form>

      {/* Pending Debts List */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="mb-4 text-base font-semibold text-white">{t.debts.listTitle}</h2>

        {debts.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">{t.debts.emptyList}</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {debts.map((debt) => {
              const debtLabels = getDebtDisplayLabels(debt, language);
              const paidCents = Math.max(0, debt.totalCents - debt.remainingCents);
              const pctPaid =
                debt.totalCents > 0
                  ? Math.min(100, Math.round((paidCents / debt.totalCents) * 100))
                  : 0;

              return (
                <div
                  key={debt.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">{debtLabels.name}</h3>
                      <p className="text-xs text-slate-400">
                        {debtLabels.creditor} • {ownerMap.get(debt.ownerId) ?? debt.ownerId}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        debt.status === 'active'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {debt.status === 'active' ? t.debts.statusActive : t.debts.statusPaidOff}
                    </span>
                  </div>

                  {/* Key Debt Metrics Grid */}
                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div>
                      <p className="text-slate-400">{t.debts.remaining}</p>
                      <p className="mt-0.5 font-mono font-semibold text-rose-400">
                        {formatCents(debt.remainingCents, language)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">{t.debts.interestRate}</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-200">
                        {formatBpsAsPercent(debt.interestBps, language)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">{t.debts.minPayment}</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-200">
                        {formatCents(debt.minimumPaymentCents, language)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">{t.debts.dueDay}</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-200">{debt.dueDay}</p>
                    </div>
                  </div>

                  {/* Payoff Progress Bar */}
                  <div className="mt-3">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${pctPaid}%` }}
                      />
                    </div>
                    <p className="mt-1 text-right text-[11px] text-slate-400">{pctPaid}%</p>
                  </div>

                  {/* Inline Payment & Delete Actions */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                    {debt.status === 'active' ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={paymentDrafts[debt.id] ?? ''}
                          onChange={(e) =>
                            setPaymentDrafts((prev) => ({ ...prev, [debt.id]: e.target.value }))
                          }
                          placeholder={t.debts.paymentPlaceholder}
                          className="w-28 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={payingId === debt.id}
                          onClick={() => void handleRecordPayment(debt.id)}
                          className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          {t.debts.payButton}
                        </button>
                      </div>
                    ) : (
                      <span />
                    )}

                    <button
                      type="button"
                      onClick={() => void handleDeleteDebt(debt.id)}
                      className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      {t.debts.deleteButton}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Interactive Snowball vs. Avalanche Payoff Simulator */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="text-base font-semibold text-white">{t.debts.simulatorTitle}</h2>
        <p className="mt-1 text-xs text-slate-400">{t.debts.simulatorSubtitle}</p>

        <form
          onSubmit={(e) => void handleSimulate(e)}
          className="mt-4 flex flex-wrap items-end gap-3"
        >
          <div>
            <label htmlFor="debt-budget" className="block text-xs text-slate-400">
              {t.debts.monthlyBudget}
            </label>
            <input
              id="debt-budget"
              type="text"
              inputMode="decimal"
              value={monthlyBudgetText}
              onChange={(e) => setMonthlyBudgetText(e.target.value)}
              className="mt-1 w-48 rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={simulating || activeDebts.length === 0}
            className="rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {simulating ? t.debts.simulating : t.debts.simulateButton}
          </button>
        </form>

        {simError && (
          <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {simError}
          </div>
        )}

        {/* Side-by-Side Comparison Cards */}
        {snowball && avalanche && (
          <div className="mt-5 space-y-4">
            {interestSavedCents !== null && interestSavedCents > 0 && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300">
                {t.debts.interestSaved}:{' '}
                <span className="font-mono font-bold">
                  {formatCents(interestSavedCents, language)}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[
                {
                  key: 'snowball',
                  title: t.debts.snowball,
                  desc: t.debts.snowballDesc,
                  data: snowball,
                  accent: 'text-sky-400',
                },
                {
                  key: 'avalanche',
                  title: t.debts.avalanche,
                  desc: t.debts.avalancheDesc,
                  data: avalanche,
                  accent: 'text-emerald-400',
                },
              ].map((card) => (
                <div
                  key={card.key}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 p-4"
                >
                  <h3 className={`text-sm font-bold ${card.accent}`}>{card.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-400">{card.desc}</p>

                  <dl className="mt-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-slate-400">{t.debts.monthsToPayoff}</dt>
                      <dd className="font-mono font-semibold text-white">
                        {card.data.monthsToPayoff}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">{t.debts.totalInterest}</dt>
                      <dd className="font-mono font-semibold text-rose-400">
                        {formatCents(card.data.totalInterestPaidCents, language)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">{t.debts.totalPaid}</dt>
                      <dd className="font-mono font-semibold text-slate-200">
                        {formatCents(card.data.totalPaidCents, language)}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 border-t border-slate-800 pt-3">
                    <p className="text-xs font-medium text-slate-400">{t.debts.payoffOrder}</p>
                    <ol className="mt-1.5 list-inside list-decimal space-y-1 text-xs text-slate-200">
                      {card.data.payoffOrder.map((debtId) => (
                        <li key={debtId}>{debtMap.get(debtId) ?? debtId}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * Interactive Transactions & Credit Card Installments view (Renderer layer).
 * Lets the couple add single or multi-installment transactions, filter by owner/category,
 * and delete entries while keeping all validation & persistence in Electron Main.
 */
import { type FormEvent, useEffect, useState } from 'react';
import type {
  CategoryDto,
  OwnerDto,
  RecurringTemplateDto,
  StatementPreviewDto,
  TransactionDto,
} from '../../preload/api.d.ts';
import {
  type DateFormat,
  formatCents,
  formatIsoDate,
  type Language,
  parseCurrencyToCents,
} from '../formatters';
import {
  getCategoryDisplayName,
  getOwnerDisplayName,
  type Translations,
} from '../i18n/translations';
import { ImportStatementModal } from './ImportStatementModal';

interface TransactionsViewProps {
  readonly selectedMonth: string;
  readonly transactions: readonly TransactionDto[];
  readonly owners: readonly OwnerDto[];
  readonly categories: readonly CategoryDto[];
  readonly language: Language;
  readonly dateFormat: DateFormat;
  readonly t: Translations;
  readonly onDataChanged: () => void;
}

export function TransactionsView({
  selectedMonth,
  transactions,
  owners,
  categories,
  language,
  dateFormat,
  t,
  onDataChanged,
}: TransactionsViewProps) {
  // Controlled form state for adding a new transaction or installment purchase.
  const [description, setDescription] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [categoryId, setCategoryId] = useState<string>(categories[0]?.id ?? '');
  const [ownerId, setOwnerId] = useState<string>(owners[0]?.id ?? '');
  const [occurredOn, setOccurredOn] = useState<string>(`${selectedMonth}-01`);

  // Keep the default transaction date aligned whenever the user switches months.
  useEffect(() => {
    setOccurredOn(`${selectedMonth}-01`);
  }, [selectedMonth]);
  const [totalInstallments, setTotalInstallments] = useState<number>(1);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Filter controls for the transaction list.
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Recurring monthly bill/income templates state.
  const [recurring, setRecurring] = useState<RecurringTemplateDto[]>([]);
  const [recDay, setRecDay] = useState<number>(5);
  const [recNotice, setRecNotice] = useState<string | null>(null);
  const [applyingRec, setApplyingRec] = useState<boolean>(false);
  const [importPreview, setImportPreview] = useState<StatementPreviewDto | null>(null);
  const [loadingImport, setLoadingImport] = useState<boolean>(false);

  useEffect(() => {
    if (!window.api) return;
    void window.api.listRecurringTemplates().then((res) => {
      if (res.ok) {
        setRecurring(res.data);
      }
    });
  }, []);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  // Keep form dropdown defaults valid if bootstrap finished loading after mount.
  const effectiveCategoryId = categoryId || categories[0]?.id || '';
  const effectiveOwnerId = ownerId || owners[0]?.id || '';

  // Populates the top form to edit an existing transaction in place.
  function startEditing(tx: TransactionDto): void {
    setFormError(null);
    setEditingId(tx.id);
    setDescription(tx.description);
    const whole = Math.floor(tx.amountCents / 100);
    const frac = String(tx.amountCents % 100).padStart(2, '0');
    setAmountInput(`${whole}.${frac}`);
    setType(tx.type);
    setCategoryId(tx.categoryId);
    setOwnerId(tx.ownerId);
    setOccurredOn(tx.occurredOn);
    setTotalInstallments(1);
  }

  function cancelEditing(): void {
    setEditingId(null);
    setDescription('');
    setAmountInput('');
    setTotalInstallments(1);
    setOccurredOn(`${selectedMonth}-01`);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setFormError(null);

    if (!window.api) {
      setFormError(t.status.browserPreview);
      return;
    }

    const amountCents = parseCurrencyToCents(amountInput);
    if (amountCents === null) {
      setFormError(t.transactions.invalidAmount);
      return;
    }

    setSubmitting(true);
    const res = editingId
      ? await window.api.updateTransaction({
          id: editingId,
          description,
          amountCents,
          type,
          categoryId: effectiveCategoryId,
          ownerId: effectiveOwnerId,
          occurredOn,
        })
      : await window.api.addTransaction({
          description,
          amountCents,
          type,
          categoryId: effectiveCategoryId,
          ownerId: effectiveOwnerId,
          occurredOn,
          totalInstallments: type === 'expense' ? totalInstallments : 1,
        });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    // Reset form & exit edit mode so Dashboard & list stay in sync.
    setEditingId(null);
    setDescription('');
    setAmountInput('');
    setTotalInstallments(1);
    onDataChanged();
  }

  async function handleDelete(id: string): Promise<void> {
    if (!window.api) return;
    const res = await window.api.deleteTransaction(id);
    if (res.ok) {
      onDataChanged();
    } else {
      setFormError(res.error);
    }
  }

  // Immediately persists an inline Category or Owner change directly from the Transactions table.
  async function handleInlineUpdate(
    tx: TransactionDto,
    patch: { readonly categoryId?: string; readonly ownerId?: string },
  ): Promise<void> {
    if (!window.api) return;
    setFormError(null);
    const res = await window.api.updateTransaction({
      id: tx.id,
      description: tx.description,
      amountCents: tx.amountCents,
      type: tx.type,
      categoryId: patch.categoryId ?? tx.categoryId,
      ownerId: patch.ownerId ?? tx.ownerId,
      occurredOn: tx.occurredOn,
    });
    if (res.ok) {
      onDataChanged();
    } else {
      setFormError(res.error);
    }
  }

  // Saves the current top form fields as a reusable monthly recurring template.
  async function handleSaveAsRecurring(): Promise<void> {
    setFormError(null);
    setRecNotice(null);
    if (!window.api) return;

    const amountCents = parseCurrencyToCents(amountInput);
    if (amountCents === null) {
      setFormError(t.transactions.invalidAmount);
      return;
    }

    const res = await window.api.addRecurringTemplate({
      description,
      amountCents,
      type,
      categoryId: effectiveCategoryId,
      ownerId: effectiveOwnerId,
      dayOfMonth: Math.min(28, Math.max(1, recDay)),
    });
    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    setRecurring((prev) => [...prev, res.data]);
    setDescription('');
    setAmountInput('');
  }

  async function handleDeleteRecurring(id: string): Promise<void> {
    if (!window.api) return;
    const res = await window.api.deleteRecurringTemplate(id);
    if (res.ok) {
      setRecurring((prev) => prev.filter((item) => item.id !== id));
    }
  }

  async function handleApplyRecurring(): Promise<void> {
    if (!window.api) return;
    setRecNotice(null);
    setApplyingRec(true);
    const res = await window.api.applyRecurringToMonth(selectedMonth);
    setApplyingRec(false);

    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    setRecNotice(`${t.transactions.recurringAppliedNotice}: ${res.data}`);
    if (res.data > 0) {
      onDataChanged();
    }
  }

  // Exports the selected month's transactions to an Excel-compatible UTF-8 CSV file.
  async function handleExportCsv(): Promise<void> {
    if (!window.api) return;
    setFormError(null);
    setRecNotice(null);
    const res = await window.api.exportTransactionsCsv(selectedMonth);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    if (res.data) {
      setRecNotice(`${t.transactions.exportCsvSuccess}: ${res.data}`);
    }
  }

  // Opens native PDF/CSV file picker and loads deduplicated preview rows.
  async function handleOpenImport(): Promise<void> {
    if (!window.api) return;
    setFormError(null);
    setRecNotice(null);
    setLoadingImport(true);
    const res = await window.api.previewBankStatementImport();
    setLoadingImport(false);

    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    if (res.data) {
      setImportPreview(res.data);
    }
  }

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filtered = transactions.filter((tx) => {
    if (ownerFilter !== 'all' && tx.ownerId !== ownerFilter) return false;
    if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
    if (normalizedSearch !== '' && !tx.description.toLowerCase().includes(normalizedSearch)) {
      return false;
    }
    return true;
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-white">{t.nav.transactions}</h2>
        <button
          type="button"
          disabled={loadingImport}
          onClick={() => void handleOpenImport()}
          className="rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
        >
          {t.transactions.importStatementButton}
        </button>
      </div>

      {importPreview && (
        <ImportStatementModal
          preview={importPreview}
          owners={owners}
          categories={categories}
          language={language}
          dateFormat={dateFormat}
          t={t}
          onClose={() => setImportPreview(null)}
          onImported={(count) => {
            setImportPreview(null);
            setRecNotice(`${t.transactions.importSuccessNotice}: ${count}`);
            onDataChanged();
          }}
        />
      )}

      {/* Add / Edit Transaction Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className={`rounded-xl border bg-slate-900 p-5 ${
          editingId ? 'border-amber-500/60' : 'border-slate-800'
        }`}
      >
        <h3 className="mb-4 text-sm font-semibold text-slate-200">
          {editingId ? t.transactions.editTitle : t.transactions.addTitle}
        </h3>

        {formError && (
          <p className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.transactions.description}
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.transactions.descriptionPlaceholder}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.transactions.amount}
            <input
              type="text"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="125,50"
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.transactions.type}
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'expense' | 'income')}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="expense">{t.transactions.expense}</option>
              <option value="income">{t.transactions.income}</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.transactions.category}
            <select
              value={effectiveCategoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {getCategoryDisplayName(cat, language)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.transactions.owner}
            <select
              value={effectiveOwnerId}
              onChange={(e) => setOwnerId(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {getOwnerDisplayName(owner, language)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t.transactions.date}
            <input
              type="date"
              required
              value={occurredOn}
              onChange={(e) => setOccurredOn(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            {!editingId && type === 'expense' && (
              <label className="flex flex-col gap-1 text-xs text-slate-400">
                {t.transactions.installments}
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={totalInstallments}
                  onChange={(e) => setTotalInstallments(Math.max(1, Number(e.target.value)))}
                  className="w-32 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </label>
            )}

            {!editingId && (
              <label className="flex flex-col gap-1 text-xs text-slate-400">
                {t.transactions.recurringDayLabel}
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={recDay}
                  onChange={(e) => setRecDay(Math.min(28, Math.max(1, Number(e.target.value))))}
                  className="w-24 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={cancelEditing}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
              >
                {t.transactions.cancelEditButton}
              </button>
            )}
            {!editingId && (
              <button
                type="button"
                disabled={submitting || !description.trim() || !amountInput.trim()}
                onClick={() => void handleSaveAsRecurring()}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
              >
                {t.transactions.addRecurringButton}
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {submitting
                ? t.transactions.saving
                : editingId
                  ? t.transactions.updateButton
                  : t.transactions.saveButton}
            </button>
          </div>
        </div>
      </form>

      {/* Recurring Monthly Bills & Income Templates */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-200">
              {t.transactions.recurringTitle}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">{t.transactions.recurringSubtitle}</p>
          </div>
          <button
            type="button"
            disabled={applyingRec || recurring.length === 0}
            onClick={() => void handleApplyRecurring()}
            className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
          >
            {t.transactions.applyRecurringButton} ({selectedMonth})
          </button>
        </div>

        {recNotice && (
          <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            {recNotice}
          </p>
        )}

        {recurring.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">{t.transactions.recurringEmpty}</p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recurring.map((tpl) => {
              const cat = categoryMap.get(tpl.categoryId);
              return (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-white">
                      {tpl.description}{' '}
                      <span className="font-mono text-[11px] text-slate-400">
                        (d.{tpl.dayOfMonth})
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {cat ? getCategoryDisplayName(cat, language) : tpl.categoryId} •{' '}
                      <span
                        className={tpl.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}
                      >
                        {formatCents(tpl.amountCents, language)}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRecurring(tpl.id)}
                    className="rounded px-2 py-1 text-[11px] text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    {t.transactions.deleteButton}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Filters & Transaction List */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div className="mb-4 flex flex-wrap gap-3">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.transactions.searchPlaceholder}
            className="min-w-52 flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
          />
          <select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
          >
            <option value="all">{t.transactions.filterAllOwners}</option>
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {getOwnerDisplayName(owner, language)}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
          >
            <option value="all">{t.transactions.filterAllCategories}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {getCategoryDisplayName(cat, language)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
          >
            {t.transactions.exportCsvButton}
          </button>
        </div>

        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">{t.transactions.emptyList}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs text-slate-400">
                <tr>
                  <th className="py-2 pr-4">{t.transactions.date}</th>
                  <th className="py-2 pr-4">{t.transactions.description}</th>
                  <th className="py-2 pr-4">{t.transactions.category}</th>
                  <th className="py-2 pr-4">{t.transactions.owner}</th>
                  <th className="py-2 pr-4 text-right">{t.transactions.amount}</th>
                  <th className="py-2 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-400">
                      {formatIsoDate(tx.occurredOn, dateFormat)}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-slate-100">
                      {tx.description}
                      {tx.installment && (
                        <span className="ml-2 rounded bg-violet-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-violet-300">
                          {tx.installment.number}/{tx.installment.total}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-slate-300">
                      <select
                        aria-label={t.transactions.category}
                        value={tx.categoryId}
                        onChange={(e) =>
                          void handleInlineUpdate(tx, { categoryId: e.target.value })
                        }
                        className="rounded border border-slate-800 bg-slate-950/70 px-2 py-1 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {getCategoryDisplayName(cat, language)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-slate-300">
                      <select
                        aria-label={t.transactions.owner}
                        value={tx.ownerId}
                        onChange={(e) => void handleInlineUpdate(tx, { ownerId: e.target.value })}
                        className="rounded border border-slate-800 bg-slate-950/70 px-2 py-1 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                      >
                        {owners.map((owner) => (
                          <option key={owner.id} value={owner.id}>
                            {getOwnerDisplayName(owner, language)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td
                      className={`py-2.5 pr-4 text-right font-mono font-semibold ${
                        tx.type === 'income' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCents(tx.amountCents, language)}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => startEditing(tx)}
                          className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-sky-500/15 hover:text-sky-300"
                        >
                          {t.transactions.editButton}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(tx.id)}
                          className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          {t.transactions.deleteButton}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

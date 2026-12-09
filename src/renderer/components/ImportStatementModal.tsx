/**
 * Interactive Bank Statement Import Preview Modal (Renderer layer).
 * Displays parsed PDF/CSV rows with New vs. Duplicate/Installment badges,
 * lets the user edit Description, Category, and Owner per row, and upserts selected rows atomically.
 */
import { useState } from 'react';
import type { CategoryDto, OwnerDto, StatementPreviewDto } from '../../preload/api.d.ts';
import { type DateFormat, formatCents, formatIsoDate, type Language } from '../formatters';
import {
  getCategoryDisplayName,
  getOwnerDisplayName,
  type Translations,
} from '../i18n/translations';

interface ImportStatementModalProps {
  readonly preview: StatementPreviewDto;
  readonly owners: readonly OwnerDto[];
  readonly categories: readonly CategoryDto[];
  readonly language: Language;
  readonly dateFormat: DateFormat;
  readonly t: Translations;
  readonly onClose: () => void;
  readonly onImported: (count: number) => void;
}

export function ImportStatementModal({
  preview,
  owners,
  categories,
  language,
  dateFormat,
  t,
  onClose,
  onImported,
}: ImportStatementModalProps) {
  const defaultOwner = owners[0]?.id ?? '';

  // Default to checking all non-duplicate rows and unchecking detected duplicates.
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(
    () =>
      new Set(
        preview.items.map((item, idx) => (!item.isDuplicate ? idx : -1)).filter((idx) => idx >= 0),
      ),
  );
  const [globalOwnerId, setGlobalOwnerId] = useState<string>(defaultOwner);

  // Per-row editable overrides (description, category, owner) so any row can be adjusted before upsert.
  const [descOverrides, setDescOverrides] = useState<Record<number, string>>(() => {
    const initial: Record<number, string> = {};
    preview.items.forEach((item, idx) => {
      initial[idx] = item.description;
    });
    return initial;
  });
  const [categoryOverrides, setCategoryOverrides] = useState<Record<number, string>>(() => {
    const initial: Record<number, string> = {};
    preview.items.forEach((item, idx) => {
      initial[idx] = item.suggestedCategoryId;
    });
    return initial;
  });
  const [ownerOverrides, setOwnerOverrides] = useState<Record<number, string>>(() => {
    const initial: Record<number, string> = {};
    preview.items.forEach((_item, idx) => {
      initial[idx] = defaultOwner;
    });
    return initial;
  });

  const [importing, setImporting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const duplicateCount = preview.items.filter((i) => i.isDuplicate).length;
  const newCount = preview.items.length - duplicateCount;

  // Applies a newly selected top-level owner to all preview rows at once.
  function handleGlobalOwnerChange(nextOwnerId: string): void {
    setGlobalOwnerId(nextOwnerId);
    const updated: Record<number, string> = {};
    preview.items.forEach((_item, idx) => {
      updated[idx] = nextOwnerId;
    });
    setOwnerOverrides(updated);
  }

  function toggleRow(idx: number): void {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  }

  async function handleCommit(): Promise<void> {
    if (!window.api || selectedIndices.size === 0) return;
    setError(null);
    setImporting(true);

    const payload = preview.items
      .map((item, idx) => ({ item, idx }))
      .filter(({ idx }) => selectedIndices.has(idx))
      .map(({ item, idx }) => ({
        existingTransactionId: item.existingTransactionId,
        occurredOn: item.occurredOn,
        description: (descOverrides[idx] ?? item.description).trim() || item.description,
        amountCents: item.amountCents,
        type: item.type,
        categoryId: categoryOverrides[idx] || item.suggestedCategoryId,
        ownerId: ownerOverrides[idx] || globalOwnerId,
        installment: item.installment,
        fingerprint: item.fingerprint,
      }));

    const res = await window.api.commitBankStatementImport(payload);
    setImporting(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    onImported(res.data);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-5xl flex-col rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-6 py-4">
          <div>
            <h3 className="text-base font-semibold text-white">
              {t.transactions.importModalTitle}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {preview.fileName} •{' '}
              <span className="text-emerald-400">
                {newCount} {t.transactions.importNewBadge}
              </span>{' '}
              •{' '}
              <span className="text-amber-400">
                {duplicateCount} {t.transactions.importDuplicateBadge}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="import-owner" className="text-xs text-slate-400">
              {t.transactions.owner}:
            </label>
            <select
              id="import-owner"
              value={globalOwnerId}
              onChange={(e) => handleGlobalOwnerChange(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {getOwnerDisplayName(owner, language)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Preview Table */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {error && (
            <div className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          {preview.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">{t.transactions.importEmpty}</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-2"></th>
                  <th className="py-2 pr-2">{t.transactions.date}</th>
                  <th className="py-2 pr-2">{t.transactions.description}</th>
                  <th className="py-2 pr-2">{t.transactions.category}</th>
                  <th className="py-2 pr-2">{t.transactions.owner}</th>
                  <th className="py-2 pr-2">{t.budgets.status}</th>
                  <th className="py-2 text-right">{t.transactions.amount}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {preview.items.map((item, idx) => {
                  const checked = selectedIndices.has(idx);
                  return (
                    <tr
                      key={`${item.fingerprint}-${idx}`}
                      className={item.isDuplicate ? 'bg-amber-500/5 text-slate-400' : ''}
                    >
                      <td className="py-2 pr-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRow(idx)}
                          className="h-4 w-4 accent-emerald-500"
                        />
                      </td>
                      <td className="py-2 pr-2 font-mono whitespace-nowrap">
                        {formatIsoDate(item.occurredOn, dateFormat)}
                      </td>
                      <td className="py-2 pr-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={descOverrides[idx] ?? item.description}
                            onChange={(e) =>
                              setDescOverrides((prev) => ({ ...prev, [idx]: e.target.value }))
                            }
                            className="w-full min-w-36 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                          />
                          {item.installment && (
                            <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-violet-300">
                              {item.installment.number}/{item.installment.total}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 pr-2">
                        <select
                          value={categoryOverrides[idx] ?? item.suggestedCategoryId}
                          onChange={(e) =>
                            setCategoryOverrides((prev) => ({ ...prev, [idx]: e.target.value }))
                          }
                          className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                        >
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {getCategoryDisplayName(cat, language)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 pr-2">
                        <select
                          value={ownerOverrides[idx] ?? globalOwnerId}
                          onChange={(e) =>
                            setOwnerOverrides((prev) => ({ ...prev, [idx]: e.target.value }))
                          }
                          className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                        >
                          {owners.map((owner) => (
                            <option key={owner.id} value={owner.id}>
                              {getOwnerDisplayName(owner, language)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 pr-2 whitespace-nowrap">
                        {item.isDuplicate ? (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                            {item.duplicateReason === 'installment_match'
                              ? t.transactions.importInstallmentDupBadge
                              : t.transactions.importDuplicateBadge}
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            {t.transactions.importNewBadge}
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-2 text-right font-mono font-semibold whitespace-nowrap ${
                          item.type === 'income' ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '-'}
                        {formatCents(item.amountCents, language)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-800 px-6 py-4">
          <p className="text-xs text-slate-400">
            {selectedIndices.size} / {preview.items.length}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-700 px-4 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              {t.transactions.cancelEditButton}
            </button>
            <button
              type="button"
              disabled={importing || selectedIndices.size === 0}
              onClick={() => void handleCommit()}
              className="rounded-md bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {importing
                ? t.transactions.saving
                : `${t.transactions.importConfirmButton} (${selectedIndices.size})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

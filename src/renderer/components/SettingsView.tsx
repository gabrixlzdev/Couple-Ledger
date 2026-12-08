/**
 * Household Settings & Local Database Management screen (Renderer layer).
 * Lets the couple rename partner/shared profiles, customize the shared split ratio,
 * clear fictitious demo data to start fresh, or reload demo data.
 */
import { type FormEvent, useEffect, useState } from 'react';
import type { CategoryDto, OwnerDto } from '../../preload/api.d.ts';
import { type Language } from '../formatters';
import { getCategoryDisplayName, type Translations } from '../i18n/translations';

interface SettingsViewProps {
  readonly owners: readonly OwnerDto[];
  readonly categories: readonly CategoryDto[];
  readonly language: Language;
  readonly t: Translations;
  readonly onFullRefresh: () => void;
}

export function SettingsView({
  owners,
  categories,
  language,
  t,
  onFullRefresh,
}: SettingsViewProps) {
  // Draft state for owner names and shared split percentages (integer 1–99).
  const [nameDrafts, setNameDrafts] = useState<Record<string, string>>({});
  const [splitDrafts, setSplitDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Local database action states (two-step confirmation for clearing data).
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<boolean>(false);
  const [dataMessage, setDataMessage] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);

  // Add Category form state.
  const [catName, setCatName] = useState<string>('');
  const [catType, setCatType] = useState<'expense' | 'income'>('expense');
  const [catBucket, setCatBucket] = useState<'needs' | 'wants' | 'savings'>('wants');
  const [catColor, setCatColor] = useState<string>('#ec4899');
  const [catError, setCatError] = useState<string | null>(null);
  const [addingCat, setAddingCat] = useState<boolean>(false);

  // Sync draft inputs whenever bootstrap owners reload.
  useEffect(() => {
    const nextNames: Record<string, string> = {};
    const nextSplits: Record<string, string> = {};
    for (const owner of owners) {
      nextNames[owner.id] = owner.name;
      nextSplits[owner.id] = String(Math.round(owner.defaultSplitBps / 100));
    }
    setNameDrafts(nextNames);
    setSplitDrafts(nextSplits);
  }, [owners]);

  // Saves a single owner's display name and (for shared profiles) split percentage.
  async function handleSaveOwner(owner: OwnerDto): Promise<void> {
    setProfileError(null);
    setSavedId(null);

    if (!window.api) {
      return;
    }

    const name = (nameDrafts[owner.id] ?? '').trim();
    let defaultSplitBps = owner.defaultSplitBps;

    if (owner.kind === 'shared') {
      const pct = Number((splitDrafts[owner.id] ?? '').trim());
      if (!Number.isInteger(pct) || pct < 1 || pct > 99) {
        setProfileError(t.settings.invalidSplit);
        return;
      }
      defaultSplitBps = pct * 100;
    }

    setSavingId(owner.id);
    const res = await window.api.updateOwner({ id: owner.id, name, defaultSplitBps });
    setSavingId(null);

    if (!res.ok) {
      setProfileError(res.error);
      return;
    }

    setSavedId(owner.id);
    onFullRefresh();
  }

  // Wipes transactions, budgets, debts, and goals while keeping owners & categories.
  async function handleClearLedger(): Promise<void> {
    if (!window.api) return;
    setDataError(null);
    setDataMessage(null);
    setBusyAction(true);

    const res = await window.api.clearLedgerData();
    setBusyAction(false);
    setConfirmClear(false);

    if (!res.ok) {
      setDataError(res.error);
      return;
    }

    setDataMessage(t.settings.clearSuccess);
    onFullRefresh();
  }

  // Re-seeds fictitious demo data idempotently.
  async function handleSeedDemo(): Promise<void> {
    if (!window.api) return;
    setDataError(null);
    setDataMessage(null);
    setBusyAction(true);

    const res = await window.api.seedDemoData();
    setBusyAction(false);

    if (!res.ok) {
      setDataError(res.error);
      return;
    }

    setDataMessage(t.settings.seedSuccess);
    onFullRefresh();
  }

  // Exports a full portable JSON snapshot via Electron native save dialog.
  async function handleExportBackup(): Promise<void> {
    if (!window.api) return;
    setDataError(null);
    setDataMessage(null);
    setBusyAction(true);

    const res = await window.api.exportBackupJson();
    setBusyAction(false);

    if (!res.ok) {
      setDataError(res.error);
      return;
    }
    if (res.data) {
      setDataMessage(`${t.settings.exportBackupSuccess}: ${res.data}`);
    }
  }

  // Restores a full JSON backup atomically and refreshes all app state.
  async function handleImportBackup(): Promise<void> {
    if (!window.api) return;
    setDataError(null);
    setDataMessage(null);
    setBusyAction(true);

    const res = await window.api.importBackupJson();
    setBusyAction(false);

    if (!res.ok) {
      setDataError(res.error);
      return;
    }
    if (res.data) {
      setDataMessage(t.settings.importBackupSuccess);
      onFullRefresh();
    }
  }

  // Creates a custom income or expense category.
  async function handleAddCategory(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setCatError(null);
    if (!window.api) return;

    setAddingCat(true);
    const res = await window.api.addCategory({
      name: catName,
      type: catType,
      bucket: catBucket,
      color: catColor,
    });
    setAddingCat(false);

    if (!res.ok) {
      setCatError(res.error);
      return;
    }

    setCatName('');
    onFullRefresh();
  }

  // Deletes an unused category by id.
  async function handleDeleteCategory(categoryId: string): Promise<void> {
    setCatError(null);
    if (!window.api) return;

    const res = await window.api.deleteCategory(categoryId);
    if (!res.ok) {
      setCatError(res.error);
      return;
    }

    onFullRefresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">{t.settings.title}</h2>
        <p className="mt-1 text-sm text-slate-400">{t.settings.subtitle}</p>
      </div>

      {/* Partner & Shared Profiles Editor */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h3 className="text-base font-semibold text-white">{t.settings.profilesTitle}</h3>
        <p className="mt-1 text-xs text-slate-400">{t.settings.profilesSubtitle}</p>

        {profileError && (
          <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {profileError}
          </div>
        )}

        <div className="mt-4 space-y-3">
          {owners.map((owner) => (
            <div
              key={owner.id}
              className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4"
            >
              <div className="min-w-48 flex-1">
                <label htmlFor={`owner-name-${owner.id}`} className="block text-xs text-slate-400">
                  {t.settings.nameLabel} ({owner.kind})
                </label>
                <input
                  id={`owner-name-${owner.id}`}
                  type="text"
                  value={nameDrafts[owner.id] ?? ''}
                  onChange={(e) =>
                    setNameDrafts((prev) => ({ ...prev, [owner.id]: e.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {owner.kind === 'shared' && (
                <div className="w-40">
                  <label
                    htmlFor={`owner-split-${owner.id}`}
                    className="block text-xs text-slate-400"
                  >
                    {t.settings.splitLabel}
                  </label>
                  <input
                    id={`owner-split-${owner.id}`}
                    type="number"
                    min={1}
                    max={99}
                    value={splitDrafts[owner.id] ?? '50'}
                    onChange={(e) =>
                      setSplitDrafts((prev) => ({ ...prev, [owner.id]: e.target.value }))
                    }
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}

              <button
                type="button"
                disabled={savingId === owner.id}
                onClick={() => void handleSaveOwner(owner)}
                className="rounded-md bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {savingId === owner.id ? t.settings.saving : t.settings.saveButton}
              </button>

              {savedId === owner.id && (
                <span className="pb-1.5 text-xs font-medium text-emerald-400">
                  {t.settings.saved}
                </span>
              )}
            </div>
          ))}
        </div>

        <p className="mt-4 text-xs text-slate-500">{t.settings.envHint}</p>
      </section>

      {/* Categories Management (Add & Delete) */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h3 className="text-base font-semibold text-white">{t.settings.categoriesTitle}</h3>
        <p className="mt-1 text-xs text-slate-400">{t.settings.categoriesSubtitle}</p>

        {catError && (
          <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {catError}
          </div>
        )}

        <form
          onSubmit={(e) => void handleAddCategory(e)}
          className="mt-4 flex flex-wrap items-end gap-3"
        >
          <label className="min-w-44 flex-1 text-xs text-slate-400">
            {t.settings.categoryNameLabel}
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder={t.settings.categoryNamePlaceholder}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="w-32 text-xs text-slate-400">
            {t.settings.categoryTypeLabel}
            <select
              value={catType}
              onChange={(e) => setCatType(e.target.value as 'expense' | 'income')}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="expense">{t.transactions.expense}</option>
              <option value="income">{t.transactions.income}</option>
            </select>
          </label>

          <label className="w-36 text-xs text-slate-400">
            {t.settings.categoryBucketLabel}
            <select
              value={catBucket}
              onChange={(e) => setCatBucket(e.target.value as 'needs' | 'wants' | 'savings')}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="needs">{t.budgets.buckets.needs}</option>
              <option value="wants">{t.budgets.buckets.wants}</option>
              <option value="savings">{t.budgets.buckets.savings}</option>
            </select>
          </label>

          <label className="w-20 text-xs text-slate-400">
            {t.settings.categoryColorLabel}
            <input
              type="color"
              value={catColor}
              onChange={(e) => setCatColor(e.target.value)}
              className="mt-1 h-9 w-full cursor-pointer rounded-md border border-slate-700 bg-slate-950 p-1"
            />
          </label>

          <button
            type="submit"
            disabled={addingCat}
            className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {t.settings.addCategoryButton}
          </button>
        </form>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2"
            >
              <div className="flex items-center gap-2.5">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: cat.color }} />
                <div>
                  <p className="text-xs font-medium text-white">
                    {getCategoryDisplayName(cat, language)}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {cat.type === 'income' ? t.transactions.income : t.transactions.expense} •{' '}
                    {t.budgets.buckets[cat.bucket]}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteCategory(cat.id)}
                className="rounded px-2 py-1 text-[11px] text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
              >
                {t.settings.deleteCategoryButton}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Local Database Management */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h3 className="text-base font-semibold text-white">{t.settings.dataTitle}</h3>
        <p className="mt-1 text-xs text-slate-400">{t.settings.dataSubtitle}</p>

        {dataError && (
          <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {dataError}
          </div>
        )}
        {dataMessage && (
          <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            {dataMessage}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {!confirmClear ? (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => setConfirmClear(true)}
              className="rounded-md border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
            >
              {t.settings.clearButton}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleClearLedger()}
                className="rounded-md bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
              >
                {t.settings.confirmClearButton}
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setConfirmClear(false)}
                className="rounded-md border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
              >
                {t.settings.cancelButton}
              </button>
            </>
          )}

          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleSeedDemo()}
            className="rounded-md border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            {t.settings.seedButton}
          </button>

          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleExportBackup()}
            className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
          >
            {t.settings.exportBackupButton}
          </button>

          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleImportBackup()}
            className="rounded-md border border-sky-500/40 bg-sky-500/10 px-4 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20 disabled:opacity-50"
          >
            {t.settings.importBackupButton}
          </button>
        </div>
      </section>
    </div>
  );
}

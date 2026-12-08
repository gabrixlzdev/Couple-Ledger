/**
 * Household Settings & Local Database Management screen (Renderer layer).
 * Lets the couple rename partner/shared profiles, customize the shared split ratio,
 * clear fictitious demo data to start fresh, or reload demo data.
 */
import { useEffect, useState } from 'react';
import type { OwnerDto } from '../../preload/api.d.ts';
import { type Translations } from '../i18n/translations';

interface SettingsViewProps {
  readonly owners: readonly OwnerDto[];
  readonly t: Translations;
  readonly onFullRefresh: () => void;
}

export function SettingsView({ owners, t, onFullRefresh }: SettingsViewProps) {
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
        </div>
      </section>
    </div>
  );
}

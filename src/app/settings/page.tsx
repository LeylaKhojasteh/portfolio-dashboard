"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useTranslate } from "@/components/layout/locale-provider";
import { usePortfolio } from "@/components/layout/portfolio-provider";
import { useAccountIdentity } from "@/lib/use-account-identity";
import { Card, CardHeader } from "@/components/ui/card";

const field =
  "w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] text-ink outline-none focus:border-accent-line disabled:opacity-60";

function SettingsContent() {
  const t = useTranslate();
  const { identity, loading: identityLoading } = useAccountIdentity();
  const { portfolios, selectedId, rename, signOut } = usePortfolio();
  const selected = portfolios.find((item) => item.id === selectedId) ?? null;

  const [name, setName] = useState(selected?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(selected?.name ?? "");
    setMessage(null);
    setError(null);
  }, [selected?.id, selected?.name]);

  async function save() {
    if (!selected || busy) return;
    const value = name.trim();
    if (!value || value === selected.name) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    const ok = await rename(selected.id, value);
    setBusy(false);
    if (ok) setMessage(t("settings.saved"));
    else setError(t("settings.renameError"));
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card>
        <CardHeader title={t("settings.account")} divided />
        <div className="flex flex-col gap-3 px-4 py-3">
          <div>
            <p className="eyebrow">{t("settings.email")}</p>
            <p className="mt-1 truncate text-[12px] text-ink">{identity?.email ?? (identityLoading ? "…" : "—")}</p>
          </div>
          <div>
            <p className="eyebrow">{t("settings.userId")}</p>
            <p className="numeric mt-1 break-all text-[11px] text-ink-muted">
              {identity?.authUserId ?? (identityLoading ? "…" : "—")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="self-start rounded-md border border-line px-3 py-1.5 text-[11.5px] font-semibold text-ink-muted transition-colors hover:text-ink"
          >
            {t("settings.signOut")}
          </button>
        </div>
      </Card>

      <Card>
        <CardHeader title={t("settings.portfolio")} divided />
        <div className="flex flex-col gap-3 px-4 py-3">
          {selected ? (
            <>
              <p className="text-[11px] text-ink-muted">
                {t("settings.selected")}: <span className="font-medium text-ink">{selected.name}</span>
              </p>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] font-medium text-ink-muted">{t("settings.rename")}</span>
                <div className="flex gap-2">
                  <input className={field} value={name} onChange={(e) => setName(e.target.value)} disabled={busy} />
                  <button
                    type="button"
                    onClick={save}
                    disabled={busy || !name.trim() || name.trim() === selected.name}
                    className="rounded-md border border-accent-line bg-accent-soft px-3 py-1.5 text-[11.5px] font-semibold text-accent-deep disabled:opacity-50"
                  >
                    {t("settings.save")}
                  </button>
                </div>
              </label>
              {message ? <p className="text-[11px] text-accent-deep">{message}</p> : null}
              {error ? <p className="text-[11px] text-negative">{error}</p> : null}
            </>
          ) : (
            <p className="text-[11px] text-ink-muted">{t("settings.noPortfolio")}</p>
          )}
        </div>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <DashboardShell>
      <SettingsContent />
    </DashboardShell>
  );
}

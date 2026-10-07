"use client";

import { useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import { usePortfolio } from "@/components/layout/portfolio-provider";
import { useTranslate } from "@/components/layout/locale-provider";
import { cx } from "@/lib/cx";

/**
 * Portfolio picker: lists the user's own portfolios, selects one, and creates or
 * renames. Ownership of the selection is re-verified on the server for every
 * request, so this control is a convenience, not a security boundary.
 */
export function PortfolioSwitcher({ className }: { className?: string }) {
  const t = useTranslate();
  const { portfolios, selectedId, loading, error, errorKind, select, create, rename, refresh } =
    usePortfolio();
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [renameName, setRenameName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const selected = portfolios.find((item) => item.id === selectedId) ?? null;
  const failed = errorKind === "http" || errorKind === "not_configured";

  const triggerLabel = loading
    ? t("auth.loading")
    : errorKind === "not_configured"
      ? t("auth.notConfigured")
      : failed
        ? t("portfolio.loadError")
        : selected?.name ?? t("portfolio.createFirst");

  async function handleCreate() {
    const name = newName.trim();
    if (!name || busy) return;
    setBusy(true);
    setMessage(null);
    const created = await create(name);
    setBusy(false);
    if (created) {
      setNewName("");
      setOpen(false);
    } else {
      setMessage(t("portfolio.createError"));
    }
  }

  async function handleRename() {
    const name = renameName.trim();
    if (!selected || !name || busy) return;
    setBusy(true);
    setMessage(null);
    const okResult = await rename(selected.id, name);
    setBusy(false);
    if (!okResult) setMessage(t("portfolio.renameError"));
  }

  return (
    <div className={cx("relative", className)}>
      <button
        type="button"
        onClick={() => {
          setRenameName(selected?.name ?? "");
          setMessage(null);
          setOpen((value) => !value);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex h-8 max-w-[190px] cursor-pointer items-center gap-2 rounded-md border border-line bg-surface px-2.5 text-[11.5px] font-semibold text-ink transition-colors hover:bg-surface-sunken"
      >
        <span className="truncate">{triggerLabel}</span>
        <ChevronDown className={cx("size-3.5 shrink-0 text-ink-muted transition-transform", open && "rotate-180")} strokeWidth={2} />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label={t("portfolio.select")}
          className="absolute top-full start-0 z-50 mt-1 w-[248px] rounded-md border border-line bg-surface p-2 shadow-pop"
        >
          {!failed && !loading && portfolios.length === 0 ? (
            <p className="mb-2 text-[11px] text-ink-muted">{t("portfolio.empty")}</p>
          ) : null}

          {failed || portfolios.length === 0 ? null : (
            <ul className="mb-2 max-h-48 overflow-y-auto">
              {portfolios.map((item) => {
                const isSelected = item.id === selectedId;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        select(item.id);
                        setOpen(false);
                      }}
                      className={cx(
                        "flex w-full items-center gap-2 rounded px-2 py-1.5 text-start text-[11.5px] transition-colors",
                        isSelected
                          ? "bg-accent-deep font-semibold text-canvas"
                          : "font-medium text-ink-muted hover:bg-accent-soft/60 hover:text-accent-deep",
                      )}
                    >
                      <Check className={cx("size-3 shrink-0", isSelected ? "opacity-100" : "opacity-0")} strokeWidth={2.4} aria-hidden />
                      <span className="flex-1 truncate">{item.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {failed ? (
            <div className="flex flex-col gap-2 border-t border-line-soft pt-2">
              <p className="text-[11px] text-negative">
                {errorKind === "not_configured" ? t("auth.notConfigured") : error ?? t("portfolio.loadError")}
              </p>
              <button
                type="button"
                onClick={() => void refresh()}
                className="self-start rounded border border-line bg-surface-sunken px-2 py-1 text-[10.5px] font-semibold text-ink"
              >
                {t("portfolio.retry")}
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-1.5 border-t border-line-soft pt-2">
                <input
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder={t("portfolio.namePlaceholder")}
                  className="min-w-0 flex-1 rounded border border-line bg-surface-sunken px-2 py-1 text-[11px] text-ink outline-none focus:border-accent-line"
                />
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={busy || !newName.trim()}
                  aria-label={t("portfolio.create")}
                  className="flex size-6 shrink-0 items-center justify-center rounded border border-accent-line bg-accent-soft text-accent-deep disabled:opacity-50"
                >
                  <Plus className="size-3" strokeWidth={2.4} />
                </button>
              </div>

              {selected ? (
                <div className="mt-2 border-t border-line-soft pt-2">
                  <p className="mb-1 text-[9.5px] font-semibold tracking-wide text-ink-faint uppercase">
                    {t("portfolio.rename")}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <input
                      value={renameName}
                      onChange={(event) => setRenameName(event.target.value)}
                      className="min-w-0 flex-1 rounded border border-line bg-surface-sunken px-2 py-1 text-[11px] text-ink outline-none focus:border-accent-line"
                    />
                    <button
                      type="button"
                      onClick={handleRename}
                      disabled={busy || !renameName.trim() || renameName.trim() === selected.name}
                      className="rounded border border-line bg-surface-sunken px-2 py-1 text-[10.5px] font-semibold text-ink disabled:opacity-50"
                    >
                      {t("portfolio.rename")}
                    </button>
                  </div>
                </div>
              ) : null}

              {message ? <p className="mt-2 text-[10.5px] text-negative">{message}</p> : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

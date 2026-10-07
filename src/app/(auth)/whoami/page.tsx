"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthCard, AuthMessage } from "@/components/auth/auth-card";
import { useTranslate } from "@/components/layout/locale-provider";

interface WhoAmI {
  authUserId: string;
  email: string | null;
  appUserId: number | null;
}

/** Shows the current verified Supabase identity so the owner can confirm it. */
export default function WhoAmIPage() {
  const t = useTranslate();
  const [state, setState] = useState<"loading" | "unauth" | "error" | "ready">("loading");
  const [data, setData] = useState<WhoAmI | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/whoami", { cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          setState("unauth");
          return;
        }
        if (!res.ok) {
          setState("error");
          return;
        }
        const json = (await res.json()) as { data: WhoAmI };
        if (cancelled) return;
        setData(json.data);
        setState("ready");
      })
      .catch(() => {
        if (!cancelled) setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AuthCard
      title={t("auth.signedInAs")}
      subtitle={t("auth.accountCheck")}
      footer={
        <Link href="/" className="font-medium text-ink underline-offset-2 hover:underline">
          {t("nav.overview")}
        </Link>
      }
    >
      {state === "loading" ? <AuthMessage tone="info">{t("auth.loading")}</AuthMessage> : null}
      {state === "unauth" ? <AuthMessage tone="error">{t("auth.notSignedIn")}</AuthMessage> : null}
      {state === "error" ? <AuthMessage tone="error">{t("auth.genericError")}</AuthMessage> : null}
      {state === "ready" && data ? (
        <div className="flex flex-col gap-3">
          <div>
            <p className="text-[10.5px] font-medium tracking-wide text-ink-muted">{t("auth.currentUserId")}</p>
            <p className="numeric break-all rounded border border-line bg-surface-sunken px-2 py-1.5 text-[12px] text-ink">
              {data.authUserId}
            </p>
          </div>
          <div>
            <p className="text-[10.5px] font-medium tracking-wide text-ink-muted">{t("auth.email")}</p>
            <p className="break-all text-[12px] text-ink">{data.email ?? "—"}</p>
          </div>
          <div>
            <p className="text-[10.5px] font-medium tracking-wide text-ink-muted">{t("auth.appUserId")}</p>
            <p className="numeric text-[12px] text-ink">{data.appUserId ?? "—"}</p>
          </div>
        </div>
      ) : null}
    </AuthCard>
  );
}

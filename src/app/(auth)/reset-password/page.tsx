"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthCard, AuthInput, AuthButton, AuthMessage } from "@/components/auth/auth-card";
import { useTranslate } from "@/components/layout/locale-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const t = useTranslate();
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [configError, setConfigError] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Building the client can throw synchronously when Auth is misconfigured;
    // catch it so the page shows a clear state instead of crashing or hanging.
    try {
      const supabase = createSupabaseBrowserClient();
      supabase.auth
        .getUser()
        .then((result: { data: { user: unknown } }) => {
          if (cancelled) return;
          setHasSession(Boolean(result.data.user));
          setChecking(false);
        })
        .catch(() => {
          if (!cancelled) {
            setHasSession(false);
            setChecking(false);
          }
        });
    } catch {
      if (!cancelled) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setConfigError(true);
        setChecking(false);
      }
    }
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (password !== confirm) {
      setError(t("auth.passwordsMismatch"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(t("auth.invalidLink"));
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError(t("auth.genericError"));
    } finally {
      setBusy(false);
    }
  }

  if (checking) {
    return (
      <AuthCard title={t("auth.resetTitle")} subtitle={t("auth.resetSubtitle")}>
        <AuthMessage tone="info">{t("auth.loading")}</AuthMessage>
      </AuthCard>
    );
  }

  if (configError) {
    return (
      <AuthCard title={t("auth.resetTitle")} subtitle={t("auth.resetSubtitle")}>
        <AuthMessage tone="error">{t("auth.notConfigured")}</AuthMessage>
      </AuthCard>
    );
  }

  if (!hasSession) {
    return (
      <AuthCard
        title={t("auth.resetTitle")}
        subtitle={t("auth.resetSubtitle")}
        footer={
          <Link href="/forgot-password" className="font-medium text-ink underline-offset-2 hover:underline">
            {t("auth.forgot")}
          </Link>
        }
      >
        <AuthMessage tone="error">{t("auth.invalidLink")}</AuthMessage>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("auth.resetTitle")} subtitle={t("auth.resetSubtitle")}>
      {error ? <AuthMessage tone="error">{error}</AuthMessage> : null}
      <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
        <AuthInput
          label={t("auth.password")}
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={busy}
        />
        <AuthInput
          label={t("auth.confirmPassword")}
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          disabled={busy}
        />
        <AuthButton type="submit" disabled={busy}>
          {busy ? t("auth.loading") : t("auth.updatePassword")}
        </AuthButton>
      </form>
    </AuthCard>
  );
}

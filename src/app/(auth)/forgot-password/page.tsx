"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthCard, AuthInput, AuthButton, AuthMessage } from "@/components/auth/auth-card";
import { useTranslate } from "@/components/layout/locale-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AUTH_NETWORK_ERROR, authErrorText } from "@/lib/auth/auth-error-text";

export default function ForgotPasswordPage() {
  const t = useTranslate();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFailed(false);
    setErrorText(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      // An error here is transport/rate-limit/config, never account existence
      // (Supabase returns no error for unknown emails). Do not claim success.
      if (error) {
        setErrorText(authErrorText(error, t("auth.genericError")));
        setFailed(true);
        return;
      }
      setSent(true);
    } catch {
      setErrorText(AUTH_NETWORK_ERROR);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title={t("auth.forgotTitle")}
      subtitle={t("auth.forgotSubtitle")}
      footer={
        <Link href="/login" className="font-medium text-ink underline-offset-2 hover:underline">
          {t("auth.backToLogin")}
        </Link>
      }
    >
      {sent ? (
        <AuthMessage tone="info">{t("auth.resetSent")}</AuthMessage>
      ) : (
        <>
          {failed ? (
            <AuthMessage tone="error">{errorText ?? t("auth.genericError")}</AuthMessage>
          ) : null}
          <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
            <AuthInput
              label={t("auth.email")}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={busy}
            />
            <AuthButton type="submit" disabled={busy || !isSupabaseConfigured()}>
              {busy ? t("auth.loading") : t("auth.sendReset")}
            </AuthButton>
          </form>
        </>
      )}
    </AuthCard>
  );
}

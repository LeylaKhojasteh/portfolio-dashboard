"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthCard, AuthInput, AuthButton, AuthMessage } from "@/components/auth/auth-card";
import { useTranslate } from "@/components/layout/locale-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AUTH_NETWORK_ERROR, authErrorText } from "@/lib/auth/auth-error-text";

export default function RegisterPage() {
  const t = useTranslate();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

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
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/` },
      });
      if (signUpError) {
        setError(authErrorText(signUpError, t("auth.genericError")));
        return;
      }
      // With email confirmation enabled there is no session yet.
      if (data.session) {
        router.replace("/");
        router.refresh();
        return;
      }
      setDone(true);
    } catch {
      setError(isSupabaseConfigured() ? AUTH_NETWORK_ERROR : t("auth.notConfigured"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title={t("auth.signUpTitle")}
      subtitle={t("auth.signUpSubtitle")}
      footer={
        <span>
          {t("auth.haveAccount")}{" "}
          <Link href="/login" className="font-medium text-ink underline-offset-2 hover:underline">
            {t("auth.signIn")}
          </Link>
        </span>
      }
    >
      {done ? (
        <AuthMessage tone="info">{t("auth.checkEmail")}</AuthMessage>
      ) : (
        <>
          {error ? <AuthMessage tone="error">{error}</AuthMessage> : null}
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
              {busy ? t("auth.loading") : t("auth.signUp")}
            </AuthButton>
          </form>
        </>
      )}
    </AuthCard>
  );
}

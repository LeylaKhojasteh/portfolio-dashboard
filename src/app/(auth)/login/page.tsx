"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthCard, AuthInput, AuthButton, AuthMessage } from "@/components/auth/auth-card";
import { useTranslate } from "@/components/layout/locale-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AUTH_NETWORK_ERROR, authErrorText } from "@/lib/auth/auth-error-text";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";

export default function LoginPage() {
  const t = useTranslate();
  const router = useRouter();
  const [next, setNext] = useState("/");
  const [notice, setNotice] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNext(safeRedirectPath(params.get("next"), "/"));
    const code = params.get("error");
    if (code === "invalid_link") setNotice(t("auth.invalidLink"));
    if (code === "not_configured") setNotice(t("auth.notConfigured"));
  }, [t]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        setError(authErrorText(signInError, t("auth.genericError")));
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setError(isSupabaseConfigured() ? AUTH_NETWORK_ERROR : t("auth.notConfigured"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title={t("auth.signInTitle")}
      subtitle={t("auth.signInSubtitle")}
      footer={
        <div className="flex flex-col gap-1">
          <span>
            {t("auth.noAccount")}{" "}
            <Link href="/register" className="font-medium text-ink underline-offset-2 hover:underline">
              {t("auth.register")}
            </Link>
          </span>
          <Link href="/forgot-password" className="text-ink-muted underline-offset-2 hover:underline">
            {t("auth.forgot")}
          </Link>
        </div>
      }
    >
      {notice ? <AuthMessage tone="info">{notice}</AuthMessage> : null}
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
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={busy}
        />
        <AuthButton type="submit" disabled={busy}>
          {busy ? t("auth.loading") : t("auth.signIn")}
        </AuthButton>
      </form>
    </AuthCard>
  );
}

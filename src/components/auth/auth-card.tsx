import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

/** Centered auth surface reusing the dashboard's visual language. */
export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-sm">
        <Card className="gap-0 p-6">
          <p className="eyebrow">{subtitle}</p>
          <h1 className="mt-1 text-[1.35rem] leading-tight font-semibold tracking-tight text-ink">
            {title}
          </h1>
          <div className="mt-5 flex flex-col gap-3">{children}</div>
        </Card>
        {footer ? <div className="mt-4 text-center text-[11.5px] text-ink-muted">{footer}</div> : null}
      </div>
    </main>
  );
}

export function AuthInput({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10.5px] font-medium tracking-wide text-ink-muted">{label}</span>
      <input
        {...props}
        className="w-full rounded-md border border-line bg-surface px-3 py-2 text-[13px] text-ink outline-none transition focus:border-accent-line focus:ring-2 focus:ring-accent-soft disabled:opacity-60"
      />
    </label>
  );
}

export function AuthButton({
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="inline-flex w-full items-center justify-center rounded-md border border-accent-line bg-accent-soft px-3 py-2 text-[13px] font-semibold text-accent-deep transition-[transform,opacity] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function AuthMessage({ tone, children }: { tone: "error" | "info"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "rounded-md border border-negative-line bg-negative-soft px-3 py-2 text-[11.5px] text-negative"
          : "rounded-md border border-line bg-surface-sunken px-3 py-2 text-[11.5px] text-ink-muted"
      }
    >
      {children}
    </p>
  );
}

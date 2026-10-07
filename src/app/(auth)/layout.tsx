import type { ReactNode } from "react";
import { LocaleProvider } from "@/components/layout/locale-provider";

/** Auth pages are outside the dashboard shell but still need locale + dir. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <LocaleProvider>{children}</LocaleProvider>;
}

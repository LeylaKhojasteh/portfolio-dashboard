import { ensureOk } from "@/lib/api-client/error";

export interface PortfolioOption {
  id: number;
  name: string;
  assetCount: number;
  createdAt: string;
}

async function readData<T>(res: Response): Promise<T> {
  await ensureOk(res);
  const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: T } | null;
  if (!json || json.ok !== true) {
    throw new Error("Request failed");
  }
  return json.data as T;
}

export async function getPortfolios(): Promise<PortfolioOption[]> {
  const res = await fetch("/api/portfolios", { cache: "no-store" });
  return readData<PortfolioOption[]>(res);
}

export async function createPortfolio(name: string): Promise<PortfolioOption> {
  const res = await fetch("/api/portfolios", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
    cache: "no-store",
  });
  return readData<PortfolioOption>(res);
}

export async function renamePortfolio(id: number, name: string): Promise<PortfolioOption> {
  const res = await fetch(`/api/portfolios/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
    cache: "no-store",
  });
  return readData<PortfolioOption>(res);
}

import { prisma } from "@/lib/prisma";
import { normalizePortfolioName } from "@/lib/auth/validation";

export { normalizePortfolioName };

export interface PortfolioListItem {
  id: number;
  name: string;
  assetCount: number;
  createdAt: string;
}

export async function listPortfolios(userId: number): Promise<PortfolioListItem[]> {
  const rows = await prisma.portfolios.findMany({
    where: { owner_id: userId },
    orderBy: { created_at: "asc" },
    select: { id: true, name: true, created_at: true, _count: { select: { assets: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    assetCount: row._count.assets,
    createdAt: row.created_at.toISOString(),
  }));
}

export async function createPortfolio(userId: number, rawName: unknown): Promise<PortfolioListItem> {
  const name = normalizePortfolioName(rawName);
  const row = await prisma.portfolios.create({
    data: { name, owner_id: userId },
    select: { id: true, name: true, created_at: true },
  });
  return { id: row.id, name: row.name, assetCount: 0, createdAt: row.created_at.toISOString() };
}

/** Renames only the caller's own portfolio. Returns null when not owned. */
export async function renamePortfolio(
  userId: number,
  portfolioId: number,
  rawName: unknown,
): Promise<PortfolioListItem | null> {
  const name = normalizePortfolioName(rawName);
  const result = await prisma.portfolios.updateMany({
    where: { id: portfolioId, owner_id: userId },
    data: { name },
  });
  if (result.count === 0) return null;
  return { id: portfolioId, name, assetCount: 0, createdAt: "" };
}

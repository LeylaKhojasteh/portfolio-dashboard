import { prisma } from "@/lib/prisma";
import { ApiError, notFoundError } from "@/lib/api/errors";
import { getAuthUser, type AuthUser } from "@/lib/auth/session";
import { ensureAppUser } from "@/lib/auth/app-user";
import { parsePortfolioId } from "@/lib/auth/validation";

export { parsePortfolioId };

export interface RequestContext {
  authUser: AuthUser;
  /** Application user id (private.users.id). */
  userId: number;
  /** The requested portfolio, already proven to belong to `userId`. */
  portfolioId: number;
}

/** Verified Supabase user + the matching application user row. Throws 401. */
export async function requireUser(): Promise<{ authUser: AuthUser; userId: number }> {
  const authUser = await getAuthUser();
  if (!authUser) throw new ApiError(401, "Authentication required");
  const { id } = await ensureAppUser(authUser);
  return { authUser, userId: id };
}

/**
 * Throws 404 when the portfolio does not exist OR is not owned by `userId`, so
 * another user's portfolio id is indistinguishable from a missing one.
 */
export async function assertPortfolioOwned(userId: number, portfolioId: number): Promise<void> {
  const portfolio = await prisma.portfolios.findFirst({
    where: { id: portfolioId, owner_id: userId },
    select: { id: true },
  });
  if (!portfolio) throw notFoundError("Portfolio not found");
}

/** Full context for a private request: verified user + proven portfolio. */
export async function requirePortfolioContext(
  rawPortfolioId: string | null | undefined,
): Promise<RequestContext> {
  const { authUser, userId } = await requireUser();
  const portfolioId = parsePortfolioId(rawPortfolioId);
  await assertPortfolioOwned(userId, portfolioId);
  return { authUser, userId, portfolioId };
}

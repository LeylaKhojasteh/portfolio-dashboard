import { authErrorResponse } from "@/lib/api/error-response";
import {
  requirePortfolioContext,
  requireUser,
  type RequestContext,
} from "@/lib/auth/ownership";

/**
 * Wraps a private route that operates on one portfolio. Proves the user and the
 * portfolio ownership before the handler runs; the handler receives a context
 * whose ids come only from the verified session.
 */
export async function withPortfolio(
  request: Request,
  handler: (context: RequestContext) => Promise<Response>,
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const context = await requirePortfolioContext(url.searchParams.get("portfolioId"));
    return await handler(context);
  } catch (error) {
    return authErrorResponse(error);
  }
}

/** Wraps a private route that only needs an authenticated app user. */
export async function withUser(
  handler: (context: { userId: number }) => Promise<Response>,
): Promise<Response> {
  try {
    const { userId } = await requireUser();
    return await handler({ userId });
  } catch (error) {
    return authErrorResponse(error);
  }
}

import { getAuthUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/api/response";
import { authErrorResponse } from "@/lib/api/error-response";

/**
 * Authenticated account check. Returns the CURRENT user as verified by the
 * server-side Supabase session (`auth.getUser()`), never from email or any
 * stored mapping. No tokens or cookies are exposed.
 */
export async function GET() {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return Response.json(
        { ok: false, message: "Authentication required" },
        { status: 401, headers: { "Cache-Control": "private, no-store, max-age=0" } },
      );
    }

    const appUser = await prisma.users.findUnique({
      where: { auth_user_id: authUser.authUserId },
      select: { id: true },
    });

    return ok({
      // The verified Supabase identity for the current session.
      authUserId: authUser.authUserId,
      email: authUser.email,
      // Application profile linked to this identity, or null if not provisioned.
      appUserId: appUser?.id ?? null,
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}

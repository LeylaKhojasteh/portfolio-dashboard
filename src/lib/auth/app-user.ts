import { prisma } from "@/lib/prisma";
import { EmailConflictError, UnauthenticatedError } from "@/lib/auth/errors";
import { decideProvisioning } from "@/lib/auth/provisioning";
import type { AuthUser } from "@/lib/auth/session";

/**
 * Resolves the application `users` row for a verified Supabase identity.
 *
 * Idempotent and race-safe. On a unique violation (P2002) it returns the row
 * only when a fresh lookup by the SAME `auth_user_id` finds it; otherwise it
 * raises an error instead of returning null or a fabricated success.
 */
export async function ensureAppUser(authUser: AuthUser): Promise<{ id: number }> {
  const byAuthId = await prisma.users.findUnique({
    where: { auth_user_id: authUser.authUserId },
    select: { id: true },
  });

  // The verified auth id is the primary link. An existing link is conclusive,
  // so the email lookup (and its extra round trip) is skipped entirely.
  const byEmail =
    byAuthId === null && authUser.email
      ? await prisma.users.findUnique({
          where: { email: authUser.email },
          select: { id: true, auth_user_id: true },
        })
      : null;

  const decision = decideProvisioning(authUser.authUserId, authUser.email, {
    byAuthId,
    byEmail: byEmail ? { id: byEmail.id, authUserId: byEmail.auth_user_id } : null,
  });

  if (decision === "reuse") return byAuthId as { id: number };
  if (decision === "no-email") {
    throw new UnauthenticatedError("The authenticated account has no email address");
  }
  if (decision === "conflict") throw new EmailConflictError();

  try {
    return await prisma.users.create({
      data: { auth_user_id: authUser.authUserId, email: authUser.email as string },
      select: { id: true },
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      const raced = await prisma.users.findUnique({
        where: { auth_user_id: authUser.authUserId },
        select: { id: true },
      });
      if (raced) return raced;
      // A different unique constraint collided and we could not resolve it as
      // the same identity: surface the conflict, do not return success.
      throw new EmailConflictError();
    }
    throw error;
  }
}

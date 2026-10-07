/**
 * Pure provisioning decision for mapping a verified Supabase identity to the
 * application `users` row. Kept free of Prisma so it can be tested directly.
 *
 * Rules:
 *  - Identity maps ONLY by the verified Supabase id.
 *  - An existing row with the same email but a different/absent auth link is a
 *    conflict: it is never claimed by email or "first signup".
 *  - A missing email cannot create a profile.
 */
export type ProvisioningDecision = "reuse" | "create" | "conflict" | "no-email";

export interface ExistingLinks {
  byAuthId: { id: number } | null;
  byEmail: { id: number; authUserId: string | null } | null;
}

export function decideProvisioning(
  authUserId: string,
  email: string | null,
  existing: ExistingLinks,
): ProvisioningDecision {
  if (existing.byAuthId) return "reuse";
  if (!email) return "no-email";
  if (existing.byEmail && existing.byEmail.authUserId !== authUserId) return "conflict";
  return "create";
}

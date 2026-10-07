-- Stage 2 / 0003 — Link application users to Supabase Auth identity.
--
-- NON-DESTRUCTIVE: adds a nullable unique UUID column and relaxes one NOT NULL.
-- No DROP, no DELETE, no data rewrite. Existing rows stay valid.
--
-- PRECONDITION: 0001 must be applied (public."users" must exist).
-- DO NOT APPLY without explicit user approval.

-- Supabase Auth user id (auth.users.id). Nullable until a user is linked.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "auth_user_id" UUID;
CREATE UNIQUE INDEX IF NOT EXISTS "users_auth_user_id_key" ON "users"("auth_user_id");

-- Supabase Auth owns the password; app rows created via Auth have no hash.
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;

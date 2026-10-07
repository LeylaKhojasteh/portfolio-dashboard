import test from "node:test";
import assert from "node:assert/strict";

import { parsePortfolioId, normalizePortfolioName } from "./auth/validation.ts";
import { safeRedirectPath } from "./auth/safe-redirect.ts";
import { authErrorResponse } from "./api/error-response.ts";
import { ApiError } from "./api/errors.ts";
import { AuthConfigError, EmailConflictError } from "./auth/errors.ts";
import { decideProvisioning } from "./auth/provisioning.ts";

function statusOf(fn) {
  try {
    fn();
  } catch (error) {
    return error.status;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Redirect safety (no open redirect)
// ---------------------------------------------------------------------------

test("redirect: only internal paths are allowed", () => {
  assert.equal(safeRedirectPath("/assets?x=1"), "/assets?x=1");
  assert.equal(safeRedirectPath("/"), "/");
  assert.equal(safeRedirectPath(null), "/");
  assert.equal(safeRedirectPath(undefined, "/login"), "/login");
});

test("redirect: absolute, protocol-relative and scheme URLs are rejected", () => {
  assert.equal(safeRedirectPath("https://evil.com"), "/");
  assert.equal(safeRedirectPath("//evil.com"), "/");
  assert.equal(safeRedirectPath("/\\evil.com"), "/");
  assert.equal(safeRedirectPath("javascript:alert(1)"), "/");
  assert.equal(safeRedirectPath("http://evil.com/x"), "/");
});

// ---------------------------------------------------------------------------
// Portfolio id is a selection, never ownership
// ---------------------------------------------------------------------------

test("portfolioId: a positive integer is accepted as a selection", () => {
  assert.equal(parsePortfolioId("5"), 5);
  assert.equal(parsePortfolioId("1000000"), 1000000);
});

test("portfolioId: missing or invalid input is a 400", () => {
  for (const raw of [null, undefined, "", "abc", "0", "-3", "1.5", " "]) {
    assert.equal(statusOf(() => parsePortfolioId(raw)), 400, `input ${JSON.stringify(raw)}`);
  }
});

// ---------------------------------------------------------------------------
// Portfolio name validation
// ---------------------------------------------------------------------------

test("portfolio name: trimmed and bounded", () => {
  assert.equal(normalizePortfolioName("  My Portfolio "), "My Portfolio");
  assert.equal(statusOf(() => normalizePortfolioName("")), 400);
  assert.equal(statusOf(() => normalizePortfolioName("   ")), 400);
  assert.equal(statusOf(() => normalizePortfolioName("x".repeat(101))), 400);
  assert.equal(statusOf(() => normalizePortfolioName(123)), 400);
});

// ---------------------------------------------------------------------------
// Error mapping: config errors never grant access
// ---------------------------------------------------------------------------

test("guard mapping: status codes are explicit and safe", async () => {
  assert.equal(authErrorResponse(new ApiError(401, "Authentication required")).status, 401);
  assert.equal(authErrorResponse(new ApiError(404, "Portfolio not found")).status, 404);
  assert.equal(authErrorResponse(new ApiError(400, "Invalid portfolioId")).status, 400);
  assert.equal(authErrorResponse(new AuthConfigError()).status, 500);
  assert.equal(authErrorResponse(new EmailConflictError()).status, 409);
  assert.equal(authErrorResponse(new Error("boom")).status, 500);
});

// ---------------------------------------------------------------------------
// Provisioning decision (identity mapping)
// ---------------------------------------------------------------------------

const AUTH_A = "11111111-1111-1111-1111-111111111111";
const AUTH_B = "22222222-2222-2222-2222-222222222222";

test("provisioning: an existing link is reused (idempotent)", () => {
  assert.equal(
    decideProvisioning(AUTH_A, "a@x.com", { byAuthId: { id: 7 }, byEmail: null }),
    "reuse",
  );
});

test("provisioning: a new identity creates a profile", () => {
  assert.equal(
    decideProvisioning(AUTH_A, "a@x.com", { byAuthId: null, byEmail: null }),
    "create",
  );
});

test("provisioning: an email owned by another identity is a conflict, never claimed", () => {
  assert.equal(
    decideProvisioning(AUTH_A, "shared@x.com", {
      byAuthId: null,
      byEmail: { id: 3, authUserId: AUTH_B },
    }),
    "conflict",
  );
  // A legacy row with no link is still a conflict (email alone is not proof).
  assert.equal(
    decideProvisioning(AUTH_A, "legacy@x.com", {
      byAuthId: null,
      byEmail: { id: 4, authUserId: null },
    }),
    "conflict",
  );
});

test("provisioning: a missing email cannot create a profile", () => {
  assert.equal(decideProvisioning(AUTH_A, null, { byAuthId: null, byEmail: null }), "no-email");
});

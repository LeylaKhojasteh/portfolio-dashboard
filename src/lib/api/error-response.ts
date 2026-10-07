import { ApiError } from "./errors.ts";
import { AuthConfigError, EmailConflictError } from "../auth/errors.ts";

/**
 * Maps auth/ownership errors to responses. Pure (no server imports) so it can be
 * unit tested. A configuration error never grants access — it is a 500.
 */
export function authErrorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return Response.json({ ok: false, message: error.message }, { status: error.status });
  }
  if (error instanceof AuthConfigError) {
    return Response.json({ ok: false, message: "Authentication is not configured" }, { status: 500 });
  }
  if (error instanceof EmailConflictError) {
    return Response.json({ ok: false, message: error.message }, { status: 409 });
  }
  // Unexpected failure: log server-side so it is diagnosable, but return a safe
  // message to the client (never leak internals).
  const detail = error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ""}` : String(error);
  console.error("[api] unhandled error\n" + detail);
  return Response.json({ ok: false, message: "Internal server error" }, { status: 500 });
}

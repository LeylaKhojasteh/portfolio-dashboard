/** Typed auth failures so API handlers can map them to status codes. */

/** Supabase Auth environment is missing — a server config error, not a user error. */
export class AuthConfigError extends Error {
  constructor(message = "Authentication is not configured") {
    super(message);
    this.name = "AuthConfigError";
  }
}

/** No valid session. Maps to 401. */
export class UnauthenticatedError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthenticatedError";
  }
}

/**
 * An app user row already uses this email but is not linked to the signing-in
 * Supabase identity. Never auto-claimed; an administrator must link it.
 */
export class EmailConflictError extends Error {
  constructor(message = "This email is already linked to another account") {
    super(message);
    this.name = "EmailConflictError";
  }
}

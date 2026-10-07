import { badRequest } from "../api/errors.ts";

/**
 * Pure request-input validation, kept free of server imports so it can be unit
 * tested directly.
 */

/**
 * Parses a portfolio id from untrusted input. The id is only a SELECTION; the
 * browser never supplies the owner. Throws 400 for missing/invalid values.
 */
export function parsePortfolioId(raw: string | null | undefined): number {
  if (raw === null || raw === undefined || raw === "") {
    throw badRequest("portfolioId is required");
  }
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw badRequest("Invalid portfolioId");
  }
  return id;
}

/** Validates and normalises a portfolio name. */
export function normalizePortfolioName(raw: unknown): string {
  if (typeof raw !== "string") throw badRequest("Invalid portfolio name");
  const name = raw.trim();
  if (name.length < 1 || name.length > 100) {
    throw badRequest("Portfolio name must be 1-100 characters");
  }
  return name;
}

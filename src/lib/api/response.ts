/**
 * Private API responses must never be cached by a shared cache, so user data
 * can never leak between users through a CDN or proxy.
 */
const PRIVATE_HEADERS = { "Cache-Control": "private, no-store, max-age=0" } as const;

export function ok<T>(data: T, status = 200): Response {
  return Response.json({ ok: true, data }, { status, headers: PRIVATE_HEADERS });
}

export function fail(message: string, status = 400): Response {
  return Response.json({ ok: false, message }, { status, headers: PRIVATE_HEADERS });
}

export function notFound(message = "Not found"): Response {
  return Response.json({ ok: false, message }, { status: 404, headers: PRIVATE_HEADERS });
}

export function serverError(message = "Internal server error"): Response {
  return Response.json({ ok: false, message }, { status: 500, headers: PRIVATE_HEADERS });
}

/** Public, cacheable response (e.g. shared market indicators). */
export function publicOk<T>(data: T, status = 200): Response {
  return Response.json({ ok: true, data }, { status });
}

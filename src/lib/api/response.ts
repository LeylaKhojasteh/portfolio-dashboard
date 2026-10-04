export function ok<T>(data: T, status = 200): Response {
  return Response.json({ ok: true, data }, { status });
}

export function fail(message: string, status = 400): Response {
  return Response.json({ ok: false, message }, { status });
}

export function notFound(message = "Not found"): Response {
  return Response.json({ ok: false, message }, { status: 404 });
}

export function serverError(message = "Internal server error"): Response {
  return Response.json({ ok: false, message }, { status: 500 });
}

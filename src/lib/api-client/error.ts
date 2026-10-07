export type ApiClientErrorKind = "unauthorized" | "not_configured" | "not_found" | "http" | "network";

/** Typed client error so the UI can distinguish auth/config/HTTP failures. */
export class ApiClientError extends Error {
  constructor(
    public kind: ApiClientErrorKind,
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

/** Maps a failed response to a typed error. 401 -> login, 500 config -> message. */
export async function ensureOk(res: Response): Promise<void> {
  if (res.ok) return;
  let message = res.statusText || "Request failed";
  try {
    const body = (await res.clone().json()) as { message?: string };
    if (body?.message) message = body.message;
  } catch {
    // keep the status text
  }
  if (res.status === 401) throw new ApiClientError("unauthorized", 401, message);
  if (res.status === 500 && /not configured/i.test(message)) {
    throw new ApiClientError("not_configured", 500, message);
  }
  if (res.status === 404) throw new ApiClientError("not_found", 404, message);
  throw new ApiClientError("http", res.status, message);
}

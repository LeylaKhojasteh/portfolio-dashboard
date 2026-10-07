export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function badRequest(message = "Bad request") {
  return new ApiError(400, message);
}

export function notFoundError(message = "Not found") {
  return new ApiError(404, message);
}

export function conflict(message = "Conflict") {
  return new ApiError(409, message);
}

export function internalError(message = "Internal server error") {
  return new ApiError(500, message);
}

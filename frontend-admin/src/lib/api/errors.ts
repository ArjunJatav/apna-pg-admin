interface ErrorBody {
  error?: { code?: string; message?: string; fields?: Record<string, string> };
}

export class ApiError extends Error {
  constructor(
    /** HTTP status, or 0 when the server could not be reached. */
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => ({}))) as ErrorBody;
  const { code = 'REQUEST_FAILED', message, fields } = body.error ?? {};
  // "Check the highlighted fields" says little on its own; the fields say what to fix.
  const details = fields ? [...new Set(Object.values(fields))].join('. ') : '';
  return new ApiError(
    response.status,
    code,
    details || message || `Request failed (${response.status})`,
  );
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

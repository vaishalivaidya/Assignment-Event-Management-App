// Browser-side helper for calling the app's own API from client components.
// Always resolves (never throws) so components can show the server's message.

export type ApiError = { code: string; message: string; fields?: Record<string, string[]> };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

const NETWORK_ERROR: ApiError = {
  code: "NETWORK",
  message: "Couldn't reach the server. Check your connection and try again.",
};

export async function apiRequest<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
  let response: Response;
  // FormData (file uploads) is sent as-is; the browser sets the multipart header.
  const isForm = body instanceof FormData;
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined || isForm ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
  const json: unknown = await response.json().catch(() => null);
  if (response.ok) return { ok: true, data: json as T };
  const error = (json as { error?: ApiError } | null)?.error;
  return {
    ok: false,
    error: error ?? { code: "INTERNAL", message: "Something went wrong. Please try again." },
  };
}

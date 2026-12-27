/**
 * Virelon API client
 * All requests go through this client — the desktop app never contacts a database directly.
 */

const API_BASE = import.meta.env["VITE_API_URL"] ?? "http://127.0.0.1:3000";

class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly correlationId: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options?: RequestInit & { token?: string }
): Promise<T> {
  const { token, ...fetchOptions } = options ?? {};

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Correlation-Id": crypto.randomUUID(),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...fetchOptions,
    signal: fetchOptions.signal ?? AbortSignal.timeout(5000),
    headers: { ...headers, ...fetchOptions.headers },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as {
      code?: string;
      message?: string;
      correlationId?: string;
    };
    throw new ApiError(
      res.status,
      body.code ?? "UNKNOWN_ERROR",
      body.message ?? `HTTP ${res.status}`,
      body.correlationId ?? "unknown"
    );
  }

  return res.json() as Promise<T>;
}

export const apiClient = {
  get: <T>(path: string, token?: string) =>
    request<T>(path, { method: "GET", token }),

  post: <T>(
    path: string,
    body: unknown,
    token?: string,
    options?: { signal?: AbortSignal }
  ) =>
    request<T>(path, {
      method: "POST",
      body: JSON.stringify(body),
      token,
      signal: options?.signal,
    }),

  patch: <T>(path: string, body: unknown, token?: string) =>
    request<T>(path, {
      method: "PATCH",
      body: JSON.stringify(body),
      token,
    }),

  delete: <T>(path: string, token?: string) =>
    request<T>(path, { method: "DELETE", token }),
};

export { ApiError };

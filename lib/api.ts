// lib/api.ts
type ApiOptions = RequestInit & {
  auth?: boolean;
  timeoutMs?: number;
};

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail = `API Error ${status}`) {
    super(`API Error ${status}: ${detail}`);

    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

async function parseApiError(response: Response): Promise<ApiError> {
  const { status } = response;

  if (status >= 500) {
    return new ApiError(
      status,
      "Something went wrong. Please try again."
    );
  }

  const fallbackMessages: Record<number, string> = {
    400: "Invalid request.",
    401: "Authentication required.",
    403: "You do not have permission to perform this action.",
    404: "The requested resource was not found.",
    409: "The requested resource already exists.",
    422: "Please check the submitted information.",
    429: "Too many requests. Please try again later.",
  };

  let data: unknown;

  try {
    data = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return new ApiError(
        status,
        fallbackMessages[status] ?? "The request failed."
      );
    }

    throw error;
  }

  if (
    typeof data === "object" &&
    data !== null &&
    "detail" in data &&
    typeof data.detail === "string" &&
    data.detail.trim()
  ) {
    return new ApiError(status, data.detail);
  }

  return new ApiError(
    status,
    fallbackMessages[status] ?? "The request failed."
  );
}


export async function apiFetch<T = unknown>(
  endpoint: string,
  options: ApiOptions = {}
): Promise<T> {
  if (typeof window === "undefined") {
    throw new Error("apiFetch can only be used in the browser");
  }

  const base = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  if (!base) throw new Error("NEXT_PUBLIC_API_URL is missing");
  if (!endpoint.startsWith("/") || endpoint.startsWith("//")) {
    throw new Error("Expected an API path starting with a single slash");
  }

  const { auth = true, timeoutMs = 15000, signal, ...init } = options;
  const headers = new Headers(init.headers);
  const token = auth ? localStorage.getItem("token") : null;

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  // Existing task callers pass JSON.stringify(payload). Fetch handles
  // URLSearchParams and FormData content types automatically.
  if (typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const timeout = AbortSignal.timeout(timeoutMs);
  const response = await fetch(base + endpoint, {
    ...init,
    headers,
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });

  if (!response.ok) {
    // Temporary bridge until AuthProvider handles expiration for every action.
    if (
      response.status === 401 &&
      token &&
      headers.get("Authorization") === `Bearer ${token}` &&
      localStorage.getItem("token") === token
    ) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.reload();
    }
    throw await parseApiError(response);
  }

  const text = await response.text();
  if (!text.trim()) {
    if (init.method?.toUpperCase() === "DELETE") return undefined as T;
    throw new ApiError(response.status, "Expected a JSON response but received an empty body");
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(response.status, "The API returned invalid JSON");
  }
}
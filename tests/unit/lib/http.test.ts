import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch } from "@/lib/api";
import { authApi } from "@/lib/auth";
import { notifySessionExpired, onSessionExpired } from "@/lib/session";

const base = "https://api.example.test";
const fetchMock = vi.fn<typeof fetch>();
const storage = new Map<string, string>();
const expired = vi.fn<() => void>();

// Vitest restores globals and env after each test. Each window owns its listeners.
beforeEach(() => {
  storage.clear();
  storage.set("token", "current");
  fetchMock.mockReset();
  expired.mockClear();
  vi.stubEnv("NEXT_PUBLIC_API_URL", base);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
  });
  vi.stubGlobal("window", new EventTarget());
  onSessionExpired(expired);
});

function sent() {
  const [url, init] = fetchMock.mock.calls[0];
  return new Request(url, init);
}

describe("API requests", () => {
  it("rejects server-side calls", async () => {
    vi.stubGlobal("window", undefined);
    await expect(apiFetch("/tasks")).rejects.toThrow(/browser/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([undefined, "   "])(
    "rejects a missing or blank base URL (%s)",
    async (value) => {
      vi.stubEnv("NEXT_PUBLIC_API_URL", value);
      await expect(apiFetch("/tasks")).rejects.toThrow(/NEXT_PUBLIC_API_URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it.each(["tasks", "//example.test/tasks", "https://example.test/tasks"])(
    "rejects %s before fetch",
    async (path) => {
      await expect(apiFetch(path)).rejects.toThrow(/single slash/);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("normalizes the base and reads JSON with the stored bearer token", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "  " + base + "/// ");
    fetchMock.mockResolvedValueOnce(Response.json([{ id: 1 }]));
    await expect(apiFetch("/tasks")).resolves.toEqual([{ id: 1 }]);
    const req = sent();
    expect(req.url).toBe(base + "/tasks");
    expect(req.headers.get("authorization")).toBe("Bearer current");
    expect(req.headers.has("content-type")).toBe(false);
  });

  it("preserves caller-provided headers", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({}));
    await apiFetch("/tasks", {
      method: "POST",
      headers: new Headers({
        authorization: "Bearer alternate",
        "content-type": "text/plain",
      }),
      body: "hello",
    });
    const req = sent();
    expect(req.headers.get("authorization")).toBe("Bearer alternate");
    expect(req.headers.get("content-type")).toBe("text/plain");
  });

  it("lets the platform set the multipart boundary", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({}));
    const body = new FormData();
    body.set("label", "Task");
    await apiFetch("/tasks", { method: "POST", body });
    expect(sent().headers.get("content-type")).toMatch(
      /^multipart\/form-data; boundary=/,
    );
  });
});

describe("API responses", () => {
  it("allows an empty DELETE response", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(
      apiFetch("/tasks/1", { method: "DELETE" }),
    ).resolves.toBeUndefined();
  });
  it.each([
    ["   ", "Expected a JSON response but received an empty body"],
    ["{", "The API returned invalid JSON"],
  ])("rejects unusable success body %j", async (body, detail) => {
    fetchMock.mockResolvedValueOnce(new Response(body));
    await expect(apiFetch("/tasks")).rejects.toMatchObject({
      name: "ApiError",
      status: 200,
      detail,
    });
  });
  it("retains a string detail from FastAPI", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ detail: "Duplicate username" }, { status: 400 }),
    );
    const result = apiFetch("/users");
    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({
      status: 400,
      detail: "Duplicate username",
    });
  });
  it("uses a generic 422 message for a FastAPI field-error array", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json(
        { detail: [{ loc: ["body", "email"], msg: "Invalid email" }] },
        { status: 422 },
      ),
    );
    await expect(apiFetch("/users")).rejects.toMatchObject({
      status: 422,
      detail: "Please check the submitted information.",
    });
  });
  it.each([
    [403, "You do not have permission to perform this action."],
    [404, "The requested resource was not found."],
    [409, "The requested resource already exists."],
    [429, "Too many requests. Please try again later."],
    [418, "The request failed."],
  ] as const)(
    "handles a non-JSON %i without expiring a session",
    async (status, detail) => {
      fetchMock.mockResolvedValueOnce(new Response("Not JSON", { status }));
      await expect(apiFetch("/tasks")).rejects.toMatchObject({
        status,
        detail,
      });
      expect(expired).not.toHaveBeenCalled();
    },
  );
  it("hides internal error details on a 500", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ detail: "internal database details" }, { status: 500 }),
    );
    await expect(apiFetch("/tasks")).rejects.toMatchObject({
      status: 500,
      detail: "Something went wrong. Please try again.",
    });
  });
  it("propagates connection failures without logging out or retrying", async () => {
    const failure = new TypeError("Offline");
    fetchMock.mockRejectedValueOnce(failure);
    await expect(apiFetch("/tasks")).rejects.toBe(failure);
    expect(expired).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("session expiration", () => {
  it("notifies once for a single 401 with the current token", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(apiFetch("/tasks")).rejects.toMatchObject({
      status: 401,
      detail: "Authentication required.",
    });
    expect(expired).toHaveBeenCalledTimes(1);
  });
  it("ignores an old request's 401 after another login", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    const result = apiFetch("/tasks");
    expect(sent().headers.get("authorization")).toBe("Bearer current");
    // Switch accounts before apiFetch resumes after awaiting fetch.
    storage.set("token", "replacement");
    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(expired).not.toHaveBeenCalled();
  });
  it("ignores a 401 for a caller-supplied alternative token", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(
      apiFetch("/tasks", { headers: { Authorization: "Bearer other" } }),
    ).rejects.toMatchObject({ status: 401 });
    expect(expired).not.toHaveBeenCalled();
  });
  it("does not expire a missing session", async () => {
    storage.clear();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(apiFetch("/tasks")).rejects.toMatchObject({ status: 401 });
    expect(sent().headers.has("authorization")).toBe(false);
    expect(expired).not.toHaveBeenCalled();
  });
  it("unsubscribes a listener without removing others", () => {
    const other = vi.fn();
    const unsubscribe = onSessionExpired(other);
    notifySessionExpired();
    unsubscribe();
    notifySessionExpired();
    expect(other).toHaveBeenCalledTimes(1);
    expect(expired).toHaveBeenCalledTimes(2);
  });
});

describe("auth service with the real API client", () => {
  const user = {
    id: "user-1",
    fullname: "Demo User",
    username: "demo",
    email: "demo@example.test",
  };
  const session = { user, access_token: "test-token", token_type: "bearer" };
  it("form-encodes login credentials without attaching a stored token", async () => {
    fetchMock.mockResolvedValueOnce(Response.json(session));
    const credentials = { username: "demo+test", password: "test &+= space" };
    await expect(authApi.login(credentials)).resolves.toEqual(session);
    const req = sent();
    expect(req.url).toBe(base + "/api/v1/auth/login");
    expect(req.method).toBe("POST");
    expect(req.headers.has("authorization")).toBe(false);
    expect(req.headers.get("content-type")).toMatch(
      /^application\/x-www-form-urlencoded/,
    );
    expect(Object.fromEntries(new URLSearchParams(await req.text()))).toEqual(
      credentials,
    );
  });
  it("keeps an existing session when login fails", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json(
        { detail: "Incorrect username or password" },
        { status: 401 },
      ),
    );
    await expect(
      authApi.login({ username: "demo", password: "wrong" }),
    ).rejects.toMatchObject({
      status: 401,
      detail: "Incorrect username or password",
    });
    expect(expired).not.toHaveBeenCalled();
  });
  it("posts signup JSON without a bearer token", async () => {
    const input = {
      username: user.username,
      fullname: user.fullname,
      email: user.email,
      password: "sample-only",
      profile_url: null,
    };
    fetchMock.mockResolvedValueOnce(Response.json(session, { status: 201 }));
    await expect(authApi.signup(input)).resolves.toEqual(session);
    const req = sent();
    expect(req.url).toBe(base + "/api/v1/users/");
    expect(req.method).toBe("POST");
    expect(req.headers.has("authorization")).toBe(false);
    expect(req.headers.get("content-type")).toBe("application/json");
    expect(await req.json()).toEqual(input);
  });
  it("retrieves the current user using one encoded path segment", async () => {
    fetchMock.mockResolvedValueOnce(Response.json(user));
    await expect(authApi.getCurrentUser("test/id?")).resolves.toEqual(user);
    const req = sent();
    expect(req.method).toBe("GET");
    expect(req.url).toBe(base + "/api/v1/users/test%2Fid%3F");
    expect(req.headers.get("authorization")).toBe("Bearer current");
  });
});

describe("cancellation", () => {
  beforeEach(() => {
    fetchMock.mockImplementationOnce(
      (_url, init) =>
        new Promise<Response>((_, reject) => {
          const signal = init?.signal;
          if (!signal) throw new Error("Missing fetch signal");
          if (signal.aborted) reject(signal.reason);
          else
            signal.addEventListener("abort", () => reject(signal.reason), {
              once: true,
            });
        }),
    );
  });

  it("forwards caller cancellation through getCurrentUser", async () => {
    const caller = new AbortController();
    const result = authApi.getCurrentUser("user-1", caller.signal);
    caller.abort();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    expect(expired).not.toHaveBeenCalled();
  });

  it("honors the configured timeout even with a caller signal", async () => {
    const caller = new AbortController();
    await expect(
      apiFetch("/tasks", { timeoutMs: 10, signal: caller.signal }),
    ).rejects.toMatchObject({ name: "TimeoutError" });
    expect(caller.signal.aborted).toBe(false);
    expect(expired).not.toHaveBeenCalled();
  });
});

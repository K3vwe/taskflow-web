// @vitest-environment jsdom
import { StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/components/auth/AuthProvider";
import Protected from "@/components/auth/Protected";
import { useAuth } from "@/components/auth/useAuth";
import { authApi } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { notifySessionExpired } from "@/lib/session";
import type { User } from "@/types/user";

vi.mock("@/lib/auth", () => ({ authApi: { getCurrentUser: vi.fn() } }));
// Test the provider's modal controls independently of the login form.
vi.mock("@/components/auth/AuthModal", () => ({
  default: ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) =>
    isOpen ? <button onClick={onClose}>Close test modal</button> : null,
}));
const verify = vi.mocked(authApi.getCurrentUser);
const alice: User = {
  id: "user-a",
  fullname: "Alice Cole",
  email: "alice@example.test",
  username: "alice",
};
const bob: User = {
  id: "user-b",
  fullname: "Bob Ray",
  email: "bob@example.test",
  username: "bob",
};

function seed(user = alice, token = "token-a") {
  localStorage.setItem("user", JSON.stringify(user));
  localStorage.setItem("token", token);
}
function storageChange(key: string | null, storageArea = localStorage) {
  window.dispatchEvent(new StorageEvent("storage", { key, storageArea }));
}
function pendingUser() {
  let resolve!: (user: User) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<User>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  verify.mockReturnValueOnce(promise);
  return { resolve, reject };
}

function Workspace() {
  const { user, isAuthenticated, login, logout } = useAuth();
  return (
    <>
      <button onClick={() => login(bob, "token-b")}>Test login</button>
      <button onClick={logout}>Test logout</button>
      <Protected>
        <main>{isAuthenticated ? user?.fullname : "Unverified"}</main>
      </Protected>
    </>
  );
}
async function mount() {
  const view = render(
    <AuthProvider>
      <Workspace />
    </AuthProvider>,
  );
  // Flush the microtask that starts provider verification.
  await act(async () => {
    await Promise.resolve();
  });
  return view;
}
function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}
function expectGuest() {
  expect(screen.queryByRole("main")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Sign In / Sign Up" }),
  ).toBeTruthy();
  expect(localStorage.getItem("user")).toBeNull();
  expect(localStorage.getItem("token")).toBeNull();
}
function expectWorkspace(user: User) {
  expect(screen.getByRole("main").textContent).toBe(user.fullname);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("status")).toBeNull();
}

beforeEach(() => {
  localStorage.clear();
  verify.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

describe("session restoration", () => {
  it("requires the provider", () => {
    expect(() => renderHook(useAuth)).toThrow(/within an AuthProvider/);
  });
  it("skips the API for a guest and preserves unrelated preferences", async () => {
    localStorage.setItem("theme", "dark");
    await mount();
    expectGuest();
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(verify).not.toHaveBeenCalled();
  });
  it.each([
    ["missing token", JSON.stringify(alice), null],
    ["missing user", null, "token"],
    ["invalid JSON", "{", "token"],
    ["missing ID", "{}", "token"],
    ["blank ID", JSON.stringify({ id: "  " }), "token"],
    ["numeric ID", JSON.stringify({ id: 5 }), "token"],
  ] as const)("clears incomplete session data (%s)", async (_, user, token) => {
    if (user !== null) localStorage.setItem("user", user);
    if (token !== null) localStorage.setItem("token", token);
    await mount();
    expectGuest();
    expect(verify).not.toHaveBeenCalled();
  });
  it("hides cached data until verified and uses the server profile", async () => {
    seed({ ...alice, fullname: "Old name" });
    const request = pendingUser();
    await mount();
    expect(screen.getByRole("status").textContent).toMatch(
      /loading your workspace/i,
    );
    expect(screen.queryByRole("main")).toBeNull();
    expect(verify.mock.calls[0][0]).toBe(alice.id);
    await act(async () => {
      request.resolve(alice);
    });
    expectWorkspace(alice);
  });
  it("does not duplicate the initial request under StrictMode", async () => {
    seed();
    verify.mockResolvedValue(alice);
    render(
      <StrictMode>
        <AuthProvider>
          <Workspace />
        </AuthProvider>
      </StrictMode>,
    );
    await screen.findByRole("main");
    expect(verify).toHaveBeenCalledTimes(1);
  });
  it.each([401, 403, 404, 422])(
    "clears the rejected session after HTTP %i",
    async (status) => {
      seed();
      verify.mockRejectedValueOnce(new ApiError(status));
      await mount();
      expectGuest();
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );
});

describe("session recovery", () => {
  it("preserves the stored session while offline and retries successfully", async () => {
    seed();
    verify
      .mockRejectedValueOnce(new TypeError("Offline"))
      .mockResolvedValueOnce(alice);
    await mount();
    expect(screen.getByRole("alert").textContent).toMatch(/unable to verify/i);
    expect(screen.queryByRole("main")).toBeNull();
    expect(localStorage.getItem("token")).toBe("token-a");
    click("Try again");
    await screen.findByRole("main");
    expectWorkspace(alice);
    expect(verify).toHaveBeenCalledTimes(2);
  });
  it("allows sign-out during a server outage", async () => {
    seed();
    verify.mockRejectedValueOnce(new ApiError(503));
    await mount();
    expect(screen.getByRole("alert")).toBeTruthy();
    click("Sign out");
    expectGuest();
  });
  it("stops the spinner at ten seconds, retries and ignores late success", async () => {
    vi.useFakeTimers();
    seed();
    const old = pendingUser();
    await mount();
    const signal = verify.mock.calls[0][1];
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9999);
    });
    expect(screen.getByRole("status")).toBeTruthy();
    expect(signal?.aborted).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(signal?.aborted).toBe(true);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("alert").textContent).toMatch(/timed out/i);
    expect(localStorage.getItem("token")).toBe("token-a");
    verify.mockResolvedValueOnce(alice);
    await act(async () => {
      click("Try again");
    });
    expectWorkspace(alice);
    await act(async () => {
      old.resolve({ ...alice, fullname: "Stale profile" });
    });
    expectWorkspace(alice);
  });
  it("opens, closes and dismisses the modal on login, then signs out", async () => {
    await mount();
    click("Sign In / Sign Up");
    click("Close test modal");
    expect(screen.queryByText("Close test modal")).toBeNull();
    click("Sign In / Sign Up");
    click("Test login");
    expect(screen.queryByText("Close test modal")).toBeNull();
    expectWorkspace(bob);
    expect(localStorage.getItem("token")).toBe("token-b");
    expect(JSON.parse(localStorage.getItem("user")!)).toEqual(bob);
    click("Test logout");
    expectGuest();
  });
  it("handles the real session expiration event", async () => {
    seed();
    verify.mockResolvedValueOnce(alice);
    await mount();
    expectWorkspace(alice);
    act(() => notifySessionExpired());
    expectGuest();
  });
});

describe("account changes and cleanup", () => {
  it("does not restore an old session after logout", async () => {
    seed();
    const old = pendingUser();
    await mount();
    click("Test logout");
    expect(verify.mock.calls[0][1]?.aborted).toBe(true);
    await act(async () => {
      old.resolve(alice);
    });
    expectGuest();
  });
  it("prevents a stale timeout from clearing a newer login", async () => {
    vi.useFakeTimers();
    seed();
    const old = pendingUser();
    await mount();
    click("Test login");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10001);
    });
    expectWorkspace(bob);
    expect(localStorage.getItem("token")).toBe("token-b");
    await act(async () => {
      old.resolve(alice);
    });
    expectWorkspace(bob);
  });

  it("keeps a new login when old verification rejects", async () => {
    seed();
    const old = pendingUser();
    await mount();
    click("Test login");
    await act(async () => {
      old.reject(new ApiError(401));
    });
    expectWorkspace(bob);
    expect(localStorage.getItem("token")).toBe("token-b");
  });
  it("rechecks a different account after storage changes and ignores the old response", async () => {
    seed();
    const old = pendingUser();
    await mount();
    seed(bob, "token-b");
    verify.mockResolvedValueOnce(bob);
    await act(async () => {
      storageChange("token");
    });
    expect(verify.mock.calls[1][0]).toBe(bob.id);
    expectWorkspace(bob);
    await act(async () => {
      old.resolve(alice);
    });
    expectWorkspace(bob);
  });
  it("hides the previous workspace during a profile recheck", async () => {
    seed();
    verify.mockResolvedValueOnce(alice);
    await mount();
    expectWorkspace(alice);
    const check = pendingUser();
    act(() => storageChange("user"));
    expect(screen.queryByRole("main")).toBeNull();
    expect(screen.getByRole("status")).toBeTruthy();
    await act(async () => {
      check.resolve(alice);
    });
    expectWorkspace(alice);
  });
  it("responds to another tab clearing storage", async () => {
    seed();
    verify.mockResolvedValueOnce(alice);
    await mount();
    expectWorkspace(alice);
    localStorage.clear();
    act(() => storageChange(null));
    expectGuest();
  });
  it("ignores changes to preferences and sessionStorage", async () => {
    seed();
    verify.mockResolvedValueOnce(alice);
    await mount();
    act(() => {
      storageChange("theme");
      storageChange("user", sessionStorage);
    });
    expect(verify).toHaveBeenCalledTimes(1);
    expectWorkspace(alice);
  });
  it("aborts pending verification and detaches both listeners on unmount", async () => {
    seed();
    const old = pendingUser();
    const view = await mount();
    view.unmount();
    expect(verify.mock.calls[0][1]?.aborted).toBe(true);
    storageChange("token");
    notifySessionExpired();
    expect(verify).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("token")).toBe("token-a");
    await act(async () => {
      old.resolve(alice);
    });
  });
});

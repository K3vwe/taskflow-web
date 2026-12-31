// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "@/components/layout/AppShell";
import ProfileHeader from "@/components/ProfileHeader";
import AuthModal from "@/components/auth/AuthModal";
import { backendTask } from "../../fixtures/task";

const user = {
  id: "user-1",
  username: "alex",
  fullname: "Alex Stone",
  email: "alex@example.test",
};
const session = { user, access_token: "test-only", token_type: "bearer" };
const network = vi.fn<typeof fetch>();
const dialogProto = HTMLDialogElement.prototype;
const original = Object.getOwnPropertyDescriptors(dialogProto);
let desktop: EventTarget & { matches: boolean };
const signIn = "Sign In / Sign Up";
const button = (name: string) => screen.getByRole("button", { name });
function click(name: string) {
  fireEvent.click(button(name));
}
function fill(label: string | RegExp, value: string) {
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
}
function credentials() {
  fill("Username", user.username);
  fill(/^Password/, "example123");
}
function registration() {
  click("Sign Up");
  fill("Full name", " Alex Stone ");
  fill("Email", user.email);
  fill("Username", " alex ");
  fill(/^Password/, "  example123 ");
}
async function guest() {
  render(<AppShell />);
  await screen.findByText(/not signed in/i);
}
async function openLogin() {
  await guest();
  click("Tasks");
  expect(screen.getByRole("dialog", { name: "Sign In" })).toBeTruthy();
}
function pending() {
  let resolve!: (response: Response) => void;
  let reject!: (err: Error) => void;
  network.mockReturnValueOnce(
    new Promise<Response>((yes, no) => {
      resolve = yes;
      reject = no;
    }),
  );
  return { resolve, reject };
}
async function signedIn() {
  network
    .mockResolvedValueOnce(Response.json(session))
    .mockResolvedValueOnce(Response.json([backendTask()]));
  await openLogin();
  credentials();
  click("Sign In");
  await screen.findByText("Review logs");
}
beforeEach(() => {
  localStorage.clear();
  network.mockReset();
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.test");
  vi.stubGlobal("fetch", network);
  desktop = Object.assign(new EventTarget(), { matches: false });
  const dark = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", (query: string) =>
    query.includes("min-width") ? desktop : dark,
  );
  // Simulate dialog visibility. Browser focus trapping and layout need browser tests.
  Object.defineProperties(dialogProto, {
    showModal: {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  for (const key of ["close", "showModal"] as const) {
    if (original[key]) Object.defineProperty(dialogProto, key, original[key]);
    else Reflect.deleteProperty(dialogProto, key);
  }
  const root = document.documentElement;
  root.classList.remove("dark");
  for (const key of ["accent", "contrast", "size", "motion"])
    delete root.dataset[key];
});

describe("authentication forms", () => {
  it("keeps a closed auth modal out of the document", () => {
    render(<AuthModal isOpen={false} onClose={vi.fn()} />);
    expect(document.querySelector("dialog")).toBeNull();
  });
  it("focuses the first field on each mode switch and clears prior credentials", async () => {
    await openLogin();
    expect(document.activeElement).toBe(screen.getByLabelText("Username"));
    credentials();
    click("Sign Up");
    expect(document.activeElement).toBe(screen.getByLabelText("Full name"));
    expect(
      screen.getByLabelText(/^Password/).getAttribute("autocomplete"),
    ).toBe("new-password");
    click("Sign In");
    expect((screen.getByLabelText("Password") as HTMLInputElement).value).toBe(
      "",
    );
  });
  it("links validation errors to their fields and clears only corrected errors", async () => {
    await openLogin();
    click("Sign In");
    const input = screen.getByLabelText("Username");
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(
      document.getElementById(input.getAttribute("aria-describedby")!)
        ?.textContent,
    ).toMatch(/username/);
    expect(screen.getByRole("alert").textContent).toMatch(/highlighted/);
    fill("Username", "alex");
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(input.hasAttribute("aria-describedby")).toBe(false);
    expect(screen.getByLabelText("Password").getAttribute("aria-invalid")).toBe(
      "true",
    );
    expect(network).not.toHaveBeenCalled();
  });
  it("blocks invalid registration and focuses the first invalid field", async () => {
    await openLogin();
    click("Sign Up");
    fill("Username", "alex");
    fill("Email", "bad");
    fill(/^Password/, "short");
    click("Sign Up");
    expect(document.activeElement).toBe(screen.getByLabelText("Full name"));
    expect(screen.getByText(/valid email address/i)).toBeTruthy();
    expect(screen.getByText(/Use at least 8/)).toBeTruthy();
    expect(network).not.toHaveBeenCalled();
  });
  it("trims profile fields, preserves the password and opens the workspace after signup", async () => {
    network
      .mockResolvedValueOnce(Response.json(session, { status: 201 }))
      .mockResolvedValueOnce(Response.json([]));
    await openLogin();
    registration();
    click("Sign Up");
    await screen.findByText("No tasks yet");
    const [url, init] = network.mock.calls[0];
    expect(url).toBe("https://api.example.test/api/v1/users/");
    expect(JSON.parse(String(init?.body))).toEqual({
      fullname: user.fullname,
      username: user.username,
      email: user.email,
      password: "  example123 ",
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem("token")).toBe("test-only");
  });
  it("shows the API error, keeps the form open and allows a corrected login", async () => {
    network
      .mockResolvedValueOnce(
        Response.json(
          { detail: "Incorrect username or password" },
          { status: 401 },
        ),
      )
      .mockResolvedValueOnce(Response.json(session))
      .mockResolvedValueOnce(Response.json([]));
    await openLogin();
    credentials();
    click("Sign In");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Incorrect username or password",
    );
    expect(localStorage.getItem("token")).toBeNull();
    fill("Password", "corrected");
    click("Sign In");
    await screen.findByText("No tasks yet");
    expect(network).toHaveBeenCalledTimes(3);
  });
  it.each(["Sign In", "Sign Up"])(
    "provides recovery guidance when %s loses connection",
    async (action) => {
      network.mockRejectedValueOnce(new TypeError("offline"));
      await openLogin();
      if (action === "Sign In") credentials();
      else registration();
      click(action);
      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toMatch(
        action === "Sign In"
          ? /check your connection/i
          : /try signing in before registering again/i,
      );
      expect(localStorage.getItem("token")).toBeNull();
    },
  );
  it.each([{ user }, { access_token: "invalid" }])(
    "refuses an incomplete session %j",
    async (response) => {
      network.mockResolvedValueOnce(Response.json(response));
      await openLogin();
      credentials();
      click("Sign In");
      expect((await screen.findByRole("alert")).textContent).toMatch(
        /incomplete session/i,
      );
      expect(localStorage.getItem("user")).toBeNull();
      expect(network).toHaveBeenCalledOnce();
    },
  );
  it("prevents double submission and ignores late success after Cancel", async () => {
    const request = pending();
    await openLogin();
    credentials();
    click("Sign In");
    const submit = button("Signing in…") as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.submit(submit.form!);
    expect(network).toHaveBeenCalledOnce();
    click("Cancel");
    expect(network.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await act(async () => {
      request.resolve(Response.json(session));
    });
    expect(localStorage.getItem("token")).toBeNull();
    expect(screen.getByText(/not signed in/i)).toBeTruthy();
  });
  it("aborts registration on mode switch and ignores a late failure", async () => {
    const request = pending();
    await openLogin();
    registration();
    click("Sign Up");
    expect((button("Signing up…") as HTMLButtonElement).disabled).toBe(true);
    click("Sign In");
    expect(network.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await act(async () => {
      request.reject(new Error("old failure"));
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("dialog", { name: "Sign In" })).toBeTruthy();
  });
  it.each(["backdrop", "cancel event"])(
    "closes the dialog on %s",
    async (method) => {
      await openLogin();
      const dialog = screen.getByRole("dialog");
      fireEvent.click(screen.getByLabelText("Username"));
      expect(dialog.isConnected).toBe(true);
      if (method === "backdrop") fireEvent.click(dialog);
      else fireEvent(dialog, new Event("cancel", { cancelable: true }));
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );
});

describe("application navigation", () => {
  it("disables navigation during verification and loads tasks only after success", async () => {
    localStorage.setItem("user", JSON.stringify(user));
    localStorage.setItem("token", "test-only");
    const request = pending();
    network.mockResolvedValueOnce(Response.json([]));
    render(<AppShell />);
    expect((button("Dashboard") as HTMLButtonElement).disabled).toBe(true);
    await act(async () => {
      await Promise.resolve();
    });
    expect(network).toHaveBeenCalledOnce();
    await act(async () => {
      request.resolve(Response.json(user));
    });
    expect(screen.getByText("No tasks yet")).toBeTruthy();
    expect(network).toHaveBeenCalledTimes(2);
  });
  it("uses the new session for tasks, navigates without refetching, and clears the workspace on logout", async () => {
    await signedIn();
    expect(
      new Headers(network.mock.calls[1][1]?.headers).get("authorization"),
    ).toBe("Bearer test-only");
    const sidebar = within(screen.getByRole("complementary"));
    expect(sidebar.getByText(user.email)).toBeTruthy();
    expect(sidebar.getByText("AS")).toBeTruthy();
    click("Dashboard");
    expect(button("Dashboard").getAttribute("aria-current")).toBe("page");
    expect(screen.getByText("Up next")).toBeTruthy();
    click("Settings");
    expect(screen.getByText("Live preview")).toBeTruthy();
    fireEvent.click(sidebar.getByRole("button", { name: "Tasks" }));
    expect(screen.getByText("Review logs")).toBeTruthy();
    expect(network).toHaveBeenCalledTimes(2);
    click("Logout");
    expect(screen.queryByText("Review logs")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
  });
  it("removes protected data when a task request returns 401", async () => {
    network
      .mockResolvedValueOnce(Response.json(session))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    await openLogin();
    credentials();
    await act(async () => {
      click("Sign In");
    });
    expect(network).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/not signed in/i)).toBeTruthy();
    expect(localStorage.getItem("token")).toBeNull();
  });
  it("closes guest navigation before opening login", async () => {
    await guest();
    click("Open navigation");
    const drawer = screen.getByRole("dialog", { name: "Navigation" });
    fireEvent.click(within(drawer).getByRole("button", { name: signIn }));
    expect(drawer.hasAttribute("open")).toBe(false);
    expect(screen.getByRole("dialog", { name: "Sign In" })).toBeTruthy();
  });
  it("closes the drawer when a signed-in user selects Dashboard", async () => {
    await signedIn();
    click("Open navigation");
    const drawer = screen.getByRole("dialog", { name: "Navigation" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Dashboard" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Up next")).toBeTruthy();
  });
  it("closes navigation on explicit dismissal, backdrop click and desktop resize", async () => {
    await guest();
    click("Open navigation");
    click("Close navigation");
    expect(screen.queryByRole("dialog")).toBeNull();
    click("Open navigation");
    fireEvent.click(screen.getByRole("dialog"));
    expect(screen.queryByRole("dialog")).toBeNull();
    click("Open navigation");
    act(() => {
      desktop.matches = true;
      desktop.dispatchEvent(new Event("change"));
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("falls back to initials on image failure and accepts a replacement URL", () => {
    const props = { name: user.fullname, email: user.email };
    const view = render(
      <ProfileHeader {...props} profileImageUrl="/avatar.png" />,
    );
    fireEvent.error(screen.getByAltText(""));
    expect(screen.getByText("AS")).toBeTruthy();
    view.rerender(
      <ProfileHeader
        {...props}
        profileImageUrl="https://example.test/avatar.png"
      />,
    );
    expect(screen.getByAltText("").getAttribute("src")).toBe(
      "https://example.test/avatar.png",
    );
  });
  it("uses explicit initials or a placeholder for a missing name", () => {
    const view = render(
      <ProfileHeader name="" email="" fallbackInitials="AC" />,
    );
    expect(screen.getByText("AC")).toBeTruthy();
    view.rerender(<ProfileHeader name="" email="" />);
    expect(screen.getByText("?")).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { renderToString } from "react-dom/server";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider, useThemeContext } from "@/context/ThemeContext";
import SettingsPanel from "@/components/settings/SettingsPanel";
import { defaults, prefix } from "@/lib/preferences";
import { PRIORITY_DOT_CLASSES } from "@/lib/taskPriority";
import type { User } from "@/types/user";

const account = vi.hoisted(() => ({
  user: null as User | null,
  loading: false,
  logout: vi.fn(),
}));
vi.mock("@/components/auth/useAuth", () => ({ useAuth: () => account }));

const alice = {
  id: "alice",
  username: "alice",
  fullname: "Alice Cole",
  email: "alice@example.test",
};
const key = prefix + alice.id;
const root = document.documentElement;
let system: EventTarget & { matches: boolean };
function device(dark: boolean) {
  act(() => {
    system.matches = dark;
    system.dispatchEvent(new Event("change"));
  });
}
function panel() {
  return (
    <ThemeProvider>
      <SettingsPanel />
    </ThemeProvider>
  );
}
function button(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}
function radio(name: string) {
  fireEvent.click(screen.getByRole("radio", { name }));
}
function choose(name: string, value: string) {
  fireEvent.change(screen.getByRole("combobox", { name }), {
    target: { value },
  });
}
function saved() {
  return JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
}
function crossTab() {
  act(() => {
    window.dispatchEvent(
      new StorageEvent("storage", { key, storageArea: localStorage }),
    );
  });
}
beforeEach(() => {
  localStorage.clear();
  account.user = alice;
  account.loading = false;
  account.logout.mockClear();
  system = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => system);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  root.classList.remove("dark");
  for (const field of ["accent", "motion", "size", "contrast"])
    delete root.dataset[field];
});

describe("appearance settings", () => {
  it("uses stable server defaults before browser preferences are available", () => {
    localStorage.setItem(key, JSON.stringify({ mode: "dark", accent: "Rose" }));
    system.matches = true;
    const html = renderToString(panel());
    expect(html).toContain("Following your device. Currently light.");
    expect(html).not.toContain("Browser storage unavailable");
  });
  it("requires a theme provider", () => {
    expect(() => renderHook(useThemeContext)).toThrow(/Missing ThemeProvider/);
  });
  it("tracks system changes in system mode", () => {
    render(panel());
    expect(screen.getByText(/currently light/i)).toBeTruthy();
    device(true);
    expect(root.classList.contains("dark")).toBe(true);
    expect(screen.getByText(/currently dark/i)).toBeTruthy();
    device(false);
    expect(root.classList.contains("dark")).toBe(false);
  });
  it("honors manual modes until the user returns to system mode", () => {
    render(panel());
    radio("dark");
    device(true);
    device(false);
    expect(root.classList.contains("dark")).toBe(true);
    radio("light");
    device(true);
    expect(root.classList.contains("dark")).toBe(false);
    radio("system");
    expect(root.classList.contains("dark")).toBe(true);
  });
  it.each(["Indigo", "Blue", "Emerald", "Violet", "Orange", "Rose"])(
    "selects %s while preserving the preview's semantic markers",
    (accent) => {
      localStorage.setItem(
        key,
        JSON.stringify({ accent: accent === "Indigo" ? "Blue" : "Indigo" }),
      );
      render(panel());
      radio(accent);
      expect(root.dataset.accent).toBe(accent);
      expect(saved()).toMatchObject({ accent });
      expect(screen.getByText(/Completed/).getAttribute("data-tone")).toBe(
        "success",
      );
      expect(screen.getByText(/Save failed/).getAttribute("data-tone")).toBe(
        "danger",
      );
      expect(
        screen.getByText("High priority").firstElementChild?.className,
      ).toContain(PRIORITY_DOT_CLASSES.high);
    },
  );
  it("restores saved selections when the settings page remounts", () => {
    const view = render(panel());
    radio("dark");
    radio("Violet");
    choose("Text size", "Large");
    view.unmount();
    render(panel());
    expect(
      screen.getByRole("radio", { name: "Violet", checked: true }),
    ).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: "dark", checked: true }),
    ).toBeTruthy();
    expect(root.dataset.size).toBe("Large");
  });
  it("resets appearance without resetting date, task or accessibility preferences", () => {
    localStorage.setItem(
      key,
      JSON.stringify({
        mode: "dark",
        accent: "Blue",
        size: "Large",
        density: "Compact",
        priority: "critical",
        clock: "24-hour",
        contrast: true,
      }),
    );
    render(panel());
    button("Reset appearance");
    expect(saved()).toEqual({
      ...defaults,
      priority: "critical",
      clock: "24-hour",
      contrast: true,
    });
  });
  it("keeps the initial document appearance while auth is loading", () => {
    account.loading = true;
    root.dataset.accent = "Orange";
    const view = render(panel());
    expect(root.dataset.accent).toBe("Orange");
    account.loading = false;
    view.rerender(panel());
    expect(root.dataset.accent).toBe("Indigo");
  });
  it("removes the system theme listener on unmount", () => {
    const add = vi.spyOn(system, "addEventListener");
    const remove = vi.spyOn(system, "removeEventListener");
    const view = render(panel());
    view.unmount();
    expect(remove).toHaveBeenCalledWith("change", add.mock.calls[0][1]);
  });
});

describe("storage and account boundaries", () => {
  it("reads the legacy theme until modern preferences exist", () => {
    localStorage.setItem("theme", "dark");
    render(panel());
    expect(root.classList.contains("dark")).toBe(true);
    radio("light");
    crossTab();
    expect(root.classList.contains("dark")).toBe(false);
  });
  it("isolates settings across accounts and guests", () => {
    const view = render(panel());
    radio("Blue");
    account.user = { ...alice, id: "bob" };
    view.rerender(panel());
    expect(root.dataset.accent).toBe("Indigo");
    radio("Orange");
    account.user = null;
    view.rerender(panel());
    radio("Rose");
    expect(localStorage.getItem(prefix + "guest")).toContain('"Rose"');
    expect(localStorage.getItem(prefix + "bob")).toContain('"Orange"');
    account.user = alice;
    view.rerender(panel());
    expect(root.dataset.accent).toBe("Blue");
  });
  it("applies another tab's changes and falls back after removal", () => {
    render(panel());
    localStorage.setItem(
      key,
      JSON.stringify({ accent: "Emerald", mode: "dark" }),
    );
    crossTab();
    expect(root.dataset.accent).toBe("Emerald");
    expect(root.classList.contains("dark")).toBe(true);
    localStorage.removeItem(key);
    crossTab();
    expect(root.dataset.accent).toBe("Indigo");
    expect(root.classList.contains("dark")).toBe(false);
  });
  it("recovers from corrupt stored data on the next edit", () => {
    localStorage.setItem(key, "{");
    render(panel());
    radio("Blue");
    expect(saved()).toEqual({ ...defaults, accent: "Blue" });
  });
  it("renders defaults when reading browser storage fails", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Blocked");
    });
    render(panel());
    expect(root.dataset.accent).toBe("Indigo");
  });
  it("warns on failed writes, keeps in-memory edits and saves them after recovery", () => {
    account.user = { ...alice, id: "quota-test" };
    render(panel());
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new Error("Quota exceeded");
    });
    radio("Blue");
    expect(screen.getByText(/storage unavailable/i)).toBeTruthy();
    expect(root.dataset.accent).toBe("Blue");
    expect(localStorage.getItem(prefix + "quota-test")).toBeNull();
    radio("dark");
    expect(screen.queryByText(/storage unavailable/i)).toBeNull();
    expect(
      JSON.parse(localStorage.getItem(prefix + "quota-test")!),
    ).toMatchObject({ mode: "dark", accent: "Blue" });
  });
});

describe("settings controls", () => {
  it("retains task and time preferences across sections", () => {
    render(panel());
    button("Tasks");
    choose("Default priority", "critical");
    choose("Sort by", "Due date");
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Show completed tasks" }),
    );
    button("Date & time");
    choose("Date format", "YYYY-MM-DD");
    choose("Time format", "24-hour");
    fireEvent.click(screen.getByRole("checkbox", { name: /Use Today/ }));
    expect(saved()).toMatchObject({
      priority: "critical",
      sort: "Due date",
      completed: false,
      date: "YYYY-MM-DD",
      clock: "24-hour",
      relative: true,
    });
  });
  it("applies reduced motion and higher contrast to the document", () => {
    render(panel());
    button("Accessibility");
    choose("Motion", "Reduced");
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Increase contrast" }),
    );
    expect(root.dataset.motion).toBe("Reduced");
    expect(root.dataset.contrast).toBe("high");
  });
  it("displays account details and delegates sign-out", () => {
    render(panel());
    button("Account");
    expect(screen.getByText(alice.fullname)).toBeTruthy();
    expect(screen.getByText(alice.email)).toBeTruthy();
    button("Sign out");
    expect(account.logout).toHaveBeenCalledTimes(1);
  });
  it("does not display account actions for guests", () => {
    account.user = null;
    render(panel());
    button("Account");
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });
});

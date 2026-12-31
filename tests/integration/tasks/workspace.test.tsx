// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MainWorkspace from "@/components/main/MainWorkspace";
import { tasksApi } from "@/lib/tasks";
import { defaults, type Preferences } from "@/lib/preferences";
import type { Task } from "@/types/taskType";

const account = vi.hoisted(() => ({ id: "owner" }));
vi.mock("@/components/auth/useAuth", () => ({
  useAuth: () => ({ user: account.id ? { id: account.id } : null }),
}));
vi.mock("@/lib/tasks", () => ({
  tasksApi: {
    getTasks: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
    createTask: vi.fn(),
  },
}));
let preferences: Preferences;
vi.mock("@/context/ThemeContext", () => ({
  useThemeContext: () => ({ preferences }),
}));
const api = vi.mocked(tasksApi);
const first: Task = {
  id: "1",
  title: "Review logs",
  description: "Inspect errors",
  priority: "low",
  status: "pending",
  createdAt: "2027-01-01T12:00:00Z",
  dueDate: "",
  dueTime: "",
};
const second: Task = {
  ...first,
  id: "2",
  title: "Deploy",
  priority: "critical",
  createdAt: "2027-01-02T12:00:00Z",
  dueDate: "2027-02-01",
  dueTime: "13:00",
};
const started: Task = {
  ...first,
  status: "in_progress",
  startedAt: "2027-01-02T14:00:00Z",
};
const done: Task = {
  ...started,
  status: "completed",
  completedAt: "2027-01-02T15:00:00Z",
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const page = (category = "Tasks") => (
  <MainWorkspace activeCategory={category} />
);
async function load(rows: Task[], category = "Tasks") {
  api.getTasks.mockResolvedValueOnce(rows);
  const view = render(page(category));
  await waitFor(() =>
    expect((button("New Task") as HTMLButtonElement).disabled).toBe(false),
  );
  return view;
}

// jsdom lacks the browser's native modal lifecycle. Scope these shims to each test.
const prototype = HTMLDialogElement.prototype;
const original = Object.getOwnPropertyDescriptors(prototype);
beforeEach(() => {
  vi.resetAllMocks();
  preferences = { ...defaults };
  account.id = "owner";
  Object.defineProperties(prototype, {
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
  vi.restoreAllMocks();
  for (const key of ["close", "showModal"] as const) {
    if (original[key]) Object.defineProperty(prototype, key, original[key]);
    else Reflect.deleteProperty(prototype, key);
  }
});
describe("task workspace", () => {
  it("does not fetch tasks for a guest", () => {
    account.id = "";
    render(page());
    expect(api.getTasks).not.toHaveBeenCalled();
  });
  it("disables creation during a failed load and recovers on retry", async () => {
    api.getTasks
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValueOnce([]);
    render(page());
    await screen.findByRole("alert");
    expect((button("New Task") as HTMLButtonElement).disabled).toBe(true);
    click("Try again");
    await screen.findByText("No tasks yet");
    expect(api.getTasks).toHaveBeenCalledTimes(2);
  });
  it("filters by trimmed case-insensitive title and preserves the full dashboard", async () => {
    const view = await load([first, second]);
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: " LOGS " } });
    expect(screen.queryByText("Deploy")).toBeNull();
    expect(screen.getByText(first.title)).toBeTruthy();
    fireEvent.change(search, { target: { value: "missing" } });
    expect(screen.getByText(/No tasks match/)).toBeTruthy();
    view.rerender(page("Dashboard"));
    expect(screen.getByText("Deploy")).toBeTruthy();
    expect(screen.getByText(first.title)).toBeTruthy();
    expect(api.getTasks).toHaveBeenCalledOnce();
  });
  it("clears the old account's tasks and search on account switch", async () => {
    const view = await load([first]);
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "logs" },
    });
    api.getTasks.mockResolvedValueOnce([second]);
    account.id = "other";
    view.rerender(page());
    expect(screen.queryByText(first.title)).toBeNull();
    await screen.findByText(second.title);
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
  });
  it.each([
    ["Priority", "Ascending", "Deploy"],
    ["Priority", "Descending", "Review logs"],
    ["Created", "Ascending", "Review logs"],
    ["Created", "Descending", "Deploy"],
    ["Due date", "Ascending", "Deploy"],
    ["Due date", "Descending", "Deploy"],
  ] as const)(
    "sorts by %s %s and leaves undated tasks last for deadlines",
    async (sort, direction, title) => {
      preferences = { ...defaults, sort, direction };
      await load([first, second]);
      expect(screen.getAllByRole("heading", { level: 2 })[0].textContent).toBe(
        title,
      );
    },
  );
  it("distinguishes hidden completed tasks from an empty account", async () => {
    preferences = { ...defaults, completed: false };
    await load([done]);
    expect(screen.getByText(/Completed tasks are hidden/)).toBeTruthy();
  });
  it("shows preferred details and orders in-progress before pending", async () => {
    preferences = {
      ...defaults,
      descriptions: true,
      clock: "24-hour",
      date: "YYYY-MM-DD",
    };
    await load([second, started]);
    expect(screen.getAllByRole("heading", { level: 2 })[0].textContent).toBe(
      first.title,
    );
    expect(screen.getAllByText("Inspect errors")).toHaveLength(2);
    expect(screen.getByText("Due 2027-02-01 · 13:00")).toBeTruthy();
  });
  it("starts, completes and reopens a task from its action buttons", async () => {
    await load([first]);
    api.updateTask
      .mockResolvedValueOnce(started)
      .mockResolvedValueOnce(done)
      .mockResolvedValueOnce(started);
    for (const [action, status] of [
      ["Start", "In progress"],
      ["Complete", "Completed"],
      ["Reopen", "In progress"],
    ]) {
      await act(async () => {
        click(action + " " + first.title);
      });
      expect(screen.getByText(status)).toBeTruthy();
    }
    expect(api.updateTask).toHaveBeenCalledTimes(3);
  });
  it("restores the previous badge when starting a task fails", async () => {
    await load([first]);
    api.updateTask.mockRejectedValueOnce(new Error("Offline"));
    click("Start Review logs");
    await screen.findByRole("alert");
    expect(screen.getByText("Pending")).toBeTruthy();
  });
  it("respects both cancellation and confirmation of deletion", async () => {
    await load([first]);
    const confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    click("Delete");
    expect(api.deleteTask).not.toHaveBeenCalled();
    click("Delete");
    await screen.findByText("No tasks yet");
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(api.deleteTask).toHaveBeenCalledWith(first.id);
  });
  it("skips confirmation when requested", async () => {
    preferences = { ...defaults, confirmDelete: false };
    const confirm = vi.spyOn(window, "confirm");
    await load([first]);
    click("Delete");
    await screen.findByText("No tasks yet");
    expect(confirm).not.toHaveBeenCalled();
  });
});

describe("task dialog", () => {
  it("focuses the title and restores focus to the opener on cancel", async () => {
    await load([]);
    const opener = button("New Task");
    opener.focus();
    click("New Task");
    expect(document.activeElement).toBe(screen.getByLabelText("Title"));
    click("Cancel");
    expect(document.activeElement).toBe(opener);
    expect(api.createTask).not.toHaveBeenCalled();
  });
  it("focuses invalid fields and never submits an incomplete task", async () => {
    await load([]);
    click("New Task");
    click("Create Task");
    expect(screen.getByRole("alert").textContent).toMatch(/title/i);
    fill("Title", "New");
    fill("Due date", "2027-02-01");
    click("Create Task");
    expect(document.activeElement).toBe(screen.getByLabelText("Due time"));
    expect(api.createTask).not.toHaveBeenCalled();
  });
  it("creates a task with a trimmed title and selected priority", async () => {
    preferences = { ...defaults, priority: "high" };
    await load([]);
    api.createTask.mockResolvedValueOnce(second);
    click("New Task");
    expect(
      screen.getByRole("radio", { name: "high", checked: true }),
    ).toBeTruthy();
    fill("Title", " Deploy ");
    fill("Description", "Inspect errors");
    fireEvent.click(screen.getByRole("radio", { name: "critical" }));
    fill("Due date", second.dueDate);
    fill("Due time", second.dueTime);
    click("Create Task");
    await screen.findByText("Deploy");
    expect(api.createTask).toHaveBeenCalledWith({
      title: "Deploy",
      description: "Inspect errors",
      priority: "critical",
      dueDate: second.dueDate,
      dueTime: second.dueTime,
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("keeps the draft after a failed save and allows retry", async () => {
    await load([]);
    api.createTask
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValueOnce(first);
    click("New Task");
    fill("Title", first.title);
    click("Create Task");
    await screen.findByRole("alert");
    expect(screen.getByDisplayValue(first.title)).toBeTruthy();
    click("Create Task");
    await screen.findByText(first.title);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("blocks deadline removal when editing", async () => {
    await load([second]);
    click("Edit");
    fill("Due date", "");
    click("Save Task");
    expect(screen.getByRole("alert").textContent).toMatch(/cannot remove/i);
    expect(document.activeElement).toBe(screen.getByLabelText("Due date"));
    expect(api.updateTask).not.toHaveBeenCalled();
  });
  it("edits from the dashboard and shows the saved title in Tasks", async () => {
    const view = await load([first], "Dashboard");
    api.updateTask.mockResolvedValueOnce({ ...first, title: "Updated" });
    click(/Review logs/);
    fill("Title", "Updated");
    click("Save Task");
    await screen.findByText("Updated");
    expect(api.updateTask).toHaveBeenCalledWith(first.id, { title: "Updated" });
    view.rerender(page());
    expect(screen.getByRole("heading", { name: "Updated" })).toBeTruthy();
  });
  it("opens a new task from the dashboard and supports dialog cancellation", async () => {
    await load([], "Dashboard");
    click("New Task");
    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { cancelable: true }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

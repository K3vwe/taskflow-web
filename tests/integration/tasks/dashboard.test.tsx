// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Dashboard from "@/components/main/Dashboard";
import { defaults } from "@/lib/preferences";
import type { Task } from "@/types/taskType";

vi.mock("@/context/ThemeContext", () => ({
  useThemeContext: () => ({ preferences: defaults }),
}));
function row(title: string, changes: Partial<Task> = {}): Task {
  return {
    id: title,
    title,
    priority: "medium",
    description: "",
    status: "pending",
    createdAt: "2027-01-01T12:00:00Z",
    dueDate: "",
    dueTime: "",
    ...changes,
  };
}
const today = "2027-03-14";
const due = { dueDate: today, dueTime: "13:00" };
const finished = row("Finished", {
  status: "completed",
  dueDate: "2027-03-13",
  dueTime: "09:00",
});
function show(tasks: Task[], loading = false, loadError = "") {
  const props = {
    tasks,
    loading,
    loadError,
    retry: vi.fn(),
    onCreate: vi.fn(),
    onEdit: vi.fn(),
  };
  render(<Dashboard {...props} />);
  return props;
}
function count(label: string) {
  return screen.getByText(label, { selector: "dt" }).nextElementSibling
    ?.textContent;
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(today + "T12:00:00"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe("dashboard", () => {
  it("withholds creation and progress during loading", () => {
    show([], true);
    expect(screen.getByRole("status").textContent).toMatch(
      /loading dashboard/i,
    );
    expect(screen.queryByRole("button", { name: "New Task" })).toBeNull();
    expect(screen.queryByText("0%")).toBeNull();
  });
  it("offers a retry for a failed load", () => {
    const props = show([], false, "Offline");
    expect(screen.getByRole("alert").textContent).toContain("Offline");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(props.retry).toHaveBeenCalledOnce();
  });
  it("offers creation from the empty state", () => {
    const props = show([]);
    expect(screen.getByText("No tasks yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "New Task" }));
    expect(props.onCreate).toHaveBeenCalledOnce();
  });
  it("counts each open deadline exactly once, excluding completed tasks", () => {
    show([
      finished,
      row("Late", { ...due, dueTime: "11:59" }),
      row("Later", { ...due, status: "in_progress" }),
      row("Midnight", { dueDate: "2027-03-15", dueTime: "00:00" }),
      row("Optional"),
    ]);
    expect(screen.getByText("20%")).toBeTruthy();
    expect(["Pending", "In progress", "Completed"].map(count)).toEqual([
      "3",
      "1",
      "1",
    ]);
    expect(
      ["Overdue", "Due later today", "Tomorrow or later", "No deadline"].map(
        count,
      ),
    ).toEqual(["1", "1", "1", "1"]);
    expect(screen.queryByText("Finished")).toBeNull();
  });
  it("rounds progress and updates overdue tasks every 30 seconds", () => {
    show([
      finished,
      row("Current", { ...due, dueTime: "12:00" }),
      row("Other"),
    ]);
    expect(screen.getByText("33%")).toBeTruthy();
    expect(count("Overdue")).toBe("0");
    act(() => {
      vi.advanceTimersByTime(30000);
    });
    expect(count("Overdue")).toBe("1");
  });
  it("refreshes at midnight when the window regains focus", () => {
    show([row("Tomorrow", { dueDate: "2027-03-15", dueTime: "09:00" })]);
    expect(count("Tomorrow or later")).toBe("1");
    vi.setSystemTime(new Date("2027-03-15T00:01:00"));
    fireEvent.focus(window);
    expect(count("Due later today")).toBe("1");
  });
  it("limits the queue to five, sorts by deadline then priority and edits the selected task", () => {
    const urgent = row("Urgent", { ...due, priority: "critical" });
    const props = show([
      row("No date"),
      row("Low", { ...due, priority: "low" }),
      urgent,
      row("First", { ...due, dueTime: "12:30" }),
      row("High", { ...due, priority: "high" }),
      row("Medium", due),
    ]);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(5);
    ["First", "Urgent", "High", "Medium", "Low"].forEach((label, i) =>
      expect(items[i].textContent?.startsWith(label)).toBe(true),
    );
    fireEvent.click(screen.getByRole("button", { name: /Urgent/ }));
    expect(props.onEdit).toHaveBeenCalledWith(urgent);
  });
  it("reports completion with no queued tasks", () => {
    show([finished]);
    expect(screen.getByText("100%")).toBeTruthy();
    expect(screen.getByText("All caught up")).toBeTruthy();
    expect(screen.queryByRole("listitem")).toBeNull();
  });
  it("warns when the API page may be incomplete", () => {
    show(Array.from({ length: 100 }, (_, i) => row("Task " + i)));
    expect(screen.getByText(/100 loaded tasks/i)).toBeTruthy();
  });
});

// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import MainWorkspace from "@/components/main/MainWorkspace";
import { tasksApi } from "@/lib/tasks";
import { formatTaskTimestamp } from "@/lib/taskDisplay";
import type { Task } from "@/types/taskType";

vi.mock("@/components/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "viewer" } }),
}));
vi.mock("@/context/ThemeContext", async () => {
  const { defaults } = await import("@/lib/preferences");
  return { useThemeContext: () => ({ preferences: defaults }) };
});
vi.mock("@/lib/tasks", () => ({
  tasksApi: { getTasks: vi.fn(), updateTask: vi.fn() },
}));
vi.mock("@/lib/taskDisplay", { spy: true });
afterEach(cleanup);

it("avoids reformatting unchanged rows during optimistic updates and confirmation", async () => {
  const rows: Task[] = Array.from({ length: 100 }, (_, i) => ({
    id: String(i),
    title: "Task " + i,
    description: "",
    priority: "medium",
    status: "pending",
    createdAt: new Date(Date.UTC(2027, 0, 1, 0, i)).toISOString(),
    dueDate: "",
    dueTime: "",
  }));
  const unchanged = new Set(rows.slice(1).map((row) => row.createdAt));
  const format = vi.mocked(formatTaskTimestamp);
  const count = () =>
    format.mock.calls.filter(([stamp]) => unchanged.has(stamp)).length;
  const api = vi.mocked(tasksApi);
  api.getTasks.mockResolvedValueOnce(rows);
  let resolve!: (task: Task) => void;
  api.updateTask.mockReturnValueOnce(
    new Promise<Task>((done) => {
      resolve = done;
    }),
  );
  render(<MainWorkspace activeCategory="Tasks" />);
  await screen.findByText("Task 0");
  expect(count()).toBeGreaterThanOrEqual(99);
  format.mockClear();
  fireEvent.click(screen.getByRole("button", { name: "Start Task 0" }));
  expect(screen.getByText("In progress")).toBeTruthy();
  const optimistic = count();
  format.mockClear();
  const started = {
    ...rows[0],
    status: "in_progress" as const,
    startedAt: "2027-01-02T00:00:00Z",
    title: "Confirmed",
  };
  await act(async () => resolve(started));
  expect(screen.getByText("Confirmed")).toBeTruthy();
  expect([optimistic, count()]).toEqual([0, 0]);
  api.updateTask.mockResolvedValueOnce({
    ...started,
    status: "completed",
    completedAt: "2027-01-03T00:00:00Z",
  });
  fireEvent.click(screen.getByRole("button", { name: "Complete Confirmed" }));
  await screen.findByText("Completed");
  expect(api.updateTask).toHaveBeenLastCalledWith("0", {
    completedAt: expect.any(String),
  });
});

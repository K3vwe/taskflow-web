import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/api";
import { tasksApi } from "@/lib/tasks";
import { backendTask } from "../../fixtures/task";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));
const request = vi.mocked(apiFetch);
const input = {
  title: "Review logs",
  description: "",
  priority: "high",
  dueDate: "",
  dueTime: "",
} as const;

function body() {
  const payload = request.mock.calls[0]?.[1]?.body;
  if (typeof payload !== "string")
    throw new Error("Expected a JSON request body");
  return JSON.parse(payload) as unknown;
}

describe("task service", () => {
  beforeEach(() => {
    request.mockReset();
  });

  it("forwards cancellation and adapts every result", async () => {
    const signal = new AbortController().signal;
    request.mockResolvedValueOnce([
      backendTask(),
      backendTask({ id: "task-2", status: "COMPLETED" }),
    ]);
    const result = await tasksApi.getTasks(signal);
    expect(request).toHaveBeenCalledWith("/api/v1/tasks/", { signal });
    expect(result.map((t) => t.status)).toEqual(["pending", "completed"]);
  });

  it("handles an empty workspace", async () => {
    request.mockResolvedValueOnce([]);
    await expect(tasksApi.getTasks()).resolves.toEqual([]);
  });

  it("encodes the ID as one path segment", async () => {
    request.mockResolvedValueOnce(backendTask());
    await tasksApi.getTask("a/b?c");
    expect(request).toHaveBeenCalledWith("/api/v1/tasks/a%2Fb%3Fc");
  });

  it("creates an unscheduled task without sending server-owned fields", async () => {
    request.mockResolvedValueOnce(backendTask({ priority: "HIGH" }));
    const draft = {
      ...input,
      id: "ignored",
      user_id: "ignored",
      status: "completed",
      startedAt: "ignored",
    };
    const result = await tasksApi.createTask(draft);
    expect(request).toHaveBeenCalledWith(
      "/api/v1/tasks/",
      expect.objectContaining({ method: "POST" }),
    );
    expect(body()).toEqual({
      title: input.title,
      description: "",
      priority: "HIGH",
      due_at: null,
    });
    expect(result.id).toBe("task-1");
  });

  it("serializes a summer deadline as UTC", async () => {
    request.mockResolvedValueOnce(backendTask());
    await tasksApi.createTask({
      ...input,
      dueDate: "2027-07-15",
      dueTime: "14:00",
    });
    expect(body()).toMatchObject({ due_at: "2027-07-15T19:00:00.000Z" });
  });

  it("leaves existing deadlines and status untouched on title edits", async () => {
    request.mockResolvedValueOnce(backendTask({ title: "Updated" }));
    const result = await tasksApi.updateTask("task-1", { title: "Updated" });
    expect(request).toHaveBeenCalledWith(
      "/api/v1/tasks/task-1",
      expect.objectContaining({ method: "PATCH" }),
    );
    expect(body()).toEqual({ title: "Updated" });
    expect(result.title).toBe("Updated");
  });

  it("sends explicit null when reopening a completed task", async () => {
    request.mockResolvedValueOnce(backendTask({ status: "IN_PROGRESS" }));
    const result = await tasksApi.updateTask("task-1", { completedAt: null });
    expect(body()).toEqual({ completed_at: null });
    expect(result.status).toBe("in_progress");
  });

  it("serializes start and completion timestamps using API field names", async () => {
    const startedAt = "2027-01-01T12:30:00Z",
      completedAt = "2027-01-01T14:30:00Z";
    request.mockResolvedValueOnce(backendTask({ status: "COMPLETED" }));
    await tasksApi.updateTask("task-1", { startedAt, completedAt });
    expect(body()).toEqual({
      started_at: startedAt,
      completed_at: completedAt,
    });
  });

  it("rejects incomplete deadlines before sending a request", async () => {
    await expect(
      tasksApi.updateTask("task-1", { dueDate: "2027-01-15" }),
    ).rejects.toThrow(/both a due date and time/i);
    expect(request).not.toHaveBeenCalled();
  });

  it("deletes only the selected task", async () => {
    request.mockResolvedValueOnce({ message: "Task deleted successfully" });
    await expect(tasksApi.deleteTask("task-1")).resolves.toBeUndefined();
    expect(request).toHaveBeenCalledWith("/api/v1/tasks/task-1", {
      method: "DELETE",
    });
  });

  it("propagates write failures without silently retrying", async () => {
    const error = new Error("Connection lost");
    request.mockRejectedValueOnce(error);
    await expect(tasksApi.createTask(input)).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(1);
  });
});

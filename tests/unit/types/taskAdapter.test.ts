import { describe, expect, it } from "vitest";
import { adaptTaskFromData } from "@/types/taskAdapter";
import { backendTask } from "../../fixtures/task";

describe("backend task adapter", () => {
  it("normalizes nullable fields and omits the account ID", () => {
    expect(adaptTaskFromData(backendTask())).toStrictEqual({
      id: "task-1",
      title: "Review logs",
      description: "",
      priority: "medium",
      status: "pending",
      createdAt: "2027-01-01T12:00:00Z",
      startedAt: undefined,
      completedAt: undefined,
      dueDate: "",
      dueTime: "",
    });
  });

  it.each([
    ["CRITICAL", "critical"],
    ["HIGH", "high"],
    ["MEDIUM", "medium"],
    ["LOW", "low"],
  ] as const)("maps priority %s", (priority, expected) => {
    expect(adaptTaskFromData(backendTask({ priority })).priority).toBe(
      expected,
    );
  });

  it.each([
    ["PENDING", "pending"],
    ["IN_PROGRESS", "in_progress"],
    ["COMPLETED", "completed"],
  ] as const)("maps status %s", (status, expected) => {
    expect(adaptTaskFromData(backendTask({ status })).status).toBe(expected);
  });

  it("converts the deadline to Chicago time but keeps event timestamps intact", () => {
    const row = backendTask({
      description: "Check errors",
      status: "COMPLETED",
      due_at: "2027-07-16T00:30:00Z",
      started_at: "2027-07-15T10:00:00Z",
      completed_at: "2027-07-15T11:00:00Z",
    });
    expect(adaptTaskFromData(row)).toMatchObject({
      description: row.description,
      dueDate: "2027-07-15",
      dueTime: "19:30",
      startedAt: row.started_at,
      completedAt: row.completed_at,
    });
  });

  it("rejects malformed timestamps instead of hiding a deadline", () => {
    expect(() => adaptTaskFromData(backendTask({ due_at: "invalid" }))).toThrow(
      /invalid deadline/i,
    );
  });
});

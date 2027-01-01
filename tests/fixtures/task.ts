import type { BackendTask } from "@/types/backendTask";

export function backendTask(overrides: Partial<BackendTask> = {}): BackendTask {
  return {
    id: "task-1",
    user_id: "user-1",
    title: "Review logs",
    description: null,
    priority: null,
    status: "PENDING",
    created_at: "2027-01-01T12:00:00Z",
    due_at: null,
    started_at: null,
    completed_at: null,
    ...overrides,
  };
}

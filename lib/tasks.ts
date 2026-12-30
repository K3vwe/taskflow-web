import type { BackendTask } from "@/types/backendTask";
import type { CreateTaskInput, UpdateTaskInput } from "@/types/taskType";
import { adaptTaskFromData } from "@/types/taskAdapter";
import { apiFetch } from "./api";

const collection = "/api/v1/tasks";
const item = (id: string) => `${collection}/${encodeURIComponent(id)}`;

const priorities = {
  critical: "CRITICAL",
  high: "HIGH",
  medium: "MEDIUM",
  low: "LOW",
} satisfies Record<CreateTaskInput["priority"], BackendTask["priority"]>;

type TaskChanges = UpdateTaskInput & {
  startedAt?: string | null;
  completedAt?: string | null;
};

// Whitelist writable fields. Omitted PATCH fields stay unchanged.
function requestBody(input: TaskChanges): string {
  const { title, description, priority, dueDate, dueTime } = input;
  let dueAt: string | null | undefined;

  if (dueDate !== undefined || dueTime !== undefined) {
    if (dueDate === "" && dueTime === "") {
      dueAt = null;
    } else if (dueDate && dueTime) {
      dueAt = `${dueDate}T${dueTime}`;
    } else {
      throw new Error("Provide both a due date and time, or clear both.");
    }
  }

  return JSON.stringify({
    title,
    description,
    priority: priority === undefined ? undefined : priorities[priority],
    due_at: dueAt,
    started_at: input.startedAt,
    completed_at: input.completedAt,
  });
}
export const tasksApi = {
  async getTasks(signal?: AbortSignal) {
    const rows = await apiFetch<BackendTask[]>(collection, { signal });
    return rows.map(adaptTaskFromData);
  },

  async getTask(id: string) {
    return adaptTaskFromData(await apiFetch<BackendTask>(item(id)));
  },

  async createTask(input: CreateTaskInput) {
    const { title, description, priority, dueDate, dueTime } = input;
    const row = await apiFetch<BackendTask>(collection, {
      method: "POST",
      body: requestBody({ title, description, priority, dueDate, dueTime }),
    });
    return adaptTaskFromData(row);
  },

  async updateTask(id: string, changes: TaskChanges) {
    const row = await apiFetch<BackendTask>(item(id), {
      method: "PATCH",
      body: requestBody(changes),
    });
    return adaptTaskFromData(row);
  },



  async deleteTask(id: string): Promise<void> {
    await apiFetch<void>(item(id), { method: "DELETE" });
  },
};
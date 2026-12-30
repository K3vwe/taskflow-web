import { Task, TaskPriority, TaskStatus } from "@/types/taskType";
import { BackendTask } from "@/types/backendTask";

const priorityMap: Record<NonNullable<BackendTask["priority"]>, TaskPriority> = {
  CRITICAL: "critical",
  HIGH: "high",
  MEDIUM: "medium",
  LOW: "low",
};

const statusMap: Record<BackendTask["status"], TaskStatus> = {
  PENDING: "pending",
  IN_PROGRESS: "in_progress",
  COMPLETED: "completed",
};

export const adaptTaskFromData = (backendTask: BackendTask): Task => {
  const dueDateTime = backendTask.due_at
    ? backendTask.due_at.split("T")
    : [];

  return {
    id: backendTask.id,
    title: backendTask.title,
    description: backendTask.description ?? "",

    priority: priorityMap[backendTask.priority ?? "MEDIUM"],
    status: statusMap[backendTask.status] ?? "pending",

    createdAt: backendTask.created_at,
    startedAt: backendTask.started_at || undefined,
    completedAt: backendTask.completed_at || undefined,

    dueDate: dueDateTime[0] || "",
    dueTime: dueDateTime[1]?.slice(0, 5) || "",
  };
};
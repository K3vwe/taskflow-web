import type { TaskPriority } from "@/types/taskType";

export const PRIORITY_DOT_CLASSES: Record<TaskPriority, string> = {
  critical: "bg-[#b91c1c]",
  high: "bg-[#c75a00]",
  medium: "bg-[#d4a017]",
  low: "bg-[#2563EB]",
};

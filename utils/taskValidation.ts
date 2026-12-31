import type { CreateTaskInput } from "@/types/taskType";
import { toUtcDateTime } from "./date";

type TaskFields = Pick<CreateTaskInput, "title" | "dueDate" | "dueTime">;

export function validateTaskFields(
  { title, dueDate, dueTime }: TaskFields,
  hadDeadline = false,
) {
  const name = title.trim();
  const titleError = !name
    ? "Enter a task title."
    : Array.from(name).length > 255
      ? "Use at most 255 characters."
      : "";

  let deadlineError = "";
  if (!dueDate && dueTime) {
    deadlineError = "Choose a date or clear the time.";
  } else if (!dueDate && hadDeadline) {
    // The current PATCH endpoint ignores null deadlines.
    deadlineError =
      "You can change an existing deadline, but cannot remove it yet.";
  } else if (dueDate && !dueTime) {
    deadlineError = "Choose a time or clear the date.";
  } else if (dueDate) {
    try {
      toUtcDateTime(dueDate, dueTime);
    } catch {
      deadlineError = "Choose a valid local date and time.";
    }
  }
  return { name, titleError, deadlineError };
}

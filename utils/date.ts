const taskDateFormatter = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

export function formatTaskDate(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return taskDateFormatter.format(date);
}

export function toLocalDateTime(timestamp: string | null) {
  if (!timestamp) {
    return { dueDate: "", dueTime: "" };
  }

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid deadline timestamp");
  }

  const pad = (value: number) => String(value).padStart(2, "0");

  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());

  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());

  return {
    dueDate: `${year}-${month}-${day}`,
    dueTime: `${hours}:${minutes}`,
  };
}

export function toUtcDateTime(
  dueDate: string,
  dueTime: string
): string | null {
  if (!dueDate && !dueTime) {
    return null;
  }

  if (!dueDate || !dueTime) {
    throw new Error("Provide both a due date and time.");
  }

  const date = new Date(`${dueDate}T${dueTime}`);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid deadline");
  }

  const local = toLocalDateTime(date.toISOString());

  if (local.dueDate !== dueDate || local.dueTime !== dueTime) {
    throw new Error("This local date or time does not exist.");
  }

  return date.toISOString();
}
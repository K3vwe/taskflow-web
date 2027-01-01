import type { Preferences } from "@/lib/preferences";
import {
  Check,
  Play,
  Undo2,
  Clock3,
  CircleDot,
  CircleCheck,
} from "lucide-react";

export const stages = {
  pending: {
    label: "Pending",
    action: "Start",
    Icon: Play,
    Badge: Clock3,
    colors:
      "bg-[#fef3c7] text-[#854000] border-[#e6ac37] dark:bg-[#442c08] dark:text-[#ffda80] dark:border-[#ac7b21]",
  },
  in_progress: {
    label: "In progress",
    action: "Complete",
    Icon: Check,
    Badge: CircleDot,
    colors:
      "bg-[#dbeafe] text-[#174796] border-[#88b4fa] dark:bg-[#142f59] dark:text-[#b4d8ff] dark:border-[#5289d1]",
  },
  completed: {
    label: "Completed",
    action: "Reopen",
    Icon: Undo2,
    Badge: CircleCheck,
    colors:
      "bg-[#dcfce7] text-[#126037] border-[#65c998] dark:bg-[#093d2d] dark:text-[#91f4bf] dark:border-[#399a73]",
  },
} as const;
const pad = (n: number) => String(n).padStart(2, "0");
const calendarDay = (d: Date) =>
  Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
export function formatTaskTimestamp(value: string, p: Preferences) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Date unavailable";
  const year = d.getFullYear(),
    month = pad(d.getMonth() + 1),
    day = pad(d.getDate()),
    hour = d.getHours();
  let date =
    p.date === "YYYY-MM-DD"
      ? year + "-" + month + "-" + day
      : p.date === "DD/MM/YYYY"
        ? day + "/" + month + "/" + year
        : month + "/" + day + "/" + year;
  if (p.relative) {
    const delta = (calendarDay(d) - calendarDay(new Date())) / 86400000;
    date = ["Yesterday", "Today", "Tomorrow"][delta + 1] ?? date;
  }
  const time =
    p.clock === "24-hour"
      ? pad(hour) + ":" + pad(d.getMinutes())
      : (hour % 12 || 12) +
        ":" +
        pad(d.getMinutes()) +
        (hour < 12 ? " AM" : " PM");
  return date + " · " + time;
}

"use client";
import type { Task } from "@/types/taskType";
import type { Preferences } from "@/lib/preferences";
import { useThemeContext } from "@/context/ThemeContext";
import { PRIORITY_DOT_CLASSES } from "@/lib/taskPriority";
import {
  Check,
  Play,
  Undo2,
  Clock3,
  CircleDot,
  CircleCheck,
} from "lucide-react";

type Props = {
  task: Task;
  onToggle: (id: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
};
const stages = {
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
function format(value: string, p: Preferences) {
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
export default function TaskItem({ task, onToggle, onEdit, onDelete }: Props) {
  const { preferences: p } = useThemeContext();
  const { label, action, Icon, Badge, colors } = stages[task.status];
  const done = task.status === "completed";
  return (
    <article
      className={`flex flex-wrap items-center gap-3 rounded-xl border border-(--line) bg-(--surface) ${p.density === "Compact" ? "px-3 py-2" : "p-4"}`}
    >
      <button
        type="button"
        aria-label={action + " " + task.title}
        title={action}
        onClick={() => onToggle(task.id)}
        className="grid size-10 shrink-0 place-items-center rounded-full border border-(--secondary) hover:bg-(--secondary)/10"
      >
        <Icon size={17} aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-[1_1_15rem]">
        <div className="flex flex-wrap items-center gap-2">
          <h2
            className={`min-w-0 break-words font-medium ${done ? "line-through" : ""}`}
          >
            {task.title}
          </h2>
          <span
          data-status={task.status}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${colors} ${p.contrast ? "ring-1 ring-current" : ""}`}
          >
            <Badge aria-hidden="true" size={14} strokeWidth={2.4} />
            {label}
          </span>
        </div>
        {p.descriptions && task.description && (
          <p className="mt-1 whitespace-pre-wrap break-words text-sm">
            {task.description}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-(--secondary)">
          <span className="flex items-center gap-1.5 capitalize">
            <span
              aria-hidden="true"
              data-priority={task.priority}
              className={`size-2.5 rounded-full ${PRIORITY_DOT_CLASSES[task.priority]}`}
            />
            {task.priority} priority
          </span>
          <span>
            {task.dueDate && task.dueTime
              ? "Due " + format(task.dueDate + "T" + task.dueTime, p)
              : "No due date"}
          </span>
          {p.created && <span>Created {format(task.createdAt, p)}</span>}
          {p.started && task.startedAt && (
            <span>Started {format(task.startedAt, p)}</span>
          )}
          {p.finished && task.completedAt && (
            <span>Completed {format(task.completedAt, p)}</span>
          )}
        </div>
        </div>
      <div className="ml-auto flex gap-1 text-sm font-medium">
        <button
          type="button"
          className="rounded-lg border border-(--line) px-3 py-2"
          onClick={() => onEdit(task)}
        >
          Edit
        </button>
        <button
          type="button"
          data-tone="danger"
          className="rounded-lg px-3 py-2"
          onClick={() => {
            if (
              !p.confirmDelete ||
              window.confirm("Delete “" + task.title + "”?")
            )
              onDelete(task.id);
          }}
        >
          Delete
        </button>
      </div>
    </article>
  );
}
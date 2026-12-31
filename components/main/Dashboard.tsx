import { useEffect, useState } from "react";
import { Plus, ChevronRight, CalendarDays, ListChecks } from "lucide-react";
import { useThemeContext } from "@/context/ThemeContext";
import { stages, formatTaskTimestamp } from "@/lib/taskDisplay";
import { PRIORITY_DOT_CLASSES } from "@/lib/taskPriority";
import type { Task } from "@/types/taskType";

type Props = {
  tasks: Task[];
  loading: boolean;
  loadError: string;
  retry: () => void;
  onCreate: () => void;
  onEdit: (task: Task) => void;
};
const panel = "rounded-2xl border border-(--line) bg-(--surface) p-5 sm:p-6";
const priority = { critical: 0, high: 1, medium: 2, low: 3 };
const states = ["pending", "in_progress", "completed"] as const;

export default function Dashboard({
  tasks,
  loading,
  loadError,
  retry,
  onCreate,
  onEdit,
}: Props) {
  const { preferences } = useThemeContext();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const id = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const counts = { pending: 0, in_progress: 0, completed: 0 };
  for (const t of tasks) counts[t.status]++;
  const percent = tasks.length
    ? Math.round((100 * counts.completed) / tasks.length)
    : 0;
  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  ).getTime();
  const open = tasks
    .filter((t) => t.status !== "completed")
    .map((task) => {
      const stamp =
        task.dueDate && task.dueTime ? task.dueDate + "T" + task.dueTime : "";
      const time = Date.parse(stamp);
      return { task, stamp, due: Number.isFinite(time) ? time : Infinity };
    })
    .sort(
      (a, b) =>
        a.due - b.due || priority[a.task.priority] - priority[b.task.priority],
    );
  const overdue = open.filter((x) => x.due < now.getTime()).length;
  const today = open.filter(
    (x) => x.due >= now.getTime() && x.due < tomorrow,
  ).length;
  const upcoming = open.filter(
    (x) => x.due >= tomorrow && Number.isFinite(x.due),
  ).length;
  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-7">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-(--secondary)">
            {now.toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>
        {!loading && !loadError && (
          <button
            type="button"
            onClick={onCreate}
            className="flex min-h-11 items-center gap-2 rounded-xl bg-(--primary) px-4 text-sm font-semibold text-white"
          >
            <Plus size={17} aria-hidden />
            New Task
          </button>
        )}
      </header>
      {loadError ? (
        <div role="alert" className={panel}>
          {loadError}{" "}
          <button type="button" className="underline" onClick={retry}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <p role="status">Loading dashboard…</p>
      ) : !tasks.length ? (
        <div className={panel + " py-14 text-center"}>
          <ListChecks
            aria-hidden
            className="mx-auto mb-3 text-(--secondary)"
            size={32}
          />
          <h2 className="font-semibold">No tasks yet</h2>
          <p className="mt-1 text-sm text-(--secondary)">
            Add your first task to track progress and deadlines here.
          </p>
        </div>
      ) : (
        <>
          {tasks.length >= 100 && (
            <p className="text-sm text-(--secondary)">
              Showing {tasks.length} loaded tasks. Your account may have more.
            </p>
          )}
          <div className="grid gap-5 md:grid-cols-2">
            <section className={panel}>
              <h2 className="font-semibold">Task progress</h2>
              <div className="mt-5 flex flex-wrap items-center justify-around gap-5">
                <div className="relative grid size-32 shrink-0 place-items-center">
                  <svg
                    aria-hidden
                    viewBox="0 0 100 100"
                    className="absolute inset-0 size-full -rotate-90"
                    fill="none"
                    strokeWidth="8"
                  >
                    <circle cx="50" cy="50" r="44" stroke="var(--line)" />
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      stroke="var(--success)"
                      pathLength="100"
                      strokeDasharray={percent + " 100"}
                    />
                  </svg>
                  <div className="text-center">
                    <p className="text-2xl font-semibold">{percent}%</p>
                    <p className="text-xs text-(--secondary)">complete</p>
                  </div>
                </div>
                <dl className="min-w-36 flex-1 space-y-3">
                  {states.map((status) => {
                    const { Badge, label, colors } = stages[status];
                    return (
                      <div
                        key={status}
                        className="flex items-center justify-between gap-2"
                      >
                        <dt
                          className={
                            "inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-semibold " +
                            colors
                          }
                        >
                          <Badge size={14} aria-hidden />
                          {label}
                        </dt>
                        <dd className="font-semibold tabular-nums">
                          {counts[status]}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            </section>
            <section className={panel}>
              <h2 className="flex items-center gap-2 font-semibold">
                <CalendarDays size={18} aria-hidden />
                Open deadlines
              </h2>
              <dl className="mt-3 divide-y divide-(--line)">
                {[
                  ["Overdue", overdue],
                  ["Due later today", today],
                  ["Tomorrow or later", upcoming],
                  ["No deadline", open.length - overdue - today - upcoming],
                ].map(([label, n]) => (
                  <div
                    key={label}
                    className={
                      "flex items-center justify-between py-2 text-sm " +
                      (label === "Overdue" && n
                        ? "font-semibold text-(--danger)"
                        : "")
                    }
                  >
                    <dt>{label}</dt>
                    <dd className="font-semibold tabular-nums">{n}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
          <section className={panel}>
            <h2 className="font-semibold">
              {open.length ? "Up next" : "All caught up"}
            </h2>
            <p className="mt-1 text-sm text-(--secondary)">
              {open.length
                ? "Next " +
                  Math.min(5, open.length) +
                  " of " +
                  open.length +
                  " open, ordered by deadline then priority."
                : "All tasks are complete."}
            </p>
            <ul className="mt-3 divide-y divide-(--line)">
              {open.slice(0, 5).map(({ task, stamp, due }) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => onEdit(task)}
                    className="flex w-full items-center gap-3 rounded-lg px-1 py-3 text-left hover:bg-(--secondary)/10"
                  >
                    <span
                      aria-hidden
                      className={
                        "size-2.5 shrink-0 rounded-full " +
                        PRIORITY_DOT_CLASSES[task.priority]
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium [overflow-wrap:anywhere]">
                        {task.title}
                      </span>
                      <span className="text-xs text-(--secondary)">
                        <span className="capitalize">{task.priority}</span>{" "}
                        priority · {stages[task.status].label}
                      </span>
                    </span>
                    <span
                      className={
                        "max-w-[42%] text-right text-xs " +
                        (due < now.getTime()
                          ? "text-(--danger)"
                          : "text-(--secondary)")
                      }
                    >
                      {due < now.getTime() && (
                        <strong className="block">Overdue</strong>
                      )}
                      {Number.isFinite(due)
                        ? formatTaskTimestamp(stamp, preferences)
                        : "No deadline"}
                    </span>
                    <ChevronRight size={16} aria-hidden className="shrink-0" />
                    <span className="sr-only">Edit task</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

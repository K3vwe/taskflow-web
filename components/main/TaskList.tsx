"use client";
import { memo, useLayoutEffect, useMemo, useRef } from "react";
import type { Task } from "@/types/taskType";
import { useThemeContext } from "@/context/ThemeContext";
import SkeletonLoader from "./SkeletonLoader";
import EmptyState from "./EmptyState";
import TaskItem from "./TaskItem";

type Props = {
  tasks: Task[];
  isLoading: boolean;
  onToggle: (id: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
};
const TaskRow = memo(TaskItem);

type Actions = Pick<Props, "onToggle" | "onEdit" | "onDelete">;

// Rows can keep their event handlers while the parent supplies fresh task state.
function useRowActions(actions: Actions) {
  const latest = useRef(actions);
  useLayoutEffect(() => {
    latest.current = actions;
  }, [actions]);

  return useMemo<Actions>(
    () => ({
      onToggle: (id) => latest.current.onToggle(id),
      onEdit: (task) => latest.current.onEdit(task),
      onDelete: (id) => latest.current.onDelete(id),
    }),
    [],
  );
}

const status = { in_progress: 0, pending: 1, completed: 2 };
const priority = { critical: 0, high: 1, medium: 2, low: 3 };
export default function TaskList({ tasks, isLoading, ...actions }: Props) {
  const {
    preferences: { sort, direction, completed, density },
  } = useThemeContext();
  const rowActions = useRowActions(actions);
  const visible = useMemo(() => {
    const sign = direction === "Ascending" ? 1 : -1;
    const rows = tasks.filter((t) => completed || t.status !== "completed");
    return rows.sort((a, b) => {
      const newest = Date.parse(b.createdAt) - Date.parse(a.createdAt);
      if (sort === "Created") return -sign * newest;
      if (sort === "Due date") {
        if (!a.dueDate || !b.dueDate)
          return Number(!a.dueDate) - Number(!b.dueDate) || newest;
        return (
          sign * (a.dueDate + a.dueTime).localeCompare(b.dueDate + b.dueTime) ||
          newest
        );
      }
      const diff =
        sort === "Priority"
          ? priority[a.priority] - priority[b.priority]
          : status[a.status] - status[b.status];
      return sign * diff || newest;
    });
  }, [tasks, completed, direction, sort]);
  if (isLoading) return <SkeletonLoader />;
  if (!tasks.length) return <EmptyState />;
  if (!visible.length)
    return (
      <p role="status">
        Completed tasks are hidden. Show them in Settings → Tasks.
      </p>
    );
  return (
    <div className={density === "Compact" ? "space-y-1" : "space-y-3"}>
      {visible.map((task) => (
        <TaskRow key={task.id} task={task} {...rowActions} />
      ))}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { tasksApi } from "@/lib/tasks";
import { ApiError } from "@/lib/api";
import type { Task, CreateTaskInput, UpdateTaskInput } from "@/types/taskType";

function message(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.detail : fallback;
}

// Mount once per signed-in account. The workspace keys this hook by user ID.
export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(new Set<string>());

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    tasksApi.getTasks(signal).then(
      rows => {
        if (signal.aborted) return;
        setTasks(rows);
        setLoading(false);
      },
      cause => {
        if (signal.aborted) return;
        setLoadError(message(cause, "Could not load your tasks."));
        setLoading(false);
      }
    );
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setLoadError("");
    setLoading(true);
    setAttempt(n => n + 1);
  }

  function replace(row: Task) {
    setTasks(previous => previous.map(t => t.id === row.id ? row : t));
  }

  async function run(key: string, operation: () => Promise<void>) {
    if (pending.current.has(key)) {
      setError("A change is already in progress. Wait for it to finish.");
      return;
    }
    pending.current.add(key);
    setError("");
    try {
      await operation();
    } catch (cause) {
      setError(message(cause, "Could not confirm the change. Refresh to check before retrying."));
    } finally {
      pending.current.delete(key);
    }
  }

  async function toggle(id: string) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    return run(id, async () => {
      const now = new Date().toISOString();
      const changes = task.completedAt
        ? { completedAt: null }
        : task.startedAt ? { completedAt: now } : { startedAt: now };
      replace({
        ...task,
        ...changes,
        status: task.startedAt && !task.completedAt ? "completed" : "in_progress",
      });
      try {
        replace(await tasksApi.updateTask(id, changes));
      } catch (cause) {
        replace(task);
        throw cause;
      }
    });
  }

  function create(input: CreateTaskInput) {
    return run("create", async () => {
      const row = await tasksApi.createTask(input);
      setTasks(previous => [row, ...previous]);
    });
  }

  function edit(input: Task) {
    return run(input.id, async () => {
      const original = tasks.find(t => t.id === input.id);
      if (!original) {
        setError("This task is no longer available.");
        return;
      }
      const { title, description, priority, dueDate, dueTime } = input;
      const changes: UpdateTaskInput = {};
      if (title !== original.title) changes.title = title;
      if (description !== original.description) changes.description = description;
      if (priority !== original.priority) changes.priority = priority;
      if (dueDate !== original.dueDate || dueTime !== original.dueTime) {
        // The current FastAPI PATCH handler ignores an explicit null deadline.
        if (!dueDate && !dueTime) {
          setError("Removing deadlines is not supported yet. No changes were sent.");
          return;
        }
        changes.dueDate = dueDate;
        changes.dueTime = dueTime;
      }
      if (Object.keys(changes).length) {
        replace(await tasksApi.updateTask(input.id, changes));
      }
    });
  }

  function remove(id: string) {
    return run(id, async () => {
      await tasksApi.deleteTask(id);
      setTasks(previous => previous.filter(t => t.id !== id));
    });
  }

  return { tasks, loading, error, loadError, retry, create, edit, toggle, remove };
}

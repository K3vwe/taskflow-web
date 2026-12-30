"use client";

import { useEffect, useRef, useState } from "react";
import { tasksApi } from "@/lib/tasks";
import { ApiError } from "@/lib/api";
import type { Task, CreateTaskInput, UpdateTaskInput } from "@/types/taskType";

export type SaveResult = { ok: true } | { ok: false; message: string };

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

  async function run(key: string, operation: () => Promise<void>): Promise<SaveResult> {
    if (pending.current.has(key)) {
      return { ok: false, message: "A change is already in progress. Try again shortly." };
    }
    pending.current.add(key);
    setError("");
    try {
      await operation();
      return { ok: true };
    } catch (cause) {
      return {
        ok: false,
        message: message(cause, "Save unconfirmed. Check your tasks before retrying to avoid duplicates."),
      };
    } finally {
      pending.current.delete(key);
    }
  }

  async function listAction(key: string, operation: () => Promise<void>) {
    const result = await run(key, operation);
    if (!result.ok) setError(result.message);
  }

  async function toggle(id: string) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    return listAction(id, async () => {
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

  async function edit(input: Task): Promise<SaveResult> {
    const original = tasks.find(t => t.id === input.id);
    if (!original) return { ok: false, message: "This task is no longer available." };

    const { title, description, priority, dueDate, dueTime } = input;
    const changes: UpdateTaskInput = {};
    if (title !== original.title) changes.title = title;
    if (description !== original.description) changes.description = description;
    if (priority !== original.priority) changes.priority = priority;
    if (dueDate !== original.dueDate || dueTime !== original.dueTime) {
      if (!dueDate && !dueTime) {
        return { ok: false, message: "Removing an existing deadline is not supported yet." };
      }
      changes.dueDate = dueDate;
      changes.dueTime = dueTime;
    }
    return run(input.id, async () => {
      if (Object.keys(changes).length) {
        replace(await tasksApi.updateTask(input.id, changes));
      }
    });
  }

  function remove(id: string) {
    return listAction(id, async () => {
      await tasksApi.deleteTask(id);
      setTasks(previous => previous.filter(t => t.id !== id));
    });
  }

  return { tasks, loading, error, loadError, retry, create, edit, toggle, remove };
}

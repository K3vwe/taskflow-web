"use client";

import { useThemeContext } from "@/context/ThemeContext";
import { useId, useRef, useState, type FormEvent } from "react";
import type { CreateTaskInput, Task, TaskPriority } from "@/types/taskType";
import type { SaveResult } from "@/hooks/useTasks";
import { PRIORITY_DOT_CLASSES } from "@/lib/taskPriority";
import { toUtcDateTime } from "@/utils/date";

export interface TaskFormProps {
  task?: Task;
  onSave: (values: CreateTaskInput) => Promise<SaveResult>;
  onClose: () => void;
}

const priorities: TaskPriority[] = ["critical", "high", "medium", "low"];
const field =
  "mt-1 block w-full min-w-0 rounded-md border border-(--secondary) bg-transparent p-2 focus-visible:outline-2 focus-visible:outline-(--primary)";

export default function TaskForm({ task, onSave, onClose }: TaskFormProps) {
  const id = useId();
  const { preferences } = useThemeContext();
  const lock = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [titleError, setTitleError] = useState("");
  const [deadlineError, setDeadlineError] = useState("");
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [priority, setPriority] = useState<TaskPriority>(
    task?.priority ?? preferences.priority,
  );
  const [dueDate, setDate] = useState(task?.dueDate ?? "");
  const [dueTime, setTime] = useState(task?.dueTime ?? "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const name = title.trim();
    const invalidTitle = !name
      ? "Enter a task title."
      : Array.from(name).length > 255
        ? "Use at most 255 characters."
        : "";
    let invalidDeadline = "";
    if (!dueDate && task?.dueDate) {
      invalidDeadline =
        "You can change an existing deadline, but cannot remove it yet.";
    } else if (dueDate && !dueTime) {
      invalidDeadline = "Choose a time or clear the date.";
    } else if (dueDate) {
      try {
        toUtcDateTime(dueDate, dueTime);
      } catch {
        invalidDeadline = "Choose a valid local date and time.";
      }
    }
    setTitleError(invalidTitle);
    setDeadlineError(invalidDeadline);
    setError("");
    if (invalidTitle || invalidDeadline) {
      const target = invalidTitle ? "title" : dueDate ? "time" : "date";
      event.currentTarget
        .querySelector<HTMLInputElement>(`[name="${target}"]`)
        ?.focus();
      return;
    }

    lock.current = true;
    setSaving(true);
    try {
      const result = await onSave({
        title: name,
        description,
        priority,
        dueDate,
        dueTime,
      });
      if (result.ok) onClose();
      else setError(result.message);
    } catch {
      setError("Save unconfirmed. Check your task list before retrying.");
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate aria-busy={saving}>
      <fieldset disabled={saving} className="grid min-w-0 gap-4 text-sm">
        <div>
          <label htmlFor={id + "-title"}>Title</label>
          <input
            id={id + "-title"}
            name="title"
            className={field}
            required
            value={title}
            aria-invalid={!!titleError}
            aria-describedby={titleError ? id + "-title-error" : undefined}
            onChange={(e) => {
              setTitle(e.target.value);
              setTitleError("");
            }}
          />
          {titleError && (
            <p id={id + "-title-error"} role="alert">
              {titleError}
            </p>
          )}
        </div>
        <label>
          Description
          <textarea
            className={field}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <fieldset>
          <legend>Priority</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {priorities.map((p) => (
              <label
                key={p}
                className={`flex cursor-pointer items-center gap-2 rounded-md border p-2 capitalize ${priority === p ? "border-(--primary)" : "border-(--secondary)"}`}
              >
                <input
                  type="radio"
                  name="priority"
                  value={p}
                  checked={priority === p}
                  onChange={() => setPriority(p)}
                />
                <span
                  aria-hidden="true"
                  className={`h-3 w-3 rounded-full ${PRIORITY_DOT_CLASSES[p]}`}
                />
                {p}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="min-w-0">
              Due date
              <input
                name="date"
                type="date"
                className={field}
                value={dueDate}
                aria-invalid={!!deadlineError}
                aria-describedby={id + "-deadline"}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (!e.target.value) setTime("");
                  setDeadlineError("");
                }}
              />
            </label>
            <label className="min-w-0">
              Due time
              <input
                name="time"
                type="time"
                className={field}
                value={dueTime}
                disabled={!dueDate}
                aria-invalid={!!deadlineError}
                aria-describedby={id + "-deadline"}
                onChange={(e) => {
                  setTime(e.target.value);
                  setDeadlineError("");
                }}
              />
            </label>
          </div>
          <p
            id={id + "-deadline"}
            className="mt-2"
            role={deadlineError ? "alert" : undefined}
          >
            {deadlineError ||
              (task?.dueDate
                ? "Change the date and local time together. Removing deadlines is unavailable."
                : "Deadline optional. Choose both a date and local time, or leave both blank.")}
          </p>
        </div>
        {error && (
          <p role="alert" className="rounded-md border p-3 font-medium">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="rounded-md border px-4 py-2"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-(--primary) px-4 py-2 text-white"
          >
            {saving ? "Saving…" : task ? "Save Task" : "Create Task"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

"use client";

import { useEffect, useId, useRef } from "react";
import TaskForm, { type TaskFormProps } from "./TaskForm";

export default function TaskModal(props: TaskFormProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const previous = document.activeElement;
    node.showModal();
    node.querySelector("input")?.focus();
    return () => {
      node.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      onCancel={event => {
        event.preventDefault();
        if (!event.currentTarget.querySelector('[aria-busy="true"]')) props.onClose();
      }}
      className="m-auto max-h-[90dvh] w-[92%] max-w-lg overflow-y-auto rounded-xl bg-(--background) p-5 text-(--foreground) shadow-xl backdrop:bg-black/50 sm:p-6"
    >
      <h2 id={heading} className="mb-4 text-xl font-semibold">
        {props.task ? "Edit Task" : "New Task"}
      </h2>
      <TaskForm {...props} />
    </dialog>
  );
}

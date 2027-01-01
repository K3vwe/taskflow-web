"use client";

import { useEffect } from "react";
import { useThemeContext } from "@/context/ThemeContext";
import { Plus, Search } from "lucide-react";

interface Props {
  query: string;
  canCreate: boolean;
  isScrolled: boolean;
  onAddTaskClick: () => void;
  onSearchChange: (value: string) => void;
}

export default function WorkspaceHeader({
  query,
  canCreate,
  isScrolled,
  onAddTaskClick,
  onSearchChange,
}: Props) {
  const {
    preferences: { newTaskShortcut },
  } = useThemeContext();
  const shortcutEnabled = newTaskShortcut && canCreate;

  useEffect(() => {
    if (!shortcutEnabled) return;

    function handleShortcut(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() !== "n" ||
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        document.querySelector("dialog[open], [aria-modal=true]")
      )
        return;

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest(
            'input, textarea, select, [role="textbox"], [role="combobox"], [role="searchbox"]',
          ))
      )
        return;

      event.preventDefault();
      onAddTaskClick();
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [shortcutEnabled, onAddTaskClick]);

  return (
    <header
      className={`z-10 grid shrink-0 grid-cols-[1fr_auto] items-center gap-3 border-b border-(--line) bg-(--surface) px-4 py-4 sm:grid-cols-[auto_1fr_auto] sm:px-6 ${isScrolled ? "shadow-sm" : ""}`}
    >
      <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
      <label className="col-span-full row-start-2 flex h-11 min-w-0 items-center gap-2 rounded-lg border border-(--line) bg-(--background) px-3 focus-within:ring-2 focus-within:ring-(--primary) sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:mx-3 sm:max-w-md">
        <Search
          size={18}
          aria-hidden="true"
          className="shrink-0 text-(--secondary)"
        />
        <span className="sr-only">Search tasks</span>
        <input
          type="search"
          value={query}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search tasks…"
          className="min-w-0 flex-1 bg-transparent placeholder:text-(--secondary) focus-visible:outline-none"
        />
      </label>
      <button
        type="button"
        disabled={!canCreate}
        aria-keyshortcuts={shortcutEnabled ? "N" : undefined}
        onClick={onAddTaskClick}
        className="flex h-11 items-center justify-center gap-2 rounded-lg bg-(--primary) px-4 text-sm font-semibold text-white enabled:hover:brightness-110 disabled:opacity-60"
      >
        <Plus size={18} aria-hidden="true" /> New Task
      </button>
    </header>
  );
}

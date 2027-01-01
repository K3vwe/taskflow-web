"use client";
import ThemeToggle from "./ThemeToggle";
import { useThemeContext } from "@/context/ThemeContext";
import { defaults } from "@/lib/preferences";
import { PRIORITY_DOT_CLASSES } from "@/lib/taskPriority";
export default function ThemeSettings() {
  const { update } = useThemeContext();
  return (
    <>
      <ThemeToggle />
      <div className="my-5 rounded-xl border border-(--line) bg-(--background) p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-(--secondary)">
          Live preview
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium">Review weekly goals</span>
          <span className="rounded-lg bg-(--primary) px-3 py-1.5 text-sm font-medium text-white">
            Edit task
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="flex items-center gap-1.5">
            <span
              className={`size-2.5 rounded-full ${PRIORITY_DOT_CLASSES.high}`}
            />
            High priority
          </span>
          <span data-tone="success">✓ Completed</span>
          <span data-tone="danger">! Save failed</span>
        </div>
      </div>
      <button
        type="button"
        onClick={() =>
          update({
            accent: defaults.accent,
            mode: defaults.mode,
            density: defaults.density,
            size: defaults.size,
          })
        }
        className="text-sm font-medium underline underline-offset-4"
      >
        Reset appearance
      </button>
    </>
  );
}

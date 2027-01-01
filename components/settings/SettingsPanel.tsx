"use client";
import { useState } from "react";
import {
  Palette,
  ListChecks,
  Clock,
  Accessibility,
  UserRound,
} from "lucide-react";
import ThemeSettings from "./ThemeSettings";
import AccountSettings from "./AccountSettings";
import Row from "./SettingsSection";
import { useThemeContext } from "@/context/ThemeContext";

const pages = [
  ["Appearance", Palette],
  ["Tasks", ListChecks],
  ["Date & time", Clock],
  ["Accessibility", Accessibility],
  ["Account", UserRound],
] as const;
export default function SettingsPanel() {
  const [page, setPage] = useState<(typeof pages)[number][0]>("Appearance");
  const { temporary } = useThemeContext();
  return (
    <section className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-5xl p-4 sm:p-7">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-(--secondary)">
          {temporary
            ? "Browser storage unavailable. Changes last until you reload."
            : "Preferences are saved automatically for this account in this browser."}
        </p>
        <div className="mt-6 grid items-start gap-5 xl:grid-cols-[12rem_minmax(0,1fr)]">
          <nav
            aria-label="Settings sections"
            className="flex flex-wrap gap-1 xl:flex-col"
          >
            {pages.map(([name, Icon]) => (
              <button
                type="button"
                key={name}
                aria-current={name === page ? "page" : undefined}
                onClick={() => setPage(name)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium ${page === name ? "bg-(--primary) text-white" : "hover:bg-(--secondary)/10"}`}
              >
                <Icon aria-hidden="true" size={17} />
                {name}
              </button>
            ))}
          </nav>
          <section
            aria-label={page}
            className="min-w-0 rounded-2xl border border-(--line) bg-(--surface) p-4 shadow-sm sm:p-6"
          >
            <h2 className="mb-5 text-lg font-semibold">{page}</h2>
            {page === "Appearance" && (
              <>
                <ThemeSettings />
                <div className="mt-5">
                  <Row field="density" label="Task spacing" />
                  <Row field="size" label="Text size" />
                </div>
              </>
            )}
            {page === "Tasks" && (
              <>
                <Row field="priority" label="Default priority" />
                <Row field="sort" label="Sort by" />
                <Row field="direction" label="Sort direction" />
                <Row field="completed" label="Show completed tasks" />
                <Row field="descriptions" label="Show descriptions" />
                <Row field="created" label="Show creation times" />
                <Row field="started" label="Show start times" />
                <Row field="finished" label="Show completion times" />
                <Row field="confirmDelete" label="Confirm before deleting" />
              </>
            )}
            {page === "Date & time" && (
              <>
                <Row field="date" label="Date format" />
                <Row field="clock" label="Time format" />
                <Row
                  field="relative"
                  label="Use Today, Yesterday and Tomorrow"
                />
                <p className="text-sm text-(--secondary)">
                  Device time zone ·{" "}
                  {Intl.DateTimeFormat().resolvedOptions().timeZone}
                </p>
              </>
            )}
            {page === "Accessibility" && (
              <>
                <Row field="motion" label="Motion" />
                <Row field="contrast" label="Increase contrast" />
                <Row field="newTaskShortcut" label="Press N to create a task" />
              </>
            )}
            {page === "Account" && <AccountSettings />}
          </section>
        </div>
      </div>
    </section>
  );
}

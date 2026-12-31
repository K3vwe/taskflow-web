"use client";

import { useState, useMemo } from "react";
import Dashboard from "./Dashboard";
import { useAuth } from "@/components/auth/useAuth";
import WorkspaceHeader from "./WorkspaceHeader";
import TaskList from "./TaskList";
import TaskModal from "./TaskModal";
import SettingsPanel from "../settings/SettingsPanel";
import { useTasks } from "@/hooks/useTasks";
import type { Task } from "@/types/taskType";

interface MainWorkspaceProps {
  activeCategory: string;
  className?: string;
}

export default function MainWorkspace({ activeCategory }: MainWorkspaceProps) {
  const { user } = useAuth();
  if (!user) return null;
  return <AccountWorkspace key={user.id} activeCategory={activeCategory} />;
}

function AccountWorkspace({ activeCategory }: MainWorkspaceProps) {
  const {
    tasks,
    loading,
    error,
    loadError,
    retry,
    create,
    edit,
    toggle,
    remove,
  } = useTasks();
  const [modalState, setModalState] = useState<
    { type: "new" } | { type: "edit"; task: Task } | null
  >(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return query
      ? tasks.filter((t) => t.title.toLowerCase().includes(query))
      : tasks;
  }, [tasks, searchQuery]);

  return (
    <main className="h-full min-w-0 flex flex-col overflow-auto">
      {activeCategory === "Tasks" && (
        <>
          <WorkspaceHeader
            query={searchQuery}
            canCreate={!loading && !loadError}
            isScrolled={isScrolled}
            onAddTaskClick={() => {
              if (!loading && !loadError) setModalState({ type: "new" });
            }}
            onSearchChange={setSearchQuery}
          />
          <div
            onScroll={(e) => setIsScrolled(e.currentTarget.scrollTop > 0)}
            className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6"
          >
            {error && (
              <p role="alert" className="mb-4">
                {error}
              </p>
            )}
            {loadError ? (
              <div role="alert">
                <p>{loadError}</p>
                <button
                  type="button"
                  className="mt-2 underline"
                  onClick={retry}
                >
                  Try again
                </button>
              </div>
            ) : searchQuery.trim() && !loading && !filteredTasks.length ? (
              <p role="status">No tasks match your search.</p>
            ) : (
              <TaskList
                tasks={filteredTasks}
                isLoading={loading}
                onToggle={toggle}
                onEdit={(task) => setModalState({ type: "edit", task })}
                onDelete={remove}
              />
            )}
          </div>
        </>
      )}

      {activeCategory === "Dashboard" && (
        <Dashboard
          tasks={tasks}
          loading={loading}
          loadError={loadError}
          retry={retry}
          onCreate={() => setModalState({ type: "new" })}
          onEdit={(task) => setModalState({ type: "edit", task })}
        />
      )}
      {activeCategory === "Settings" && <SettingsPanel />}
      {modalState && (
        <TaskModal
          key={modalState.type === "new" ? "new" : modalState.task.id}
          task={modalState.type === "edit" ? modalState.task : undefined}
          onSave={(values) =>
            modalState.type === "new"
              ? create(values)
              : edit({ ...modalState.task, ...values })
          }
          onClose={() => setModalState(null)}
        />
      )}
    </main>
  );
}

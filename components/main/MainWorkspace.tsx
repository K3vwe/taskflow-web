"use client";

import { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import { useAuth } from "@/components/auth/useAuth";
import WorkspaceHeader from "./WorkspaceHeader";
import TaskList from "./TaskList";
import EditTaskModal from "./EditTaskModal";
import NewTaskModal from "./NewTaskModal";
import SettingsPanel from "../settings/SettingsPanel";
import { useTasks } from "@/hooks/useTasks";
import type { Task } from "@/types/taskType";

interface MainWorkspaceProps {
  activeCategory: string;
  className?: string;
}

const DashboardComingSoon = dynamic(
  () => import("../sidebar/DashboardComingSoon"),
  { ssr: false, loading: () => <div>Loading Dashboard...</div> }
);

export default function MainWorkspace({ activeCategory }: MainWorkspaceProps) {
  const { user } = useAuth();
  if (!user) return null;
  return <AccountWorkspace key={user.id} activeCategory={activeCategory} />;
}

function AccountWorkspace({ activeCategory }: MainWorkspaceProps) {
  const { user } = useAuth();
  const { tasks, loading, error, loadError, retry, create, edit, toggle, remove } = useTasks();
  const [modalState, setModalState] = useState<{ type: "new" | "edit"; task?: Task } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return query ? tasks.filter(t => t.title.toLowerCase().includes(query)) : tasks;
  }, [tasks, searchQuery]);

  return (
    <main className="col-span-12 md:col-span-9 h-full flex flex-col overflow-hidden">
      {activeCategory === "Tasks" && (
        <>
          <WorkspaceHeader
            user={user}
            isScrolled={isScrolled}
            onAddTaskClick={() => { if (!loading && !loadError) setModalState({ type: "new" }); }}
            onSearchChange={setSearchQuery}
          />
          <div
            onScroll={e => setIsScrolled(e.currentTarget.scrollTop > 0)}
            className="flex-1 overflow-y-auto px-6 py-4"
          >
            {error && <p role="alert" className="mb-4">{error}</p>}
            {loadError ? (
              <div role="alert">
                <p>{loadError}</p>
                <button type="button" className="mt-2 underline" onClick={retry}>Try again</button>
              </div>
            ) : searchQuery.trim() && !loading && !filteredTasks.length ? (
              <p role="status">No tasks match your search.</p>
            ) : (
              <TaskList
                tasks={filteredTasks}
                isLoading={loading}
                onToggle={toggle}
                onEdit={task => setModalState({ type: "edit", task })}
                onDelete={remove}
              />
            )}
          </div>

          {modalState?.type === "new" && (
            <NewTaskModal
              isOpen
              onClose={() => setModalState(null)}
              onAddTask={create}
              nextId={(tasks.length + 1).toString()}
            />
          )}

          {modalState?.type === "edit" && modalState.task && (
            <EditTaskModal
              task={modalState.task}
              onSave={edit}
              onClose={() => setModalState(null)}
            />
          )}
        </>
      )}

      {activeCategory === "Dashboard" && <DashboardComingSoon />}
      {activeCategory === "Settings" && <SettingsPanel />}
    </main>
  );
}

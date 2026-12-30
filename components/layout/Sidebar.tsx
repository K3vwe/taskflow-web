"use client";

import type { ReactNode } from "react";
import { Settings, LayoutDashboard, ClipboardList, ListChecks, X } from "lucide-react";
import ProfileHeader from "../ProfileHeader";
import AuthTrigger from "../auth/AuthTrigger";
import { useAuth } from "../auth/useAuth";

const sections = [
  ["Tasks", ClipboardList],
  ["Dashboard", LayoutDashboard],
  ["Settings", Settings],
] as const;
export type Category = (typeof sections)[number][0];

interface Props {
  activeCategory: Category;
  onSelect: (category: Category) => void;
  onDismiss?: () => void;
}

export default function Sidebar({ activeCategory, onSelect, onDismiss }: Props) {
  const { user, loading, openLoginModal } = useAuth();
  return (
    <aside className="flex h-full flex-col gap-5 overflow-y-auto bg-(--sidebar-bg) p-4 text-(--sidebar-text)">
      <div className="flex items-center gap-3 px-1 pt-1">
        <ListChecks aria-hidden="true" className="text-(--accent)" size={28} />
        <span className="text-xl font-bold tracking-tight">TaskFlow</span>
        {onDismiss && (
          <button type="button" aria-label="Close navigation" onClick={onDismiss}
            className="ml-auto grid size-11 place-items-center rounded-lg hover:bg-white/10">
            <X aria-hidden="true" size={20} />
          </button>
        )}
      </div>
      <nav aria-label="Workspace" className="space-y-1">
        {sections.map(([name, Icon]) => (
          <SidebarItem key={name} label={name} icon={<Icon size={19} />}
            active={!!user && activeCategory === name} disabled={loading}
            onClick={() => {
              onDismiss?.();
              if (user) onSelect(name);
              else openLoginModal();
            }} />
        ))}
      </nav>
      <div className="mt-auto space-y-3 border-t border-white/20 pt-4">
        {loading ? <p role="status">Checking session…</p> : (
          <>
            <ProfileHeader name={user?.fullname || "Guest"} email={user?.email || "Signed out"} />
            <AuthTrigger SidebarItem={SidebarItem} beforeAction={onDismiss} />
          </>
        )}
      </div>
    </aside>
  );
}

function SidebarItem({ label, icon, active, disabled, onClick }: {
  label: string;
  icon: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm disabled:opacity-60 ${active ? "bg-white/15 font-semibold" : "hover:bg-(--sidebar-hover)"}`}>
      <span aria-hidden="true">{icon}</span>
      {label}
      {active && <span aria-hidden="true" className="ml-auto size-1.5 rounded-full bg-(--accent)" />}
    </button>
  );
}

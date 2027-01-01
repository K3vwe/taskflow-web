"use client";

import { ThemeProvider } from "@/context/ThemeContext";
import { useEffect, useRef, useState } from "react";
import { Menu } from "lucide-react";
import Sidebar, { type Category } from "./Sidebar";
import MainWorkspace from "@/components/main/MainWorkspace";
import { AuthProvider } from "@/components/auth/AuthProvider";
import Protected from "@/components/auth/Protected";
import { useAuth } from "@/components/auth/useAuth";

export default function AppShell() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <Shell />
      </ThemeProvider>
    </AuthProvider>
  );
}

function Shell() {
  const { user } = useAuth();
  return <Navigation key={user?.id ?? "guest"} />;
}

function Navigation() {
  const [category, setCategory] = useState<Category>("Tasks");
  const opener = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden lg:flex-row">
      <header className="flex shrink-0 items-center gap-3 border-b border-(--line) bg-(--surface) px-3 py-2 lg:hidden">
        <button
          type="button"
          ref={opener}
          aria-label="Open navigation"
          aria-haspopup="dialog"
          onClick={() => drawer.current?.showModal()}
          className="grid size-11 place-items-center rounded-lg"
        >
          <Menu aria-hidden="true" size={22} />
        </button>
        <span className="text-lg font-bold tracking-tight">TaskFlow</span>
      </header>

      <div className="hidden w-64 shrink-0 lg:block xl:w-72">
        <Sidebar activeCategory={category} onSelect={setCategory} />
      </div>
      <dialog
        ref={drawer}
        aria-label="Navigation"
        onClose={() => {
          // A touch interaction can open the dialog without focusing its trigger.
          const button = opener.current;
          if (button?.getClientRects().length && !document.querySelector("dialog[open]")) {
            button.focus({ preventScroll: true });
          }
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-80 max-w-[90vw] bg-(--sidebar-bg) p-0"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <Sidebar
          activeCategory={category}
          onSelect={setCategory}
          onDismiss={() => drawer.current?.close()}
        />
      </dialog>

      <main className="min-h-0 min-w-0 flex-1 overflow-auto">
        <div className="grid h-full min-w-0 grid-cols-1 [&>*]:col-span-full">
          <Protected>
            <MainWorkspace activeCategory={category} />
          </Protected>
        </div>
      </main>
    </div>
  );
}

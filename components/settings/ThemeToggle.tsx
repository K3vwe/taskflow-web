"use client";
import { Monitor, Sun, Moon, Check } from "lucide-react";
import { useThemeContext } from "@/context/ThemeContext";
import { modes, accents, palette } from "@/lib/preferences";
const icons = { system: Monitor, light: Sun, dark: Moon };
export default function ThemeToggle() {
  const { preferences: p, theme, update } = useThemeContext();
  return (
    <>
      <fieldset className="min-w-0">
        <legend className="mb-3 font-medium">Appearance mode</legend>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {modes.map((mode) => {
            const Icon = icons[mode];
            return (
              <label key={mode} className="min-w-0 cursor-pointer">
                <input
                  className="peer sr-only"
                  type="radio"
                  name="appearance"
                  checked={mode === p.mode}
                  onChange={() => update({ mode })}
                />
                <span className="block rounded-xl border border-(--line) p-1.5 peer-checked:border-(--focus) peer-checked:ring-1 peer-checked:ring-(--focus) peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4">
                  <span
                    aria-hidden="true"
                    className="flex h-16 overflow-hidden rounded-lg border border-slate-400/30"
                  >
                    {(mode === "system" ? ["light", "dark"] : [mode]).map(
                      (part, i) => (
                        <span
                          key={part}
                          className={`flex flex-1 ${part === "light" ? "bg-slate-100 text-slate-400" : "bg-slate-900 text-slate-500"}`}
                        >
                          {!i && <span className="w-1/4 bg-(--primary)" />}
                          <span className="flex flex-1 flex-col gap-2 p-2">
                            <span className="h-1.5 w-2/3 rounded bg-current" />
                            <span className="h-1 rounded bg-current opacity-40" />
                            <span className="h-1 rounded bg-current opacity-40" />
                          </span>
                        </span>
                      ),
                    )}
                  </span>
                  <span className="flex items-center justify-center gap-1 py-2 text-xs font-medium capitalize sm:text-sm">
                    <Icon
                      className="hidden sm:block"
                      size={15}
                      aria-hidden="true"
                    />
                    {mode}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="mt-3 text-sm text-(--secondary)">
          {p.mode === "system"
            ? "Following your device. Currently " + theme + "."
            : "Stays " + theme + " when your device changes."}
        </p>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="mb-3 font-medium">Accent color</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {accents.map((color) => (
            <label key={color} className="cursor-pointer">
              <input
                type="radio"
                name="accent"
                className="peer sr-only"
                checked={p.accent === color}
                onChange={() => update({ accent: color })}
              />
              <span className="flex flex-col items-center gap-2 rounded-lg border border-transparent py-2 text-xs peer-checked:border-(--focus) peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                <span
                  style={{ backgroundColor: palette[color] }}
                  className="grid size-8 place-items-center rounded-full text-white ring-1 ring-black/10"
                >
                  {p.accent === color && <Check size={18} aria-hidden="true" />}
                </span>
                {color}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

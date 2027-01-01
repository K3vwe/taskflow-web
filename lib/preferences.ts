import type { TaskPriority } from "@/types/taskType";

export const palette = {
  Indigo: "#4f46e5",
  Blue: "#2563eb",
  Emerald: "#047857",
  Violet: "#7c3aed",
  Orange: "#c2410c",
  Rose: "#be123c",
} as const;
export const modes = ["light", "dark", "system"] as const;
export type Theme = (typeof modes)[number];
export const accents = Object.keys(palette) as (keyof typeof palette)[];
export const options = {
  mode: modes,
  accent: accents,
  size: ["Small", "Default", "Large"],
  density: ["Comfortable", "Compact"],
  motion: ["System", "Reduced", "Full"],
  priority: ["critical", "high", "medium", "low"] satisfies TaskPriority[],
  sort: ["Status", "Priority", "Due date", "Created"],
  direction: ["Ascending", "Descending"],
  date: ["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"],
  clock: ["12-hour", "24-hour"],
} as const;
export const switches = {
  completed: true,
  descriptions: false,
  created: true,
  started: true,
  finished: true,
  confirmDelete: true,
  relative: false,
  contrast: false,
  newTaskShortcut: true,
};
export type Preferences = typeof switches & {
  [K in keyof typeof options]: (typeof options)[K][number];
};
export const defaults: Preferences = {
  ...switches,
  mode: "system",
  accent: "Indigo",
  size: "Default",
  density: "Comfortable",
  motion: "System",
  priority: "medium",
  sort: "Status",
  direction: "Ascending",
  date: "MM/DD/YYYY",
  clock: "12-hour",
};
export const prefix = "taskflow:preferences:v1:";

export function decode(raw: string | null): Preferences {
  const p = { ...defaults };
  try {
    const data = JSON.parse(raw ?? "null");
    if (!data || typeof data !== "object") return p;
    for (const key of Object.keys(options) as (keyof typeof options)[]) {
      if ((options[key] as readonly string[]).includes(data[key]))
        Object.assign(p, { [key]: data[key] });
    }
    for (const key of Object.keys(switches) as (keyof typeof switches)[]) {
      if (typeof data[key] === "boolean") p[key] = data[key];
    }
  } catch {
    return p;
  }
  return p;
}

// Runs before first paint. Only preset values are applied to the document.
export const appearanceScript = `(()=>{
  try {
    let id;
    try { id=JSON.parse(localStorage.getItem('user')||'null')?.id } catch {}
    const root=document.documentElement;
    const raw=localStorage.getItem('${prefix}'+(id||'guest'));
    const p=JSON.parse(raw||'null')||{mode:localStorage.getItem('theme')};
    root.classList.toggle('dark',p.mode==='dark'||(p.mode!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches));
    if(${JSON.stringify(accents)}.includes(p.accent)) root.dataset.accent=p.accent;
    if(['Small','Large'].includes(p.size)) root.dataset.size=p.size;
    if(p.contrast===true) root.dataset.contrast='high';
  } catch {}
})()`;

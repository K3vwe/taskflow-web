"use client";
import { options, switches } from "@/lib/preferences";
import { useThemeContext } from "@/context/ThemeContext";
type Setting = keyof typeof options | keyof typeof switches;
export default function SettingsSection({
  field,
  label,
}: {
  field: Setting;
  label: string;
}) {
  const { preferences, update } = useThemeContext();
  const row =
    "flex flex-wrap items-center justify-between gap-2 border-t border-(--line) py-4 text-sm";
  if (field in switches) {
    const key = field as keyof typeof switches;
    return (
      <label className={row}>
        <span>{label}</span>
        <input
          type="checkbox"
          className="size-5"
          checked={preferences[key]}
          onChange={(e) => update({ [key]: e.target.checked })}
        />
      </label>
    );
  }
  const key = field as keyof typeof options;
  return (
    <label className={row}>
      <span>{label}</span>
      <select
        value={preferences[key]}
        className="max-w-full rounded-lg border border-(--secondary) bg-(--surface) px-3 py-2 capitalize"
        onChange={(e) => update({ [key]: e.target.value })}
      >
        {options[key].map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

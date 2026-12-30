"use client";

import { useId, type ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"input"> & {
  label: string;
  error?: string;
};

export default function AuthInput({ label, error, ...props }: Props) {
  const id = useId();

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <input
        {...props}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? id + "-error" : undefined}
        className="w-full rounded-md border border-(--secondary) bg-transparent p-2 focus-visible:outline-2 focus-visible:outline-(--primary)"
      />
      {error && (
        <p id={id + "-error"} className="text-sm font-medium">{error}</p>
      )}
    </div>
  );
}

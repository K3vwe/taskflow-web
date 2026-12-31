import { describe, expect, it } from "vitest";
import { decode, defaults } from "@/lib/preferences";

describe("saved preferences", () => {
  it.each([null, "{", "false", "42", "[]", '"invalid"'])(
    "uses defaults for %j",
    (raw) => {
      expect(decode(raw)).toEqual(defaults);
    },
  );
  it("keeps valid settings and discards unknown fields and invalid values", () => {
    const raw = JSON.stringify({
      accent: "Rose",
      mode: "auto",
      clock: "24-hour",
      priority: "urgent",
      contrast: "false",
      completed: false,
      secret: "ignore",
    });
    expect(decode(raw)).toEqual({
      ...defaults,
      accent: "Rose",
      clock: "24-hour",
      completed: false,
    });
  });
  it("does not share mutable defaults across accounts", () => {
    const first = decode(null);
    first.contrast = true;
    expect(decode(null).contrast).toBe(false);
  });
});

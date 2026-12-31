import { afterEach, describe, expect, it, vi } from "vitest";
import { defaults } from "@/lib/preferences";
import { formatTaskTimestamp } from "@/lib/taskDisplay";

afterEach(() => vi.useRealTimers());
describe("task timestamps in Chicago", () => {
  it("makes an invalid timestamp visible", () => {
    expect(formatTaskTimestamp("broken", defaults)).toBe("Date unavailable");
  });
  it("renders local midnight in month-first format", () => {
    expect(formatTaskTimestamp("2027-01-15T06:04:00Z", defaults)).toBe(
      "01/15/2027 · 12:04 AM",
    );
  });
  it("renders local noon in day-first format", () => {
    expect(
      formatTaskTimestamp("2027-07-15T17:00:00Z", {
        ...defaults,
        date: "DD/MM/YYYY",
      }),
    ).toBe("15/07/2027 · 12:00 PM");
  });
  it("uses the correct calendar day for a UTC rollover", () => {
    expect(
      formatTaskTimestamp("2027-01-01T01:00:00Z", {
        ...defaults,
        date: "YYYY-MM-DD",
        clock: "24-hour",
      }),
    ).toBe("2026-12-31 · 19:00");
  });
  it.each([
    ["13", "Yesterday"],
    ["14", "Today"],
    ["15", "Tomorrow"],
    ["16", "03/16/2027"],
  ])(
    "labels March %s by local calendar day across the DST transition",
    (day, label) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2027-03-14T12:00:00"));
      expect(
        formatTaskTimestamp("2027-03-" + day + "T09:00", {
          ...defaults,
          relative: true,
        }),
      ).toBe(label + " · 9:00 AM");
    },
  );
});

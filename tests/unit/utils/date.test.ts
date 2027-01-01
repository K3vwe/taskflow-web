import { describe, expect, it } from "vitest";
import { toLocalDateTime, toUtcDateTime } from "@/utils/date";

// Run the test process with TZ=America/Chicago, including in CI.
describe("Task deadlines", () => {
  it("uses Chicago time for these fixtures", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("America/Chicago");
  });

  it("shows blank fields for a missing deadline", () => {
    expect(toLocalDateTime(null)).toEqual({ dueDate: "", dueTime: "" });
  });

  it("sends null when both fields are blank", () => {
    expect(toUtcDateTime("", "")).toBeNull();
  });

  it.each([
    ["2027-01-15", ""],
    ["", "14:00"],
  ])("rejects incomplete input [%s, %s]", (date, time) => {
    expect(() => toUtcDateTime(date, time)).toThrow(/both a due date and time/i);
  });

  it("rejects malformed API timestamps", () => {
    expect(() => toLocalDateTime("bad-timestamp")).toThrow(/invalid deadline timestamp/i);
  });

  it("rejects invalid hours", () => {
    expect(() => toUtcDateTime("2027-01-15", "25:00")).toThrow(/invalid deadline/i);
  });

  it("rejects a February 29 that would roll into March", () => {
    expect(() => toUtcDateTime("2027-02-29", "09:00")).toThrow(/does not exist/i);
  });

  it.each([
    ["2027-01-15", "14:00", "2027-01-15T20:00:00.000Z"],
    ["2027-07-15", "14:00", "2027-07-15T19:00:00.000Z"],
    ["2026-12-31", "18:15", "2027-01-01T00:15:00.000Z"],
    ["2028-02-29", "00:00", "2028-02-29T06:00:00.000Z"],
    ["2027-03-14", "01:59", "2027-03-14T07:59:00.000Z"],
    ["2027-03-14", "03:00", "2027-03-14T08:00:00.000Z"],
  ])("converts %s at %s in both directions", (dueDate, dueTime, utc) => {
    expect(toUtcDateTime(dueDate, dueTime)).toBe(utc);
    expect(toLocalDateTime(utc)).toEqual({ dueDate, dueTime });
  });

  it("rejects the skipped hour when daylight saving begins", () => {
    expect(() => toUtcDateTime("2027-03-14", "02:30")).toThrow(/does not exist/i);
  });

  it("shows both fall-back instants as the same local time", () => {
    const local = { dueDate: "2027-11-07", dueTime: "01:30" };
    expect(toLocalDateTime("2027-11-07T06:30:00Z")).toEqual(local);
    expect(toLocalDateTime("2027-11-07T07:30:00Z")).toEqual(local);
  });

  it("currently chooses the earlier instant for a repeated local time", () => {
    expect(toUtcDateTime("2027-11-07", "01:30")).toBe("2027-11-07T06:30:00.000Z");
  });
});

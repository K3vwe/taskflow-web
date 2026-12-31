import { describe, expect, it } from "vitest";
import { validateTaskFields } from "@/utils/taskValidation";

const task = { title: "Review logs", dueDate: "", dueTime: "" };
const scheduled = { ...task, dueDate: "2027-01-15", dueTime: "14:00" };

describe("task validation", () => {
  it("trims the title and allows no deadline", () => {
    expect(validateTaskFields({ ...task, title: "  Review logs  " })).toEqual({
      name: task.title,
      titleError: "",
      deadlineError: "",
    });
  });

  it.each(["", " \t "])("rejects a blank title [%s]", (title) => {
    expect(validateTaskFields({ ...task, title }).titleError).toBe(
      "Enter a task title.",
    );
  });

  it("accepts 255 code points after trimming", () => {
    expect(
      validateTaskFields({ ...task, title: " " + "📅".repeat(255) + " " })
        .titleError,
    ).toBe("");
  });

  it("rejects a 256-character title", () => {
    expect(
      validateTaskFields({ ...task, title: "a".repeat(256) }).titleError,
    ).toMatch(/255/);
  });

  it("reports title and missing time together", () => {
    const result = validateTaskFields({ ...scheduled, title: "", dueTime: "" });
    expect(result.titleError).toBeTruthy();
    expect(result.deadlineError).toMatch(/choose a time/i);
  });

  it("rejects a time without a date", () => {
    expect(
      validateTaskFields({ ...task, dueTime: "11:00" }).deadlineError,
    ).toMatch(/choose a date/i);
  });

  it("allows adding a midnight deadline", () => {
    expect(
      validateTaskFields({ ...scheduled, dueTime: "00:00" }).deadlineError,
    ).toBe("");
  });

  it("allows editing a deadline", () => {
    expect(validateTaskFields(scheduled, true).deadlineError).toBe("");
  });

  it("blocks deadline removal while the API ignores null", () => {
    expect(validateTaskFields(task, true).deadlineError).toMatch(
      /cannot remove/i,
    );
  });

  it.each([
    ["2027-02-29", "09:00"],
    ["2027-03-14", "02:30"],
  ])("rejects nonexistent local time %s %s", (dueDate, dueTime) => {
    expect(
      validateTaskFields({ ...task, dueDate, dueTime }).deadlineError,
    ).toMatch(/valid local date and time/i);
  });
});

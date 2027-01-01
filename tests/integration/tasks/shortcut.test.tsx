// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import WorkspaceHeader from "@/components/main/WorkspaceHeader";

vi.mock("@/context/ThemeContext", () => ({
  useThemeContext: () => ({ preferences: { newTaskShortcut: true } }),
}));
afterEach(cleanup);

function setup(canCreate = true) {
  const open = vi.fn();
  const view = render(
    <WorkspaceHeader
      query=""
      canCreate={canCreate}
      isScrolled={false}
      onAddTaskClick={open}
      onSearchChange={vi.fn()}
    />,
  );
  return { open, ...view };
}

it("opens once for plain N and removes the listener on unmount", () => {
  const { open, unmount } = setup();
  fireEvent.keyDown(document.body, { key: "n" });
  expect(open).toHaveBeenCalledTimes(1);
  unmount();
  fireEvent.keyDown(document.body, { key: "n" });
  expect(open).toHaveBeenCalledTimes(1);
});

it("leaves editing, modified keys, composition and repeated keys alone", () => {
  const { open } = setup();
  fireEvent.keyDown(screen.getByRole("searchbox"), { key: "n" });
  for (const flag of [
    "ctrlKey",
    "metaKey",
    "altKey",
    "shiftKey",
    "repeat",
    "isComposing",
  ]) {
    fireEvent.keyDown(document.body, { key: "n", [flag]: true });
  }
  const event = new KeyboardEvent("keydown", {
    key: "n",
    cancelable: true,
    bubbles: true,
  });
  event.preventDefault();
  fireEvent(document.body, event);
  fireEvent.keyDown(document.body, { key: "m" });
  expect(open).not.toHaveBeenCalled();
});

it("ignores N while a dialog is open", () => {
  const { open } = setup();
  render(
    <dialog open>
      <button>Cancel</button>
    </dialog>,
  );
  fireEvent.keyDown(screen.getByText("Cancel"), { key: "n" });
  expect(open).not.toHaveBeenCalled();
});

it("does not bypass a disabled New Task button", () => {
  const { open } = setup(false);
  fireEvent.keyDown(document.body, { key: "n" });
  expect(open).not.toHaveBeenCalled();
});

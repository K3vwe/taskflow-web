import type { Page } from "@playwright/test";
import { test, expect, user, password } from "./mock-api";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function openLogin(page: Page) {
  await page.goto("/");
  await page.getByText("You're not signed in", { exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Sign In / Sign Up", exact: true })
    .last()
    .click();
  await expect(page.getByRole("dialog", { name: "Sign In" })).toBeVisible();
}
async function login(page: Page) {
  await openLogin(page);
  await page.getByLabel("Username", { exact: true }).fill(user.username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await button(page, "Sign In").click();
  await expect(page.getByText("No tasks yet", { exact: true })).toBeVisible();
}
async function navigate(page: Page, name: string) {
  if (await button(page, "Open navigation").isVisible())
    await button(page, "Open navigation").click();
  await page
    .getByRole("navigation", { name: "Workspace" })
    .getByRole("button", { name, exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name, exact: true, level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Navigation" })).toBeHidden();
}
test("N respects search, modal focus and the saved accessibility preference", async ({
  page,
}) => {
  await login(page);
  const add = button(page, "New Task");
  await expect(add).toHaveAttribute("aria-keyshortcuts", "N");
  const search = page.getByRole("searchbox");
  await search.press("n");
  await expect(search).toHaveValue("n");
  await search.fill("");
  await add.focus();
  await page.keyboard.press("n");
  const title = page.getByLabel("Title", { exact: true });
  await expect(title).toBeFocused();
  await title.press("n");
  await expect(title).toHaveValue("n");
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();

  await navigate(page, "Settings");
  await button(page, "Accessibility").click();
  await page
    .getByRole("checkbox", { name: "Press N to create a task" })
    .uncheck();
  await page.reload();
  await expect(add).toBeEnabled();
  await expect(add).not.toHaveAttribute("aria-keyshortcuts", "N");
  await expect(
    page.getByText("to create a new task", { exact: true }),
  ).toHaveCount(0);
  await add.focus();
  await page.keyboard.press("n");
  await expect(add).toBeFocused();
  await expect(title).toHaveCount(0);
  await add.press("Enter");
  await expect(title).toBeFocused();
});

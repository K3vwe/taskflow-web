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
async function create(page: Page, title: string) {
  await button(page, "New Task").click();
  await page.getByLabel("Title", { exact: true }).fill(title);
  await button(page, "Create Task").click();
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
}
test("a bad password can be corrected, then the session survives reload and ends on logout", async ({
  page,
}) => {
  await openLogin(page);
  await page.getByLabel("Username", { exact: true }).fill(user.username);
  const field = page.getByLabel("Password", { exact: true });
  await field.fill("wrong");
  await button(page, "Sign In").click();
  await expect(page.locator('p[role="alert"]')).toHaveText(
    "Incorrect username or password",
  );
  await field.fill(password);
  await button(page, "Sign In").click();
  await expect(page.getByText("No tasks yet", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("No tasks yet", { exact: true })).toBeVisible();
  if (await button(page, "Open navigation").isVisible())
    await button(page, "Open navigation").click();
  await button(page, "Logout").click();
  await expect(
    page.getByText("You're not signed in", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("You're not signed in", { exact: true }),
  ).toBeVisible();
});
test("signup validates input before opening an empty account", async ({
  page,
}) => {
  await openLogin(page);
  await button(page, "Sign Up").click();
  await button(page, "Sign Up").click();
  await expect(page.getByLabel("Full name")).toBeFocused();
  await page.getByLabel("Full name").fill(user.fullname);
  await page.getByLabel("Username", { exact: true }).fill(user.username);
  await page.getByLabel("Email", { exact: true }).fill(user.email);
  await page.getByLabel(/^Password/).fill(password);
  await button(page, "Sign Up").click();
  await expect(page.getByText("No tasks yet", { exact: true })).toBeVisible();
});
test("create, edit, search, start, complete, reopen and delete a task", async ({
  page,
  api,
}) => {
  await login(page);
  await create(page, "Review logs");
  await button(page, "Edit").click();
  await page.getByLabel("Title", { exact: true }).fill("Review alerts");
  await button(page, "Save Task").click();
  await expect(button(page, "Start Review alerts")).toBeVisible();
  const search = page.getByRole("searchbox");
  await search.fill("unrelated");
  await expect(page.getByText("No tasks match your search.")).toBeVisible();
  await search.fill("ALERTS");
  await button(page, "Start Review alerts").click();
  await expect.poll(() => api.tasks[0]?.status).toBe("IN_PROGRESS");
  await button(page, "Complete Review alerts").click();
  await expect.poll(() => api.tasks[0]?.status).toBe("COMPLETED");
  await navigate(page, "Dashboard");
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  await navigate(page, "Tasks");
  await button(page, "Reopen Review alerts").click();
  await expect.poll(() => api.tasks[0]?.status).toBe("IN_PROGRESS");
  await page.reload();
  await expect(button(page, "Complete Review alerts")).toBeVisible();
  page.once("dialog", (dialog) => dialog.dismiss());
  await button(page, "Delete").click();
  await expect(button(page, "Delete")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await button(page, "Delete").click();
  await expect(page.getByText("No tasks yet", { exact: true })).toBeVisible();
  expect(api.tasks).toHaveLength(0);
});
test("a rejected status update restores the task and allows retry", async ({
  page,
  api,
}) => {
  await login(page);
  await create(page, "Check backups");
  api.failNextUpdate = true;
  await button(page, "Start Check backups").click();
  await expect(page.locator('p[role="alert"]')).toContainText("Something went wrong");
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
  await button(page, "Start Check backups").click();
  await expect.poll(() => api.tasks[0]?.status).toBe("IN_PROGRESS");
  await expect(page.locator('p[role="alert"]')).toBeHidden();
});
test("session verification recovers after a network outage", async ({
  page,
  api,
}) => {
  await login(page);
  api.offline = true;
  await page.reload();
  await expect(page.locator('p[role="alert"]')).toContainText("Unable to verify");
  api.offline = false;
  await button(page, "Try again").click();
  await expect(page.getByText("No tasks yet", { exact: true })).toBeVisible();
});
test("a 401 during an active session hides the workspace", async ({
  page,
  api,
}) => {
  await login(page);
  await create(page, "Private task");
  api.expired = true;
  await button(page, "Start Private task").click();
  await expect(
    page.getByText("You're not signed in", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Private task", { exact: true })).toBeHidden();
});
test("saved dark mode and accent survive a reload", async ({ page }) => {
  await login(page);
  await navigate(page, "Settings");
  await page.getByText("dark", { exact: true }).click();
  await page.getByText("Violet", { exact: true }).click();
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-accent", "Violet");
  await expect(root).toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(button(page, "New Task")).toBeEnabled();
  await expect(root).toHaveAttribute("data-accent", "Violet");
  await expect(root).toHaveClass(/\bdark\b/);
});
test("keyboard opens and dismisses the task dialog and restores focus", async ({
  page,
}) => {
  await login(page);
  const opener = button(page, "New Task");
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Title", { exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "New Task" })).toBeHidden();
  await expect(opener).toBeFocused();
});

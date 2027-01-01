import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect, user, password } from "./mock-api";
import { accents } from "../lib/preferences";

test.setTimeout(150000);
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function scan(page: Page, state: string) {
  await test.step(state, async () => {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.allSettled(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished),
      );
    });
    const { violations, incomplete } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    await test.info().attach(state, {
      body: JSON.stringify({ violations, incomplete }, null, 2),
      contentType: "application/json",
    });
    const issues = violations.flatMap((rule) =>
      rule.nodes.map((node) =>
        [rule.id, node.target.join(" "), node.failureSummary].join(" | "),
      ),
    );
    expect.soft(issues, state).toEqual([]);
  });
}

async function signIn(page: Page) {
  await page.goto("/");
  await page.getByText("You're not signed in", { exact: true }).waitFor();
  await button(page, "Sign In / Sign Up").last().click();
  await page.getByLabel("Username", { exact: true }).fill(user.username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await button(page, "Sign In").click();
  await page.getByText("No tasks yet", { exact: true }).waitFor();
}
async function navigate(page: Page, name: string) {
  const open = button(page, "Open navigation");
  if (await open.isVisible()) await open.click();
  await page
    .getByRole("navigation", { name: "Workspace" })
    .getByRole("button", { name, exact: true })
    .click();
  await page.getByRole("heading", { level: 1, name, exact: true }).waitFor();
}

test("accessibility of guest and authentication forms", async ({ page }) => {
  await page.goto("/");
  await page.getByText("You're not signed in", { exact: true }).waitFor();
  await expect(page.getByRole("main")).toHaveCount(1);
  await scan(page, "Guest");
  await button(page, "Sign In / Sign Up").last().click();
  await page.getByRole("dialog", { name: "Sign In" }).waitFor();
  await scan(page, "Sign in");
  await button(page, "Sign Up").click();
  await button(page, "Sign Up").click();
  await expect(page.getByLabel("Full name")).toBeFocused();
  await scan(page, "Signup errors");
});

test("accessibility of the workspace and navigation", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("main")).toHaveCount(1);
  await scan(page, "Empty tasks");
  await button(page, "New Task").click();
  await button(page, "Create Task").click();
  await page.getByRole("alert").first().waitFor();
  await scan(page, "Task validation");
  await page.getByLabel("Title", { exact: true }).fill("Review release");
  await button(page, "Create Task").click();
  await page.getByRole("heading", { name: "Review release" }).waitFor();
  await scan(page, "Task list");
  const open = button(page, "Open navigation");
  if (await open.isVisible()) {
    await open.click();
    await page.getByRole("dialog", { name: "Navigation" }).waitFor();
    await scan(page, "Navigation drawer");
    await page.keyboard.press("Escape");
    const drawer = page.getByRole("dialog", { name: "Navigation" });
    await expect(drawer).toBeHidden();
    await expect(open).toBeFocused();
    await open.click();
    await button(page, "Close navigation").click();
    await expect(drawer).toBeHidden();
    await expect(open).toBeFocused();
  }
  await navigate(page, "Dashboard");
  await scan(page, "Dashboard");
  await navigate(page, "Settings");
  await page.getByText("system", { exact: true }).click();
  for (const colorScheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect
      .poll(() =>
        page.locator("html").evaluate((el) => el.classList.contains("dark")),
      )
      .toBe(colorScheme === "dark");
    await scan(page, "System " + colorScheme);
  }
});

for (const mode of ["light", "dark"] as const) {
  test("appearance settings in " + mode + " mode", async ({ page }) => {
    await signIn(page);
    await navigate(page, "Settings");
    await page.getByText(mode, { exact: true }).click();
    const root = page.locator("html");
    await expect
      .poll(() => root.evaluate((el) => el.classList.contains("dark")))
      .toBe(mode === "dark");
    let baseline: string[] | undefined;
    for (const accent of accents) {
      await page.getByText(accent, { exact: true }).click();
      await expect(root).toHaveAttribute("data-accent", accent);
      await scan(page, mode + " " + accent);
      const colors = await Promise.all([
        page
          .getByText("High priority", { exact: true })
          .locator("span")
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        page
          .getByText("✓ Completed", { exact: true })
          .evaluate((el) => getComputedStyle(el).color),
        page
          .getByText("! Save failed", { exact: true })
          .evaluate((el) => getComputedStyle(el).color),
      ]);
      baseline ??= colors;
      expect
        .soft(colors, mode + " " + accent + " semantic colors")
        .toEqual(baseline);
      expect.soft(new Set(colors).size).toBe(3);
    }
  });
}

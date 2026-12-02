import { expect, test } from "@playwright/test";
import { watchForErrors } from "./helpers";

test.describe("dashboard", () => {
  test("shows the live board, rooms, stations and charts", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/dashboard");
    // The page title is a greeting ("Good afternoon, <name>"), not "Dashboard".
    await expect(page.getByRole("heading", { level: 1, name: /^Good (morning|afternoon|evening)/ })).toBeVisible();
    for (const section of ["Live status board", "Rooms", "Checkout Activity", "Loan Status"]) {
      await expect(page.getByText(section, { exact: true }).first()).toBeVisible();
    }
    await page.waitForLoadState("networkidle");
    errors.expectNone();
  });

  test("the sidebar reaches every section", async ({ page }) => {
    await page.goto("/home/dashboard");
    // Rail links carry the page name as their title (and their label once the rail expands).
    for (const name of ["Assets", "Loans", "Events", "Audits", "Rooms & stations", "Notifications", "Settings"]) {
      await page.getByRole("link", { name }).first().click();
      await expect(page.locator("main h1").first()).toBeVisible();
    }
  });
});

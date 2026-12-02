import { expect, test } from "@playwright/test";
import { watchForErrors } from "./helpers";

// Every page in the sidebar opens, shows its title, and neither crashes nor gets a 5xx from the API.
// Read only: safe against any backend.
const PAGES = [
  "/home/dashboard",
  "/home/inventory-list",
  "/home/loans",
  "/home/anomalies",
  "/home/violations",
  "/home/rfid-controller",
  "/home/events",
  "/home/audits",
  "/home/user-management",
  "/home/auth-cards",
  "/home/rooms",
  "/home/reports",
  "/home/activity-logs",
  "/home/notifications",
  "/home/settings",
];

for (const path of PAGES) {
  test(`opens ${path}`, async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.locator("main h1").first()).toBeVisible();
    // Let the page's first requests settle so a late 5xx is caught too.
    await page.waitForLoadState("networkidle");
    errors.expectNone();
  });
}

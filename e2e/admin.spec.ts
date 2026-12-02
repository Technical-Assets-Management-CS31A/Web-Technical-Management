import { expect, test } from "@playwright/test";
import { watchForErrors } from "./helpers";

// Reports, activity logs, notifications and settings. All read only: business rules and the
// data-retention deletion are opened but never saved or run.

test.describe("reports", () => {
  test("every period range loads", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/reports");
    await expect(page.getByRole("heading", { name: "Reports", exact: true }).first()).toBeVisible();
    for (const range of ["30 days", "90 days", "7 days"]) {
      await page.getByRole("button", { name: range, exact: true }).click();
      await page.waitForLoadState("networkidle");
    }
    errors.expectNone();
  });

  test("each report opens from its link", async ({ page }) => {
    const errors = watchForErrors(page);
    for (const key of ["loans", "anomalies", "violations", "kiosk", "stations", "audits", "events"]) {
      await page.goto(`/home/reports?report=${key}`);
      await expect(page.getByText(/Couldn't load this report/)).toHaveCount(0);
    }
    errors.expectNone();
  });
});

test.describe("activity logs", () => {
  test("list, search and open an entry", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/activity-logs");
    await expect(page.getByRole("heading", { name: "Activity Logs", exact: true })).toBeVisible();
    await expect(page.getByText("Recent activity")).toBeVisible();

    test.skip((await page.getByRole("row").count()) < 2, "No activity on this backend.");
    await page.getByRole("row").nth(1).click();
    await expect(page).toHaveURL(/\/home\/activity-logs\/.+/);
    await expect(page.getByText("Performed by")).toBeVisible();
    errors.expectNone();
  });
});

test.describe("notifications", () => {
  test("all and unread filters; opening does not mark read", async ({ page }) => {
    const errors = watchForErrors(page);
    let markedRead = false;
    page.on("request", (req) => {
      if (req.method() === "POST" && /\/notifications\/[^/]+\/read$/.test(req.url())) markedRead = true;
    });
    await page.goto("/home/notifications");
    await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Unread", exact: true }).click();
    await page.getByRole("button", { name: "All", exact: true }).click();
    await expect(page.getByText(/Showing \d+ of \d+/)).toBeVisible();

    const openLoan = page.getByText("Open loan").first();
    if (await openLoan.count()) {
      await openLoan.click();
      await expect(page).toHaveURL(/\/home\/loans\//);
      expect(markedRead).toBe(false);
    }
    errors.expectNone();
  });
});

test.describe("settings", () => {
  test("every tab opens", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/settings");
    await expect(page.getByRole("heading", { name: "Settings", exact: true }).first()).toBeVisible();
    for (const tab of ["Business rules", "Inventory", "Appearance", "Guide", "Profile"]) {
      await page.getByRole("button", { name: new RegExp(`^${tab}`) }).first().click();
    }
    errors.expectNone();
  });

  test("data retention needs the typed word and can be cancelled (nothing is deleted)", async ({ page }) => {
    let purged = false;
    page.on("request", (req) => {
      if (req.url().includes("/data-retention/purge")) purged = true;
    });
    await page.goto("/home/settings");
    const tab = page.getByRole("button", { name: /^Data retention/ }).first();
    test.skip((await tab.count()) === 0, "Data retention is admin only.");
    await tab.click();

    await page.getByRole("button", { name: "Delete…" }).first().click();
    const run = page.getByRole("button", { name: "Delete permanently" });
    await expect(run).toBeDisabled();
    await page.getByLabel(/Type DELETE to confirm/).fill("delete");
    await expect(run).toBeDisabled(); // case-sensitive
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(run).toHaveCount(0);
    expect(purged).toBe(false);
  });
});

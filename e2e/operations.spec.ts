import { expect, test } from "@playwright/test";
import { watchForErrors } from "./helpers";

// Anomalies, violations and the counter pages. Their actions act on real incidents and students,
// so these only check the pages and their filters.

test.describe("anomalies", () => {
  test("active and resolved views, search", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/anomalies");
    await expect(page.getByRole("heading", { name: "Anomalies", exact: true })).toBeVisible();
    // The view is kept in the URL (?view=resolved); the active tab's name includes its count ("Active queue13").
    await page.getByRole("button", { name: "Resolved", exact: true }).click();
    await expect(page).toHaveURL(/view=resolved/);
    await page.getByRole("button", { name: /^Active queue/ }).click();
    await expect(page).not.toHaveURL(/view=resolved/);
    await page.getByPlaceholder("Search by asset, loan, room or station").fill("zz-none-zz");
    errors.expectNone();
  });
});

test.describe("violations", () => {
  test("students, instructors and event liabilities tabs", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/violations");
    await expect(page.getByRole("heading", { name: "Violations", exact: true })).toBeVisible();
    for (const tab of ["Instructors", "Event liabilities", "Students"]) {
      await page.getByRole("button", { name: new RegExp(`^${tab}`) }).first().click();
    }
    await expect(page).toHaveURL(/\/home\/violations/);
    errors.expectNone();
  });
});

test.describe("counter", () => {
  test("counter station page and its links", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/rfid-controller");
    await expect(page.getByRole("heading", { name: "Counter Station", exact: true })).toBeVisible();
    await expect(page.getByText("Open counter webcam")).toBeVisible();
    await expect(page.getByText("Open kiosk confirmation")).toBeVisible();
    errors.expectNone();
  });

  test("kiosk confirmation display", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/counter-display");
    await expect(page.getByRole("heading", { name: "Kiosk confirmation", exact: true })).toBeVisible();
    errors.expectNone();
  });

  test("counter webcam page (no camera in CI)", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/counter-camera");
    await expect(page.getByRole("heading", { name: "Counter webcam", exact: true })).toBeVisible();
    await expect(page.getByText("Checks", { exact: true })).toBeVisible();
    errors.expectNone();
  });
});

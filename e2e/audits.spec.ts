import { expect, test } from "@playwright/test";
import { expectToast, watchForErrors, writesAllowed } from "./helpers";

test.describe("audits", () => {
  test("room rosters tab lists a room's assets (read only)", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/audits");
    await page.getByRole("button", { name: "Room rosters" }).click();
    await expect(page.getByRole("button", { name: "Checklist CSV" })).toBeVisible();
    await expect(page.getByText(/asset\(s\) on this roster|No assets have this room|Add a room first/)).toBeVisible();
    errors.expectNone();
  });

  // A completed audit stays in the database, so this only runs with E2E_ALLOW_WRITES=1.
  test("start an audit, send a scan, complete it", async ({ page }) => {
    test.skip(!writesAllowed, "Set E2E_ALLOW_WRITES=1 to run specs that create records.");
    const errors = watchForErrors(page);
    await page.goto("/home/audits");

    await page.getByRole("button", { name: "Start audit" }).click();
    const dialog = page.getByRole("dialog");
    const room = dialog.getByLabel("Room");
    test.skip((await room.locator("option").count()) < 2, "No rooms on this backend.");
    await room.selectOption({ index: 1 });
    await dialog.getByRole("button", { name: "Start audit" }).click();
    await expectToast(page, "Audit Started");

    // An id that matches no asset is recorded as UNKNOWN.
    await page.getByLabel("Record scans").fill("tams:asset:00000000-0000-0000-0000-00000000e2e0");
    await page.getByRole("button", { name: "Send scans" }).click();
    await expectToast(page, "Scans Recorded");
    await expect(page.getByText(/^Unknown · \d+$/)).toBeVisible();

    await page.getByRole("button", { name: "Complete" }).click();
    await page.getByRole("button", { name: "Complete audit" }).click();
    await expectToast(page, "Audit Completed");

    // A completed audit offers its reports.
    await expect(page.getByRole("button", { name: "PDF" })).toBeVisible();
    errors.expectNone();
  });
});

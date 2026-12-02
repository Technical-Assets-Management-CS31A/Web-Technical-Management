import { expect, test } from "@playwright/test";
import { confirmModal, dialog, expectToast, uniq, watchForErrors, writesAllowed, WRITES_SKIP_REASON } from "./helpers";

test.describe("rooms (read only)", () => {
  test("list, kind filter and room detail", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/rooms");
    await expect(page.getByRole("heading", { name: "Rooms & stations", exact: true })).toBeVisible();
    for (const kind of ["Classrooms", "Storage", "All"]) {
      await page.getByRole("button", { name: kind, exact: true }).click();
    }
    await page.getByPlaceholder("Search by code, name or building").fill("zz-none-zz");
    await expect(page.getByText("No rooms found")).toBeVisible();
    errors.expectNone();
  });
});

test.describe("rooms (writes)", () => {
  test.skip(!writesAllowed, WRITES_SKIP_REASON);

  test("room and room station: create, key, rotate, delete, restore", async ({ page }) => {
    const errors = watchForErrors(page);
    const code = `E2E${uniq()}`;
    const station = `RS-${code}`;
    await page.goto("/home/rooms");

    // ── Room ──
    await page.getByRole("button", { name: "New room" }).click();
    await dialog(page).getByLabel("Room code").fill(code);
    await dialog(page).getByLabel("Name").fill("E2E Lab");
    await dialog(page).getByLabel("Building").fill("E2E Building");
    await dialog(page).getByRole("button", { name: "Add room" }).click();
    await expectToast(page, "Room Added");

    await page.getByPlaceholder("Search by code, name or building").fill(code);
    await page.getByRole("button", { name: new RegExp(code) }).first().click();
    await expect(page.getByRole("heading", { name: code, exact: true })).toBeVisible();

    // ── Station: its key is shown once after creating ──
    await page.getByRole("button", { name: "Add station" }).click();
    await dialog(page).getByLabel("Station code").fill(station);
    await dialog(page).getByRole("button", { name: "Register station" }).click();
    await expectToast(page, "Station Registered");
    await expect(page.getByRole("heading", { name: "Station key", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "I saved the key" }).click();

    // ── Rotate the key: a new one is shown ──
    await page.getByRole("button", { name: `Rotate key ${station}` }).click();
    await confirmModal(page, "Rotate station key");
    await expect(page.getByRole("heading", { name: "Station key", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "I saved the key" }).click();

    // ── Delete station and room ──
    await page.getByRole("button", { name: `Delete ${station}` }).click();
    await confirmModal(page, "Delete station");
    await expectToast(page, "Station Deleted");
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await confirmModal(page, "Delete room");
    await expectToast(page, "Room Deleted");

    // ── Restore (admin), then clean up ──
    await page.getByRole("button", { name: "Show deleted" }).click();
    const deleted = page.getByRole("listitem").filter({ hasText: code }).first();
    await deleted.getByRole("button", { name: "Restore" }).click();
    await expectToast(page, "Room Restored");
    await page.getByRole("button", { name: "Show deleted" }).click();
    await page.getByRole("button", { name: new RegExp(code) }).first().click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await confirmModal(page, "Delete room");
    errors.expectNone();
  });
});

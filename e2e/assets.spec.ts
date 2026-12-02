import { expect, test } from "@playwright/test";
import {
  confirmModal,
  dialog,
  expectToast,
  rowWith,
  tinyPng,
  uniq,
  watchForErrors,
  writesAllowed,
  WRITES_SKIP_REASON,
} from "./helpers";

test.describe("assets (read only)", () => {
  test("list, search and filters", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/inventory-list");
    await expect(page.getByRole("heading", { name: "Assets", exact: true })).toBeVisible();
    await expect(page.getByText("Total assets")).toBeVisible();

    await page.getByPlaceholder("Search name, code, serial or tag...").fill("zz-no-such-asset-zz");
    await expect(page.getByText("No assets found")).toBeVisible();
    await page.getByPlaceholder("Search name, code, serial or tag...").fill("");

    await page.getByRole("button", { name: "Show deleted" }).click();
    await page.getByRole("button", { name: "Show deleted" }).click();
    errors.expectNone();
  });

  test("asset detail opens from the list", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/inventory-list");
    const firstRow = page.getByRole("row").nth(1);
    test.skip((await page.getByRole("row").count()) < 2, "No assets on this backend.");
    await firstRow.click();
    await expect(page).toHaveURL(/\/home\/item\//);
    await expect(page.getByText("Back to Assets")).toBeVisible();
    await expect(page.getByText("Photo", { exact: true })).toBeVisible();
    errors.expectNone();
  });
});

test.describe("assets (writes)", () => {
  test.skip(!writesAllowed, WRITES_SKIP_REASON);

  test("register a fixed asset, edit it, add and remove a photo, delete and restore it", async ({ page }) => {
    const errors = watchForErrors(page);
    const code = `E2E-${uniq()}`;
    await page.goto("/home/inventory-list");

    // ── Register (fixed assets need no RFID tag) ──
    await page.getByRole("button", { name: "New asset" }).click();
    const form = dialog(page);
    await form.getByLabel("Asset code").fill(code);
    await form.getByLabel("Name", { exact: true }).fill("E2E Wall Clock");
    const category = form.getByLabel("Category");
    test.skip((await category.locator("option").count()) < 2, "No asset categories on this backend.");
    await category.selectOption({ index: 1 });
    await form.getByLabel("Type", { exact: true }).selectOption("FIXED");
    const room = form.getByLabel("Roster room");
    test.skip((await room.locator("option").count()) < 2, "No classroom to hold a fixed asset.");
    await room.selectOption({ index: 1 });
    await form.getByLabel("Replacement cost (PHP)").fill("150");
    await form.getByRole("button", { name: "Next: RFID tag" }).click();
    await form.getByRole("button", { name: "Register without tag" }).click();
    await expectToast(page, "Asset Added");
    await dialog(page).getByRole("button", { name: "Done" }).click();

    // ── Open it ──
    await page.getByPlaceholder("Search name, code, serial or tag...").fill(code);
    await rowWith(page, code).click();
    await expect(page.getByText(code).first()).toBeVisible();

    // ── Edit ──
    await page.getByRole("button", { name: "Edit Asset" }).click();
    await dialog(page).getByLabel("Name", { exact: true }).fill("E2E Wall Clock (edited)");
    await dialog(page).getByRole("button", { name: "Save changes" }).click();
    await expectToast(page, "Asset Updated");
    await expect(page.getByRole("heading", { name: "E2E Wall Clock (edited)", exact: true })).toBeVisible();

    // ── Photo ──
    await page.locator('input[type="file"][accept*="image"]').setInputFiles(tinyPng());
    await expectToast(page, "Photo Uploaded");
    await expect(page.getByAltText(`Photo of ${code}`)).toBeVisible();
    await page.getByRole("button", { name: "Remove photo" }).click();
    await confirmModal(page, "Remove photo");
    await expectToast(page, "Photo Removed");
    await expect(page.getByText("No photo yet")).toBeVisible();

    // ── Delete, restore, delete again (leaves it soft-deleted) ──
    await page.getByText("Back to Assets").click();
    await page.getByPlaceholder("Search name, code, serial or tag...").fill(code);
    await rowWith(page, code).getByTitle("Delete asset").click();
    await confirmModal(page, "Delete asset");
    await page.getByRole("button", { name: "Show deleted" }).click();
    await rowWith(page, code).getByRole("button", { name: "Restore" }).click();
    await expect(rowWith(page, code).getByTitle("Delete asset")).toBeVisible();
    await rowWith(page, code).getByTitle("Delete asset").click();
    await confirmModal(page, "Delete asset");

    errors.expectNone();
  });

  test("add, toggle and remove an asset category", async ({ page }) => {
    const errors = watchForErrors(page);
    const name = `E2E Category ${uniq()}`;
    await page.goto("/home/settings");
    await page.getByRole("button", { name: /Inventory/ }).first().click();

    await page.getByLabel("New category").fill(name);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expectToast(page, "Category Added");

    const item = page.getByRole("listitem").filter({ hasText: name });
    await item.getByTitle("Toggle whether assets in this category can be borrowed").click();
    await item.getByRole("button", { name: `Delete ${name}` }).click();
    await expectToast(page, "Category Removed");
    await expect(page.getByText(name)).toHaveCount(0);
    errors.expectNone();
  });
});

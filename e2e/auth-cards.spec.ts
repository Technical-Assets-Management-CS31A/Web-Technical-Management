import { expect, test } from "@playwright/test";
import { confirmModal, dialog, expectToast, randomUid, rowWith, watchForErrors, writesAllowed, WRITES_SKIP_REASON } from "./helpers";

test.describe("auth cards (read only)", () => {
  test("list and search", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/auth-cards");
    await expect(page.getByRole("heading", { name: "Authorization cards", exact: true })).toBeVisible();
    await page.getByPlaceholder("Search by card UID, instructor or employee no.").fill("zz-none-zz");
    await expect(page.getByText("No cards found")).toBeVisible();
    errors.expectNone();
  });
});

test.describe("auth cards (writes)", () => {
  test.skip(!writesAllowed, WRITES_SKIP_REASON);

  // Cards are never deleted (they stay as history), so this leaves a revoked card behind.
  test("register, mark lost and found, replace and revoke a card", async ({ page }) => {
    const errors = watchForErrors(page);
    const uid = randomUid();
    const replacement = randomUid();
    await page.goto("/home/auth-cards");

    // Uses an instructor who has no active card, so the test does not disturb a working card.
    const typeUid = page.getByRole("button", { name: "Type UID" }).first();
    test.skip((await typeUid.count()) === 0, "Every instructor already has a card.");
    await typeUid.click();
    await dialog(page).getByLabel("Card UID").fill(uid);
    await dialog(page).getByRole("button", { name: "Register card" }).click();
    await expectToast(page, "Card Registered");

    const search = page.getByPlaceholder("Search by card UID, instructor or employee no.");
    await search.fill(uid);
    await rowWith(page, uid).getByRole("button", { name: "Mark lost" }).click();
    await expectToast(page, "Card Updated");
    await rowWith(page, uid).getByRole("button", { name: "Mark found" }).click();
    await expectToast(page, "Card Updated");

    await rowWith(page, uid).getByRole("button", { name: "Replace" }).click();
    await dialog(page).getByLabel("New card UID").fill(replacement);
    await dialog(page).getByRole("button", { name: "Replace card" }).click();
    await expectToast(page, "Card Replaced");

    await search.fill(replacement);
    await rowWith(page, replacement).getByRole("button", { name: "Revoke" }).click();
    await confirmModal(page, "Revoke card");
    await expectToast(page, "Card Updated");
    await expect(rowWith(page, replacement)).toContainText(/Revoked/i);
    errors.expectNone();
  });
});

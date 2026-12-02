import { expect, test } from "@playwright/test";
import { dialog, watchForErrors } from "./helpers";

// Loans are made at the kiosk, so these stay read only. The manual-loan dialog is checked up to its
// validation; recording a real one would put a loan on a real student.
test.describe("loans", () => {
  test("status tabs, room filter and search", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/loans");
    await expect(page.getByRole("heading", { name: "Loans", exact: true })).toBeVisible();

    for (const tab of ["Active", "Overdue", "Returned", "Missing", "Voided", "All"]) {
      await page.getByRole("button", { name: new RegExp(`^${tab}`) }).first().click();
    }
    await page.getByPlaceholder("Search asset, loan no., student or room...").fill("zz-no-such-loan-zz");
    await expect(page.getByText(/No matching loans|No loans yet/)).toBeVisible();
    errors.expectNone();
  });

  test("loan detail shows the photo area, timeline and ledger", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/loans");
    test.skip((await page.getByRole("row").count()) < 2, "No loans on this backend.");
    await page.getByRole("row").nth(1).click();
    await expect(page).toHaveURL(/\/home\/loans\/[0-9a-f-]+$/);
    await expect(page.getByText("Timeline", { exact: true })).toBeVisible();
    await expect(page.getByText("Approval ledger", { exact: true })).toBeVisible();
    await expect(page.getByText("Checkout photo").first()).toBeVisible();
    errors.expectNone();
  });

  test("manual loan dialog validates before sending anything", async ({ page }) => {
    const errors = watchForErrors(page);
    let posted = false;
    page.on("request", (req) => {
      if (req.method() === "POST" && req.url().includes("/loans/manual")) posted = true;
    });
    await page.goto("/home/loans");
    await page.getByRole("button", { name: "Record manual loan" }).click();
    const form = dialog(page);
    await expect(form.getByText("Record manual loan")).toBeVisible();
    await form.getByRole("button", { name: /^Lend/ }).click();
    await expect(form.getByText("Choose the student")).toBeVisible();
    await expect(form.getByText("Choose at least one item")).toBeVisible();
    await expect(form.getByText("Choose the destination room")).toBeVisible();
    await expect(form.getByText("Say why the kiosk was bypassed")).toBeVisible();
    await form.getByRole("button", { name: "Cancel" }).click();
    expect(posted).toBe(false);
    errors.expectNone();
  });
});

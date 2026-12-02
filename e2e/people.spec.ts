import { expect, test } from "@playwright/test";
import {
  confirmModal,
  dialog,
  expectToast,
  rowAction,
  rowWith,
  selectOptionContaining,
  uniq,
  watchForErrors,
  writesAllowed,
  WRITES_SKIP_REASON,
} from "./helpers";

test.describe("people (read only)", () => {
  test("accounts, students and sections tabs", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/user-management");
    await expect(page.getByRole("heading", { name: "People", exact: true })).toBeVisible();

    await page.getByPlaceholder("Search by name, email, employee no. or role").fill("zz-nobody-zz");
    await expect(page.getByText("No accounts found")).toBeVisible();

    await page.getByRole("button", { name: /^Students/ }).first().click();
    await expect(page.getByRole("heading", { name: "Student roster", exact: true })).toBeVisible();
    await page.getByRole("button", { name: /^Sections/ }).first().click();
    await expect(page.getByRole("button", { name: "New section" })).toBeVisible();
    errors.expectNone();
  });
});

test.describe("people (writes)", () => {
  test.skip(!writesAllowed, WRITES_SKIP_REASON);
  test.describe.configure({ mode: "serial" });

  const id = uniq();
  const email = `e2e.${id.toLowerCase()}@aclc.edu.ph`;
  const section = `E2E-${id}`;
  const studentNo = `E2E-${id}`;

  test("create an account, deactivate it, reset its password, delete and restore it", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/user-management");

    await page.getByRole("button", { name: "New account" }).click();
    const form = dialog(page);
    await form.getByLabel("Employee number").fill(`E2E${id}`);
    await form.getByLabel("First name").fill("Eetoo");
    await form.getByLabel("Last name").fill(`Tester ${id}`);
    await form.getByLabel("Email").fill(email);
    await form.getByLabel("Role").selectOption("CUSTODIAN");
    await form.getByLabel("Password", { exact: true }).fill("E2e-Password-123");
    await form.getByLabel("Confirm password").fill("E2e-Password-123");
    await form.getByRole("button", { name: "Create account" }).click();
    await expectToast(page, "Account Created");

    const search = page.getByPlaceholder("Search by name, email, employee no. or role");
    await search.fill(email);
    await expect(rowWith(page, email)).toBeVisible();

    // Status goes through activate/deactivate (PUT /users ignores it).
    await rowAction(page, email, "Edit account");
    await dialog(page).getByLabel("Status").selectOption("INACTIVE");
    await dialog(page).getByRole("button", { name: "Save changes" }).click();
    await expectToast(page, "Account Updated");
    await expect(rowWith(page, email)).toContainText(/Inactive/i);

    // Admin password reset shows the one-time password.
    await rowAction(page, email, "Edit account");
    await dialog(page).getByRole("button", { name: "Reset password" }).click();
    await dialog(page).getByRole("button", { name: "Confirm reset" }).click();
    await expect(dialog(page).getByText("It is shown only once")).toBeVisible();
    await dialog(page).getByRole("button", { name: "Cancel" }).click();

    await rowAction(page, email, "Delete account");
    await confirmModal(page, "Delete account");
    await expectToast(page, "Account Deleted");

    await page.getByRole("button", { name: "Show deleted" }).click();
    await rowWith(page, email).getByRole("button", { name: "Restore" }).click();
    await expectToast(page, "Account Restored");

    // Clean up: leave it deleted.
    await rowAction(page, email, "Delete account");
    await confirmModal(page, "Delete account");
    await expectToast(page, "Account Deleted");
    errors.expectNone();
  });

  test("create and edit a section", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/user-management");
    await page.getByRole("button", { name: /^Sections/ }).first().click();

    await page.getByRole("button", { name: "New section" }).click();
    const form = dialog(page);
    await form.getByLabel("Section code").fill(section);
    await form.getByLabel("Program").fill("E2E Testing");
    await form.getByRole("button", { name: "Add section" }).click();
    await expectToast(page, "Section Added");

    await page.getByPlaceholder("Search code or program").fill(section);
    await page.getByRole("button", { name: `Edit ${section}` }).click();
    await dialog(page).getByLabel("Program").fill("E2E Testing (edited)");
    await dialog(page).getByRole("button", { name: "Save changes" }).click();
    await expectToast(page, "Section Updated");
    await expect(rowWith(page, section)).toContainText("E2E Testing (edited)");
    errors.expectNone();
  });

  test("add, edit, delete and restore a student", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto("/home/user-management");
    await page.getByRole("button", { name: /^Students/ }).first().click();

    await page.getByRole("button", { name: "Add student" }).click();
    const form = dialog(page);
    await form.getByLabel("Student number").fill(studentNo);
    await form.getByLabel("First name").fill("Eetoo");
    await form.getByLabel("Last name").fill(`Student ${uniq()}`);
    await selectOptionContaining(form.getByLabel("Section"), section);
    await form.getByRole("button", { name: "Add student" }).click();
    await expectToast(page, "Student Added");

    await page.getByPlaceholder("Search by name or student no.").fill(studentNo);
    await rowAction(page, studentNo, "Edit student");
    await dialog(page).getByLabel("First name").fill("Edited");
    await dialog(page).getByRole("button", { name: "Save changes" }).click();
    await expectToast(page, "Student Updated");

    // The fingerprint dialog opens (no enrollment is started).
    await rowAction(page, studentNo, "Enroll fingerprint");
    await expect(page.getByText(/enrollment mode for this student|No counter kiosk is set up/)).toBeVisible();
    // The X and the footer button are both named "Close"; the footer one is last.
    await page.getByRole("button", { name: "Close", exact: true }).last().click();

    await rowAction(page, studentNo, "Delete student");
    await confirmModal(page, "Delete student");
    await expectToast(page, "Student Deleted");
    await page.getByRole("button", { name: "Show deleted" }).click();
    await rowWith(page, studentNo).getByRole("button", { name: "Restore" }).click();
    await expectToast(page, "Student Restored");

    // Clean up.
    await rowAction(page, studentNo, "Delete student");
    await confirmModal(page, "Delete student");
    errors.expectNone();
  });
});

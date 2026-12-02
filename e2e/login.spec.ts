import { expect, test } from "@playwright/test";
import { signIn, watchForErrors } from "./helpers";

test.describe("login", () => {
  test("asks for email and password before calling the server", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Email is required")).toBeVisible();
    await expect(page.getByText("Password is required")).toBeVisible();
  });

  test("rejects a wrong password", async ({ page }) => {
    const errors = watchForErrors(page);
    await signIn(page, "nobody@aclc.edu.ph", "definitely-wrong-password");
    await expect(page.getByRole("alert").filter({ hasText: /invalid email or password/i })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    errors.expectNone();
  });

  test("protected pages send a signed-out visitor to the login page", async ({ page }) => {
    await page.goto("/home/dashboard");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });
});

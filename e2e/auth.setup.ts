import { expect, test as setup } from "@playwright/test";
import { credentials, signIn } from "./helpers";

const authFile = "e2e/.auth/user.json";

// Signs in once; the other specs reuse this session instead of logging in every time.
setup("sign in", async ({ page }) => {
  const { email, password } = credentials();
  await signIn(page, email, password);
  // Staff land on the dashboard, instructors on loans.
  await expect(page).toHaveURL(/\/home\/(dashboard|loans)/);
  await page.context().storageState({ path: authFile });
});

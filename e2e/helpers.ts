import { expect, type Locator, type Page } from "@playwright/test";

export const credentials = () => {
  const email = process.env.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD;
  if (!email || !password) throw new Error("Set E2E_EMAIL and E2E_PASSWORD (an ADMIN account) to run the e2e tests.");
  return { email, password };
};

export const writesAllowed = process.env.E2E_ALLOW_WRITES === "1";
export const WRITES_SKIP_REASON = "Set E2E_ALLOW_WRITES=1 to run specs that create records (local or test backend only).";

/** A unique, recognisable label for records a test creates, so leftovers are easy to find and clean up. */
export const runLabel = (what: string) => `E2E ${what} ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;

/** A short unique suffix (base 36 time) for codes with length limits, e.g. room or asset codes. */
export const uniq = () => Date.now().toString(36).toUpperCase().slice(-6);

/** 8 random hex characters, a valid RFID card UID. */
export const randomUid = () =>
  Array.from({ length: 8 }, () => "0123456789ABCDEF"[Math.floor(Math.random() * 16)]).join("");

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/**
 * Fails the test on uncaught page errors (like the "does not provide an export named default" crash)
 * and on any API call that answers 5xx. Call it before navigating, then `errors.expectNone()` at the end.
 */
export function watchForErrors(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (err) => problems.push(`page error: ${err.message}`));
  page.on("response", (res) => {
    if (res.status() >= 500) problems.push(`${res.status()} ${res.request().method()} ${res.url()}`);
  });
  return {
    expectNone: () => expect(problems, problems.join("\n")).toEqual([]),
  };
}

/** Toasts show a title and a message; matching the title is enough. */
export const expectToast = (page: Page, title: string) =>
  expect(page.getByText(title, { exact: true }).first()).toBeVisible();

/** The open form dialog (FormDialog renders role="dialog"). */
export const dialog = (page: Page) => page.getByRole("dialog").last();

/**
 * PopUpModal (delete, close, complete, rotate…) confirms with "<Label> <noun>", e.g. "Delete room".
 * The page often has a button with the same name, so the modal's (rendered last) is the one clicked.
 */
export const confirmModal = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).last().click();

/** A table row containing the text. */
export const rowWith = (page: Page, text: string): Locator => page.getByRole("row").filter({ hasText: text }).first();

/** Opens a row's "More actions" menu and clicks an item in it. */
export async function rowAction(page: Page, rowText: string, action: string) {
  await rowWith(page, rowText).getByTitle("More actions").click();
  await page.getByRole("button", { name: action }).click();
}

/** Selects the first option whose text contains `text` (selectOption needs the exact label otherwise). */
export async function selectOptionContaining(select: Locator, text: string) {
  const value = await select.locator("option", { hasText: text }).first().getAttribute("value");
  if (!value) throw new Error(`No option containing "${text}"`);
  await select.selectOption(value);
}

/** Smallest valid PNG (1x1), for upload tests. */
export const tinyPng = () => ({
  name: "e2e.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
});

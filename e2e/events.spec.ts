import { expect, test } from "@playwright/test";
import { expectToast, runLabel, watchForErrors, writesAllowed } from "./helpers";

// Creates an event that stays in the database (events have no delete), so it only runs with E2E_ALLOW_WRITES=1.
test.describe("events", () => {
  test.skip(!writesAllowed, "Set E2E_ALLOW_WRITES=1 to run specs that create records.");

  test("create, edit and close an event", async ({ page }) => {
    const errors = watchForErrors(page);
    const title = runLabel("event");
    await page.goto("/home/events");

    await page.getByRole("button", { name: "New event" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("New event")).toBeVisible();

    // The coordinator must be an account flagged as event coordinator; without one the form cannot be sent.
    const coordinator = dialog.getByLabel("Coordinator");
    const options = await coordinator.locator("option").count();
    test.skip(options < 2, "No account is flagged as event coordinator on this backend.");

    await dialog.getByLabel("Title").fill(title);
    await dialog.getByLabel("Venue", { exact: true }).fill("E2E Gymnasium");
    await dialog.getByLabel("Starts").fill("2030-01-15T08:00");
    await dialog.getByLabel("Ends").fill("2030-01-15T17:00");
    await coordinator.selectOption({ index: 1 });
    await dialog.getByRole("button", { name: "Create event" }).click();
    await expectToast(page, "Event Created");

    // Find it (search goes to the server) and select it.
    await page.getByPlaceholder("Search title or venue").fill(title);
    await page.getByRole("button", { name: new RegExp(title) }).click();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByRole("dialog").getByLabel("Venue", { exact: true }).fill("E2E Covered Court");
    await page.getByRole("dialog").getByRole("button", { name: "Save changes" }).click();
    await expectToast(page, "Event Updated");
    await expect(page.getByText("E2E Covered Court").first()).toBeVisible();

    // The header button opens the confirm modal; its own button carries the same name, so take the last.
    await page.getByRole("button", { name: "Close event" }).click();
    await page.getByRole("button", { name: "Close event" }).last().click();
    await expectToast(page, "Event Closed");
    await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);

    errors.expectNone();
  });
});

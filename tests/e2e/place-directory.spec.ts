import { test, expect } from "@playwright/test";

test("location explorer checks country, district and place boundaries", async ({
  page,
}) => {
  test.skip(
    !process.env.PLACE_DIRECTORY_PATH,
    "Requires the local LGD and GeoNames index",
  );
  const api = "/api/geo/places";
  expect((await page.request.get(api)).status()).toBe(401);
  await page.goto("/admin/login");
  await page.locator("input[type=text]").fill("admin");
  await page.locator("input[type=password]").fill(process.env.E2E_PASSWORD!);
  await page.click('button:has-text("Sign In to Admin Console")');
  await page.waitForURL(/\/admin$/);
  await page.goto("/admin/ai-intelligence");
  const panel = page
    .locator("section")
    .filter({ hasText: "Locations & news" })
    .last();
  const fields = panel.locator("select");
  await expect(fields.nth(1).locator("option")).toHaveCount(37);
  await fields.nth(1).selectOption("IN.33");
  await fields.nth(2).selectOption("IN.33.568");
  await expect(panel.getByText("All district news")).toBeVisible();
  await expect(panel.locator("[aria-pressed]").first()).toBeVisible();
  await panel.locator("[aria-pressed]").first().click();
  await expect(panel.locator('[aria-pressed="true"]')).toHaveCount(1);
  await fields.first().selectOption("US");
  await fields.nth(1).selectOption("US.CA");
  await fields.nth(2).selectOption("US.CA.037");
  await panel.locator("input").fill("Pasadena");
  await expect(
    panel.locator("[aria-pressed]").filter({ hasText: "Pasadena" }).first(),
  ).toBeVisible();
  expect(
    (await page.request.get(api + "?country=IN&state=US.CA")).status(),
  ).toBe(400);
  expect(
    (
      await page.request.get(
        api + "?country=IN&state=IN.33&district=IN.33.568&place=G5128581",
      )
    ).status(),
  ).toBe(400);
});

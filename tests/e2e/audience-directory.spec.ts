import { test, expect } from "@playwright/test";

test("Audience review and worldwide publisher directory on desktop and mobile", async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/admin/login");
  await page.locator("input[type=text]").fill("admin");
  await page.locator("input[type=password]").fill(process.env.E2E_PASSWORD!);
  await page.locator("button[type=submit]").click();
  await page.waitForURL("**/admin");
  const health=await page.request.get("/api/health/editorial");
  expect(health.ok()).toBe(true);
  expect((await health.json()).slots).toBeGreaterThanOrEqual(0);
  await page.goto("/admin/audience");
  await expect(page.getByRole("heading", { name: "Audience & inbox" })).toBeVisible();
  await expect(page.getByText(/No subscribers yet|of \d+$/).first()).toBeVisible({ timeout: 20000 });
  await page.getByPlaceholder("This week in real estate").fill("Editorial preview");
  await page.locator("textarea").first().fill("Property market newsletter preview");
  await page.getByRole("button", { name: "Review newsletter" }).click();
  await expect(page.getByRole("heading", { name: "Editorial preview" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.goto("/admin/sources");
  await expect(page.getByText("Worldwide property news", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Filter by evidence")).toHaveValue("headlines");
  const response = await page.request.get("/api/sources?region=property&limit=48");
  expect(response.ok()).toBeTruthy();
  const data = await response.json();
  expect(data.totalSources).toBeGreaterThan(0);
  await expect(page.getByText(data.headlineSources.toLocaleString("en-IN"), {exact:true}).first()).toBeVisible();
  if (data.headlineSources >= 10000) {
    await expect(page.getByText("Goal of 10,000 domains reached")).toBeVisible();
  }
  expect(new Set(data.sources.map((s: { domain: string }) => s.domain)).size).toBe(data.sources.length);
  await expect(page.getByText("Open source story").first()).toBeVisible();
  const filtered = await page.request.get("/api/sources?region=property&language=en&q=property");
  expect(filtered.ok()).toBeTruthy();
  const subset = await filtered.json();
  expect(subset.sources.length).toBeGreaterThan(0);
  for (const source of subset.sources) expect(source.language).toBe("en");
  await page.getByLabel("Filter by news edition").selectOption("US");
  await expect(page.getByText(/US edition/).first()).toBeVisible();
  await page.getByLabel("Filter by news edition").selectOption("");
  await page.getByLabel("Filter by evidence").selectOption("GDELT");
  await expect(page.getByText("GDELT", { exact: true }).first()).toBeVisible();
  await page.getByLabel("Filter by evidence").selectOption("multiple");
  const details = page.locator("details").filter({ hasText: "More evidence" }).first();
  await details.locator("summary").click();
  await expect(details.locator("a").first()).toHaveAttribute("href", /^https:\/\//);
  await page.getByLabel("Filter by news edition").selectOption("US");
  await page.getByLabel("Filter by evidence").selectOption("Publisher RSS");
  await expect(page.getByLabel("Filter by news edition")).toHaveValue("");
  await expect(page.getByText("Publisher RSS feed").first()).toHaveAttribute("href", /^https:/);
  if (data.providers["Publisher page"]) {
    await page.getByLabel("Filter by evidence").selectOption("headlines");
    await page.getByLabel("Filter by news edition").selectOption("US");
    await page.getByLabel("Filter by evidence").selectOption("Publisher page");
    await expect(page.getByLabel("Filter by news edition")).toBeDisabled();
    await expect(page.getByLabel("Filter by news edition")).toHaveValue("");
    await expect(page.getByText("Publisher page", { exact: true }).first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});

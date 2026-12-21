import { test, expect } from "@playwright/test";

test.describe("Nesture Journal - Complete Platform E2E Tests", () => {
  test("Homepage loads completely matching reference layout", async ({
    page,
  }) => {
    await page.goto("/");

    // 1. Verify Header & Logo
    await expect(page.locator("text=NESTURE").first()).toBeVisible();
    await expect(page.locator("text=JOURNAL").first()).toBeVisible();
    await expect(page.getByText("REAL ESTATE").first()).toBeVisible();

    // 2. Verify Realty Stocks Ticker
    await expect(page.locator("text=Realty Stocks").first()).toBeVisible();
    await expect(page.locator("text=DLF").first()).toBeVisible();
    await expect(page.locator("text=Godrej Prop").first()).toBeVisible();
    await expect(
      page.locator('a[href="/realty-stocks"]:visible').first(),
    ).toBeVisible();

    // 3. Verify Breaking News Banner
    await expect(
      page.getByText("BREAKING", { exact: true }).first(),
    ).toBeVisible();

    // 4. Verify Hero Section
    await expect(page.locator("h1, h2").first()).toBeVisible();
    await expect(page.locator("text=Read Full Story").first()).toBeVisible();

    // 5. Verify Stacked Stories on Right
    const sideStories = page.locator("#hero-side-stories a");
    await expect(sideStories).toHaveCount(3);
    await expect(sideStories.first()).toBeVisible();

    // 6. Verify 8 Category Navigation Ribbon
    await expect(
      page.locator('h4:has-text("Residential")').first(),
    ).toBeVisible();
    await expect(
      page.locator('h4:has-text("Commercial")').first(),
    ).toBeVisible();
    await expect(
      page.locator('h4:has-text("International")').first(),
    ).toBeVisible();
    await expect(page.locator('h4:has-text("Finance")').first()).toBeVisible();
    await expect(page.locator('h4:has-text("Legal")').first()).toBeVisible();
    await expect(
      page.locator('h4:has-text("Realty Tech")').first(),
    ).toBeVisible();
    await expect(
      page.locator('h4:has-text("Development")').first(),
    ).toBeVisible();
    await expect(page.locator('h4:has-text("General")').first()).toBeVisible();

    // 7. Verify Latest Insights
    await expect(page.locator("text=Latest Insights")).toBeVisible();
    await expect(page.locator("text=View All Articles").first()).toBeVisible();
    const insightCards = page.locator(
      'section:has-text("Latest Insights") a[href*="/articles/"]',
    );
    await expect(insightCards.first()).toBeVisible();

    // 8. Verify Market Intelligence Widget
    await expect(
      page.locator("text=Market Intelligence").first(),
    ).toBeVisible();
    await expect(page.locator("text=NIFTY Realty Index").first()).toBeVisible();
    await expect(page.getByText(/NSE BENCHMARK/i)).toBeVisible();
    for (const name of ["1M", "3M", "6M", "1Y"])
      await expect(
        page.getByRole("button", { name, exact: true }),
      ).toBeVisible();
    await expect(page.locator("text=AI Market Insights")).toBeVisible();
    await expect(page.locator("text=Explore Insights")).toBeVisible();

    // 9. Verify Footer
    await expect(page.locator('footer a[href="/about"]')).toBeVisible();
    await expect(page.locator("text=Get Daily Realty Briefings")).toBeVisible();
    await expect(
      page.locator("text=© 2026 Nesture Journal. All Rights Reserved."),
    ).toBeVisible();
  });

  test("Public pages render without server errors", async ({ page }) => {
    // Category page
    await page.goto("/category/residential");
    await expect(page.locator('h1:has-text("Residential")')).toBeVisible();

    // Article page
    await page.goto("/articles/the-future-of-real-estate-clearly-told");
    await expect(
      page.locator('h1:has-text("The Future of Real Estate, Clearly Told")'),
    ).toBeVisible();

    // Market Intelligence page
    await page.goto("/market-intelligence");
    await expect(
      page.locator("text=Real Estate Market Intelligence"),
    ).toBeVisible();

    // Realty Stocks page
    await page.goto("/realty-stocks");
    await expect(
      page.locator("text=Realty Equities & Listed Developers"),
    ).toBeVisible();

    // Search page
    await page.goto("/search?q=housing");
    await expect(
      page.locator('text=Search Results for "housing"'),
    ).toBeVisible();
  });

  test("Admin authentication flow works securely", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.locator('h1:has-text("NESTURE JOURNAL")')).toBeVisible();
    await expect(page.locator("text=Editorial Console Sign In")).toBeVisible();

    // Test invalid login error handling
    await page.fill('input[type="text"]', "wrong@example.com");
    await page.fill('input[type="password"]', "WrongPass123!");
    await page.click('button:has-text("Sign In to Admin Console")');
    await expect(
      page.locator("text=Invalid username or password."),
    ).toBeVisible();

    // Supply a test-only password
    if (!process.env.E2E_PASSWORD)
      throw new Error("Set E2E_PASSWORD for an isolated test database");
    await page.locator("input[type=text]").fill("admin");
    await page.locator("input[type=password]").fill(process.env.E2E_PASSWORD);
    await page.click('button:has-text("Sign In to Admin Console")');

    // Should redirect to /admin dashboard
    await page.waitForURL("**/admin");
    await expect(
      page.locator("text=Nesture Editorial Command Center"),
    ).toBeVisible();
  });

  test("New admin pages: Sources, Visual Customizer, Settings, Navbar, and Trash render", async ({
    page,
  }) => {
    // 1. Login first
    await page.goto("/admin/login");
    if (!process.env.E2E_PASSWORD)
      throw new Error("Set E2E_PASSWORD for an isolated test database");
    await page.locator("input[type=text]").fill("admin");
    await page.locator("input[type=password]").fill(process.env.E2E_PASSWORD);
    await page.click('button:has-text("Sign In to Admin Console")');
    await page.waitForURL("**/admin");

    // 2. Sources & Content Feeds (PropNewsTime, Realty & More)
    await page.goto("/admin/sources");
    await expect(
      page.locator('h1:has-text("News Sources & Publisher Websites")'),
    ).toBeVisible();
    await expect(
      page.locator("text=Worldwide property news").first(),
    ).toBeVisible();
    await expect(page.locator("text=Open source story").first()).toBeVisible();

    // 3. Visual Customizer Studio & Settings
    await page.goto("/admin/customize");
    await expect(page.locator("text=Nesture Visual Studio")).toBeVisible();
    await page.click('button:has-text("Packs")');
    await expect(page.locator("text=Emerald Editorial Ivory")).toBeVisible();

    await page.goto("/admin/settings");
    await expect(
      page.locator('h1:has-text("Profile & Platform Settings")'),
    ).toBeVisible();
    await expect(
      page.locator("text=Editorial Profile & Identity"),
    ).toBeVisible();

    // 4. Articles Delete / Trash
    await page.goto("/admin/articles/deleted");
    await expect(page.locator("text=Trash & Deleted Stories")).toBeVisible();

    // 5. Navbar Settings
    await page.goto("/admin/settings/navbar");
    await expect(
      page.locator('h1:has-text("Navigation Menu Settings")'),
    ).toBeVisible();

    // 6. Show Published Articles
    await page.goto("/admin/articles?status=PUBLISHED");
    await expect(
      page.locator('h1:has-text("Published Articles")'),
    ).toBeVisible();
    await page.click('button[title="Compact Table View"]');
    await expect(
      page.locator('th:has-text("Article Title, Source & Location")'),
    ).toBeVisible();

    // 7. Show Unpublished Articles (Card View matching reference)
    await page.goto("/admin/articles?status=UNPUBLISHED");
    await expect(
      page.locator('h1:has-text("Unpublished Articles")'),
    ).toBeVisible();
    await expect(page.locator("text=Showing 1 -").first()).toBeVisible();

    // 8. Add Article Page with Rich Text Toolbar & Full SEO
    await page.goto("/admin/articles/new");
    await expect(
      page.locator('h1:has-text("Create New Article")'),
    ).toBeVisible();
    await expect(page.locator("div[contenteditable=true]")).toBeVisible();
    await expect(page.locator('button:has-text("Save article")')).toBeVisible();
  });
});

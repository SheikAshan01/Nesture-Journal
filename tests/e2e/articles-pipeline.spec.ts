import { test, expect } from "@playwright/test";

test.describe("Phase 5: Article Pipeline, Images, Readiness & Edit Persistence", () => {
  test.beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || "");
    if (
      !["localhost", "127.0.0.1"].includes(url.hostname) ||
      !/(^|_)qa(_|$)|(^|_)test(_|$)/.test(url.pathname.slice(1))
    )
      throw new Error(
        "Use an isolated local QA database for the article fixtures",
      );
    const { PrismaClient } = await import("@prisma/client");
    const db = new PrismaClient({ datasourceUrl: url.href });
    try {
      const article = await db.article.findFirstOrThrow({
        where: {
          status: "PUBLISHED",
          id: { notIn: ["qa-property-1", "qa-property-2", "qa-property-3"] },
        },
      });
      for (const i of [1, 2, 3]) {
        const id = "qa-property-" + i;
        const data = {
          title: "Housing project in Chennai receives planning approval " + i,
          sourceName: "QA desk",
          content: ["","Chennai council approved a residential layout after reviewing water connections and access roads.",
            "New housing developments around the western suburbs include parks and community facilities.",
            "The sporting event will take place next month at the stadium."][i],
          originalSourceTitle:"Chennai housing report",originalSourceContent:"The housing council discussed planning and access roads.",isAiGenerated:false,originalLanguage:"en",
          imageRightsStatus:"IMAGE_UNAVAILABLE",imageStatus:"PLACEHOLDER",factCheckStatus:"UNCHECKED",
          editorialReadiness:"NEEDS_EDITORIAL_REVIEW",sourceContentStatus:"PARTIAL_SOURCE",
          featuredImage: null,
          status: "DRAFT",
          isDeleted: false,
          relevanceStatus: i === 3 ? "IRRELEVANT" : "RELEVANT",
          sourceUrl: "https://example.org/fixture/" + i,
        };
        await db.article.upsert({
          where: { id },
          create: { ...article, ...data, id, slug: id },
          update: data,
        });
      }
    } finally {
      await db.$disconnect();
    }
  });
  test("Articles dashboard shows neutral placeholders, backend readiness, and persists edits across reload", async ({
    page,
  }) => {
    // 1. Authenticate as Super Admin
    await page.goto("/admin/login");
    if (!process.env.E2E_PASSWORD)
      throw new Error("Set E2E_PASSWORD for an isolated test database");
    await page.locator("input[type=text]").fill("admin");
    await page.locator("input[type=password]").fill(process.env.E2E_PASSWORD);
    await page.click('button:has-text("Sign In to Admin Console")');
    await page.waitForURL(/\/admin$/);

    // 2. Open Unpublished Articles (DRAFT)
    const queue = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname === "/api/articles" && url.searchParams.get("status") === "UNPUBLISHED" && url.searchParams.has("page");
    });
    await page.goto("/admin/articles?status=UNPUBLISHED");
    expect((await queue).ok()).toBe(true);
    await expect(page.getByText("Retrieving live articles from PostgreSQL...")).toBeHidden();

    // Irrelevant screenshot articles must NOT appear in DRAFT queue
    await expect(page.locator("text=1 lakh autos for farmers")).toHaveCount(0);
    await expect(page.locator("text=64 AYUSH healthcare centres")).toHaveCount(
      0,
    );

    // Must NOT show hardcoded Unsplash fallback image
    const fallbackImgCount = await page
      .locator(
        'img[src*="photo-1545324418-cc1a3fa10c00"], img[src*="photo-1486406146926-c627a92ad1ab"]',
      )
      .count();
    expect(fallbackImgCount).toBe(0);

    // Missing images show neutral Nesture Journal placeholder
    await expect(
      page
        .locator('span:text-matches("No Verified Image|Image Rights Review")')
        .first(),
    ).toBeVisible();

    await expect(page.locator('a[href="/admin/review"]')).toHaveCount(0);
    await expect(page.getByLabel("Filter by editorial readiness")).toHaveCount(
      0,
    );
    await expect(
      page.getByText("Unpublished", { exact: true }).first(),
    ).toBeVisible();
    const storyFilter = page.getByLabel("Filter stories");
    await storyFilter.selectOption("IRRELEVANT");
    await expect(page.getByText("Irrelevant — Excluded").first()).toBeVisible();
    await storyFilter.selectOption("");

    // 3. Edit & Save persists across reload without affecting other articles
    const targetId = "qa-property-1";
    const otherId = "qa-property-2";

    const origTarget = await page.evaluate(
      async (id) =>
        (await fetch(`/api/articles/${id}`, { cache: "no-store" })).json(),
      targetId,
    );
    const origOther = await page.evaluate(
      async (id) =>
        (await fetch(`/api/articles/${id}`, { cache: "no-store" })).json(),
      otherId,
    );
    expect(origTarget.article).toBeTruthy();
    expect(origOther.article).toBeTruthy();

    await page.goto(`/admin/articles/${targetId}/edit`);
    const titleInput = page.locator('input[placeholder*="83.8"]').first();
    await expect(titleInput).toBeVisible();
    const updatedTitle = `${origTarget.article.title} [E2E Verified]`;
    await titleInput.fill(updatedTitle);

    const saveDraftBtn = page.locator('button:has-text("Save Draft")').first();
    const saved = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/articles/" + targetId) &&
        r.request().method() === "PUT",
    );
    await saveDraftBtn.click();
    expect((await saved).ok()).toBeTruthy();

    // Reload edit page and verify persistence
    await page.goto(`/admin/articles/${targetId}/edit`);
    const reloadedTitle = await page
      .locator('input[placeholder*="83.8"]')
      .first()
      .inputValue();
    expect(reloadedTitle).toBe(updatedTitle);
    const versions=await page.request.get('/api/articles/'+targetId+'/revisions');
    expect(versions.ok()).toBe(true);
    expect((await versions.json())[0].title).toBe(origTarget.article.title);
    await page.getByRole('button',{name:'Mobile preview',exact:true}).click();
    await expect(page.getByRole('button',{name:'Close preview'})).toBeVisible();
    await page.getByRole('button',{name:'Close preview'}).click();
    await titleInput.fill('Unsaved local recovery test');
    await expect(page.getByText('Text saved in this tab')).toBeVisible();
    await page.reload();
    await page.getByRole('button',{name:'Restore text'}).click();
    await expect(titleInput).toHaveValue('Unsaved local recovery test');

    // Verify Publish -> Unpublish preserves title, source, and leaves no unintended published record
    const pubRes = await page.evaluate(async (id) => {
      const r = await fetch(`/api/articles/${id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "PUBLISH" }),
      });
      return r.json();
    }, targetId);
    expect(pubRes.article.status).toBe("PUBLISHED");

    const unpubRes = await page.evaluate(async (id) => {
      const r = await fetch(`/api/articles/${id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "UNPUBLISH" }),
      });
      return r.json();
    }, targetId);
    expect(unpubRes.article.status).toBe("DRAFT");
    expect(unpubRes.article.title).toBe(updatedTitle);
    expect(unpubRes.article.sourceUrl).toBe(origTarget.article.sourceUrl);

    // Verify other article was untouched & restore original title cleanly
    const afterOther = await page.evaluate(
      async (id) =>
        (await fetch(`/api/articles/${id}`, { cache: "no-store" })).json(),
      otherId,
    );
    expect(afterOther.article.title).toBe(origOther.article.title);
    expect(afterOther.article.status).toBe(origOther.article.status);

    await page.evaluate(
      async ({ id, title }) =>
        fetch(`/api/articles/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title }),
        }),
      { id: targetId, title: origTarget.article.title },
    );
  });
});

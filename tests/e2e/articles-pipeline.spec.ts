import { test, expect } from '@playwright/test';

test.describe('Phase 5: Article Pipeline, Images, Readiness & Edit Persistence', () => {
  test('Articles dashboard shows neutral placeholders, backend readiness, and persists edits across reload', async ({ page }) => {
    // 1. Authenticate as Super Admin
    await page.goto('/admin/login');
    await page.click('button:has-text("Auto-fill Super Admin")');
    await page.click('button:has-text("Authenticate Session")');
    await page.waitForURL(/\/admin$/);

    // 2. Open Unpublished Articles (DRAFT)
    await page.goto('/admin/articles?status=DRAFT', { waitUntil: 'networkidle' });

    // Irrelevant screenshot articles must NOT appear in DRAFT queue
    await expect(page.locator('text=1 lakh autos for farmers')).toHaveCount(0);
    await expect(page.locator('text=64 AYUSH healthcare centres')).toHaveCount(0);

    // Must NOT show hardcoded Unsplash fallback image
    const fallbackImgCount = await page.locator('img[src*="photo-1545324418-cc1a3fa10c00"], img[src*="photo-1486406146926-c627a92ad1ab"]').count();
    expect(fallbackImgCount).toBe(0);

    // Missing images show neutral Nesture Journal placeholder
    await expect(page.locator('span:text-matches("No Verified Image|Image Rights Review")').first()).toBeVisible();

    // Readiness label must reflect backend state (not blindly Ready for Publication)
    await expect(
      page.locator('div:text-matches("Needs Editorial Review|Ready for Review|Partial Source|Ready for Publication")').first()
    ).toBeVisible();

    // Verify Readiness filter dropdown works (e.g. Irrelevant / Excluded, Published — Fully Verified, Source Unavailable)
    const readinessSelect = page.locator('select[aria-label="Filter by editorial readiness"]');
    await expect(readinessSelect).toBeVisible();
    await readinessSelect.selectOption('PUB_VERIFIED');
    await page.waitForTimeout(600);
    await readinessSelect.selectOption('DRAFT_PENDING_RECOVERY');
    await page.waitForTimeout(600);
    await readinessSelect.selectOption('NUMERIC_MISMATCH');
    await page.waitForTimeout(600);
    await readinessSelect.selectOption('SOURCE_UNAVAILABLE');
    await page.waitForTimeout(600);
    await readinessSelect.selectOption('IRRELEVANT');
    await page.waitForTimeout(800);
    await expect(page.locator('text=Irrelevant — Excluded').first()).toBeVisible();
    await readinessSelect.selectOption('');
    await page.waitForTimeout(800);

    // 3. Edit & Save persists across reload without affecting other articles
    const targetId = 'cmwygosx500vwwiqck6jz7kq7';
    const otherId = 'cmwygorba00v8wiqce0wrioci';

    const origTarget = await page.evaluate(async (id) => (await fetch(`/api/articles/${id}`, { cache: 'no-store' })).json(), targetId);
    const origOther = await page.evaluate(async (id) => (await fetch(`/api/articles/${id}`, { cache: 'no-store' })).json(), otherId);
    expect(origTarget.article).toBeTruthy();
    expect(origOther.article).toBeTruthy();

    await page.goto(`/admin/articles/${targetId}/edit`, { waitUntil: 'networkidle' });
    const titleInput = page.locator('input[placeholder*="headline" i], input[value*="Bharati Builders"]').first();
    await expect(titleInput).toBeVisible();
    const updatedTitle = `${origTarget.article.title} [E2E Verified]`;
    await titleInput.fill(updatedTitle);

    const saveDraftBtn = page.locator('button:has-text("Save Draft")').first();
    await saveDraftBtn.click();
    await page.waitForTimeout(1200);

    // Reload edit page and verify persistence
    await page.goto(`/admin/articles/${targetId}/edit`, { waitUntil: 'networkidle' });
    const reloadedTitle = await page.locator('input[placeholder*="headline" i], input[value*="Bharati Builders"]').first().inputValue();
    expect(reloadedTitle).toBe(updatedTitle);

    // Verify Publish -> Unpublish preserves title, source, and leaves no unintended published record
    const pubRes = await page.evaluate(async (id) => {
      const r = await fetch(`/api/articles/${id}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'PUBLISH' }),
      });
      return r.json();
    }, targetId);
    expect(pubRes.article.status).toBe('PUBLISHED');

    const unpubRes = await page.evaluate(async (id) => {
      const r = await fetch(`/api/articles/${id}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'UNPUBLISH' }),
      });
      return r.json();
    }, targetId);
    expect(unpubRes.article.status).toBe('DRAFT');
    expect(unpubRes.article.title).toBe(updatedTitle);
    expect(unpubRes.article.sourceUrl).toBe(origTarget.article.sourceUrl);

    // Verify other article was untouched & restore original title cleanly
    const afterOther = await page.evaluate(async (id) => (await fetch(`/api/articles/${id}`, { cache: 'no-store' })).json(), otherId);
    expect(afterOther.article.title).toBe(origOther.article.title);
    expect(afterOther.article.status).toBe(origOther.article.status);

    await page.evaluate(
      async ({ id, title }) =>
        fetch(`/api/articles/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title }),
        }),
      { id: targetId, title: origTarget.article.title }
    );
  });
});

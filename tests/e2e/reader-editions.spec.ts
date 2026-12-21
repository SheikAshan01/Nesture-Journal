import {test,expect} from '@playwright/test';
test('reader guides, alternate languages and public news sitemap',async({page})=>{
  for(const lang of ['ta','hi','en']){
    await page.goto('/guides/'+lang);
    await expect(page.locator('main[lang="'+lang+'"] h1')).toBeVisible();
    await expect(page.locator('link[hreflang]')).toHaveCount(4);
  }
  const news=await page.request.get('/news-sitemap.xml');
  expect(news.ok()).toBe(true);
  expect(await news.text()).toContain('<urlset');
  expect((await page.request.get('/api/health/editorial')).status()).toBe(401);
  expect((await page.request.get('/api/articles?status=UNPUBLISHED')).status()).toBe(401);
});

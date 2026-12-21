const { chromium } = require('playwright');
const path = require('path');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Nesture Journal — Complete Project Documentation</title>
<style>
  @page { size: A4; margin: 16mm 14mm 16mm 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif;
    color: #0F172A;
    margin: 0;
    padding: 0;
    font-size: 10.5pt;
    line-height: 1.48;
  }
  .hero {
    background: linear-gradient(135deg, #071B2B 0%, #0F2F42 60%, #006B45 100%);
    color: #FFFFFF;
    padding: 24px 26px;
    border-radius: 14px;
    margin-bottom: 18px;
  }
  .hero-badge {
    display: inline-block;
    background: rgba(16, 185, 129, 0.2);
    border: 1px solid rgba(16, 185, 129, 0.55);
    color: #6EE7B7;
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 3px 10px;
    border-radius: 999px;
    margin-bottom: 8px;
  }
  .hero h1 {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 22pt;
    margin: 0 0 6px 0;
    letter-spacing: -0.02em;
  }
  .hero p { margin: 0; font-size: 10pt; color: #CBD5E1; }

  h2 {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 13.5pt;
    color: #071B2B;
    border-bottom: 2px solid #008F5A;
    padding-bottom: 4px;
    margin: 18px 0 10px 0;
    page-break-after: avoid;
  }
  h3 {
    font-size: 10.5pt;
    color: #0F172A;
    margin: 10px 0 4px 0;
    page-break-after: avoid;
  }
  .grid-4 {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    margin-bottom: 14px;
  }
  .grid-2 {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
    margin-bottom: 12px;
  }
  .card {
    background: #F8FAFC;
    border: 1px solid #E2E8F0;
    border-radius: 10px;
    padding: 10px 12px;
    page-break-inside: avoid;
  }
  .kpi-label {
    font-size: 7.5pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #64748B;
  }
  .kpi-val {
    font-family: Georgia, serif;
    font-size: 15pt;
    font-weight: 800;
    color: #008F5A;
    margin: 2px 0;
  }
  .kpi-sub { font-size: 8pt; color: #475569; }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0 14px 0;
    font-size: 9pt;
    page-break-inside: avoid;
  }
  th {
    background: #071B2B;
    color: #FFFFFF;
    text-align: left;
    padding: 7px 10px;
    font-size: 8.5pt;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  td {
    border-bottom: 1px solid #E2E8F0;
    padding: 6px 10px;
    vertical-align: top;
  }
  tr:nth-child(even) td { background: #F8FAFC; }
  code {
    font-family: Consolas, 'Courier New', monospace;
    font-size: 8.5pt;
    background: #EEF2FF;
    color: #1E293B;
    padding: 1px 5px;
    border-radius: 4px;
  }
  ul { margin: 4px 0 10px 0; padding-left: 18px; }
  li { margin-bottom: 4px; }
  .pill {
    display: inline-block;
    background: #ECFDF5;
    color: #047857;
    border: 1px solid #A7F3D0;
    font-size: 8pt;
    font-weight: 700;
    padding: 1px 7px;
    border-radius: 999px;
  }
  .footer-note {
    margin-top: 16px;
    padding: 10px 12px;
    background: #F1F5F9;
    border-left: 4px solid #008F5A;
    border-radius: 6px;
    font-size: 8.8pt;
    color: #334155;
  }
</style>
</head>
<body>

  <div class="hero">
    <div class="hero-badge">Complete System &amp; Architecture Documentation</div>
    <h1>Nesture Journal</h1>
    <p>Pan-India (36 States/UTs &amp; 802 Districts) &amp; Global Real Estate Intelligence, Automated News Discovery, SEO Engine &amp; Visual Studio CMS</p>
  </div>

  <div class="grid-4">
    <div class="card">
      <div class="kpi-label">Verified Publishers</div>
      <div class="kpi-val">12,024</div>
      <div class="kpi-sub">Cloud DB • 100% unique HTTPS</div>
    </div>
    <div class="card">
      <div class="kpi-label">Global Coverage</div>
      <div class="kpi-val">243 Countries</div>
      <div class="kpi-sub">259 States • 1,039 Districts</div>
    </div>
    <div class="card">
      <div class="kpi-label">India Coverage</div>
      <div class="kpi-val">36 States/UTs</div>
      <div class="kpi-sub">802 Seeded • 766 w/ Local Sites</div>
    </div>
    <div class="card">
      <div class="kpi-label">Synced Stories</div>
      <div class="kpi-val">4,484</div>
      <div class="kpi-sub">Cloud DB • 6,013 RSS Feeds</div>
    </div>
  </div>

  <h2>1. Live Production &amp; Cloud Infrastructure</h2>
  <table>
    <thead>
      <tr><th>Layer</th><th>Platform</th><th>Endpoint / Details</th></tr>
    </thead>
    <tbody>
      <tr><td><strong>Frontend &amp; Next.js APIs</strong></td><td>Vercel (Hobby)</td><td><code>https://nesture-journalvercelapp.vercel.app/</code></td></tr>
      <tr><td><strong>Python FastAPI Backend</strong></td><td>InstaBox (<code>sra</code>, 4 vCPU / 8 GB)</td><td><code>https://8000-agq5ttvzyaj4xplxpo5qza4oza.instabox.tech</code> (<code>/health</code>)</td></tr>
      <tr><td><strong>Cloud PostgreSQL DB</strong></td><td>Prisma Postgres (Pooled)</td><td><code>pooled.db.prisma.io:5432/postgres?sslmode=require</code></td></tr>
      <tr><td><strong>Source Repository</strong></td><td>GitHub</td><td><code>https://github.com/SheikAshan01/Nesture-Journal.git</code> (branch <code>main</code>)</td></tr>
      <tr><td><strong>Render Blueprint</strong></td><td>Render (Ready Alternative)</td><td><code>render.yaml</code> + <code>services/ai_engine/Dockerfile</code> (Free Web Service)</td></tr>
    </tbody>
  </table>

  <h2>2. Technology Stack</h2>
  <div class="grid-2">
    <div class="card">
      <h3>Frontend &amp; Web APIs (Next.js)</h3>
      <ul>
        <li><strong>Framework:</strong> Next.js <code>14.2.18</code> (App Router), React <code>18.3.1</code>, TypeScript</li>
        <li><strong>ORM &amp; DB:</strong> Prisma <code>5.21.1</code> (<code>lib/db.ts</code> preferring <code>DATABASE_URL_POOLED</code>)</li>
        <li><strong>Styling &amp; UI:</strong> Tailwind CSS, Lucide Icons, live theme/font customization</li>
        <li><strong>Media &amp; Auth:</strong> Sharp image compression, HTTP-only session cookies (<code>SESSION_SECRET</code>)</li>
      </ul>
    </div>
    <div class="card">
      <h3>AI, Scraping &amp; Discovery Engine (Python)</h3>
      <ul>
        <li><strong>API Server:</strong> Python <code>3.13</code> + FastAPI + Uvicorn (<code>services/ai_engine/app/main.py</code>)</li>
        <li><strong>Ingestion &amp; Parsing:</strong> <code>httpx</code>, <code>feedparser</code>, <code>trafilatura</code>, <code>beautifulsoup4</code>, <code>psycopg</code></li>
        <li><strong>Continuous Daemon:</strong> <code>scripts/continuous_poller.py</code> (5-min news poll + 15-min source discovery at <code>$0.00</code> AI spend)</li>
        <li><strong>Testing:</strong> Pytest (57 unit/integration tests), Playwright E2E verification</li>
      </ul>
    </div>
  </div>

  <h2>3. Public Website Features</h2>
  <table>
    <thead>
      <tr><th>Route</th><th>Key Capabilities</th></tr>
    </thead>
    <tbody>
      <tr><td><code>/</code> (Homepage)</td><td>Hero Lead Briefing, Breaking Ticker, Realty Stocks Ticker, Category Ribbon, Latest Insights grid, clean full-width NIFTY Realty Index chart, Sector Spotlight, Pan-India &amp; Global Geo Directory.</td></tr>
      <tr><td><code>/articles</code> &amp; <code>/articles/[slug]</code></td><td>Hierarchical Country &rarr; State &rarr; District filters; article reader with Top Leaderboard Ad and symmetric sticky Left/Right Sidebar Ads (transparent borderless frames, silent video playback, responsive mobile/tablet stack).</td></tr>
      <tr><td><code>/market-intelligence</code> &amp; <code>/realty-stocks</code></td><td>Interactive NIFTY Realty Index (<code>1M / 3M / 6M / 1Y</code>) and live NSE/BSE realty equities table (Macrotech, Godrej Prop, Prestige, Oberoi, DLF, Brigade, Phoenix Mills, Sobha).</td></tr>
      <tr><td><code>/category/[slug]</code> &amp; <code>/search</code></td><td>9 core categories (32 subcategories), full-text search, RSS feed (<code>/feed.xml</code>), dynamic <code>/sitemap.xml</code> &amp; <code>/robots.txt</code>.</td></tr>
    </tbody>
  </table>

  <h2>4. Admin Editorial Console (<code>/admin</code>)</h2>
  <table>
    <thead>
      <tr><th>Admin Section</th><th>Capabilities Implemented</th></tr>
    </thead>
    <tbody>
      <tr><td><strong>Dashboard</strong> (<code>/admin</code>)</td><td>Live Published/Draft counts, 7-day publishing velocity, category distribution, Market Benchmarks (Housing Developers, Commercial &amp; Infra, Coverage Network), Pan-India &amp; Global Coverage panel, and SEO score.</td></tr>
      <tr><td><strong>Write / Edit Story</strong> (<code>/admin/articles/new</code>)</td><td>Clean 4-step editorial workflow (Headline &amp; Summary, Story Content &amp; Images, Category/Location/Source, Cover Image/SEO/Publish) + interactive image size presets (<code>25%/50%/75%/100%</code>), width slider, corner drag handle, and alignment controls.</td></tr>
      <tr><td><strong>News Sources</strong> (<code>/admin/sources</code>)</td><td><code>12,024</code> verified real publisher websites (<code>0</code> duplicates, <code>0</code> fake/XML/RSS links), <code>Country &rsaquo; State &rsaquo; District</code> badges on every card, and cascading Country &rarr; State &rarr; District filters.</td></tr>
      <tr><td><strong>SEO Health</strong> (<code>/admin/seo</code>)</td><td>Live audit of titles, meta descriptions, image alt text, and story word depth; shows exact <em>Fix Field</em>, <em>Current Value</em>, editable <em>AI Auto Suggestion</em>, 1-click <strong>Auto Fix</strong> / <strong>Auto Fix All</strong>, and section deep-links (<code>#seo-section</code>, <code>#cover-image-section</code>, <code>#story-content-section</code>).</td></tr>
      <tr><td><strong>Visual Studio</strong> (<code>/admin/customize</code>)</td><td>Live iframe studio with mouse-drag width &amp; height resizing on all sections, typography/font studio, color palettes, custom block drawing, and Article Ad Slot manager (Top/Left/Right).</td></tr>
      <tr><td><strong>Media, Categories &amp; Collector</strong></td><td>Media Library with auto-compression; Category/Navbar manager; Auto Collector &amp; AI coverage monitor across 802 Indian districts and 243 countries.</td></tr>
    </tbody>
  </table>

  <h2>5. Core Database Models (<code>prisma/schema.prisma</code>)</h2>
  <p>PostgreSQL schema manages editorial, geographic, monetization, and security tables including: <code>Article</code>, <code>Category</code>, <code>Subcategory</code>, <code>Tag</code>, <code>Author</code>, <code>ContentSource</code> (with <code>countryName</code>, <code>stateName</code>, <code>districtName</code>), <code>NewsSource</code>, <code>GeoCountry</code>, <code>GeoState</code>, <code>GeoDistrict</code>, <code>DistrictSourceMapping</code>, <code>MarketData</code>, <code>SiteSettings</code>, <code>SEOSettings</code>, <code>NavbarItem</code>, <code>User</code>, <code>Role</code>, <code>Permission</code>, <code>Session</code>, <code>AuditLog</code>, and <code>AnalyticsEvent</code>.</p>

  <h2>6. Deployment &amp; Operations Quick Reference</h2>
  <ul>
    <li><strong>Vercel Environment Variables:</strong> Set <code>DATABASE_URL_POOLED</code> / <code>POSTGRES_URL</code>, <code>APP_URL</code>, <code>SESSION_SECRET</code>, <code>USE_PYTHON_AI_ENGINE=true</code>, <code>PYTHON_AI_ENGINE_URL</code>, <code>AI_ENGINE_API_KEY</code>, and <code>INTERNAL_API_SECRET</code>.</li>
    <li><strong>Database Sync &amp; Push:</strong> <code>npx prisma db push</code> updates schema; <code>scratch/sync_local_to_cloud.py</code> &amp; <code>scratch/discover_12k_pass2.py</code> sync sources &amp; articles cleanly.</li>
    <li><strong>Free Hosting Options:</strong> Currently active on Vercel + Prisma Postgres (Pooled) + InstaBox (<code>sra</code>); <code>render.yaml</code> and <code>docs/FREE_HOSTING_SETUP.md</code> are also ready for Render Free or Hugging Face Spaces Docker anytime.</li>
  </ul>

  <div class="footer-note">
    <strong>Generated for:</strong> Nesture Journal Workspace (<code>d:\\demo2</code>) &bull; <strong>Date:</strong> 2026-12-16 &bull; All metrics reflect verified PostgreSQL &amp; codebase state.
  </div>
</body>
</html>`;

(async () => {
  const outPath = 'd:/demo2/Nesture_Journal_Project_Overview.pdf';
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.pdf({
    path: outPath,
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate: '<div style="font-size:8px;color:#64748B;width:100%;text-align:center;">Nesture Journal — Complete Project Documentation &bull; Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
    margin: { top: '14mm', right: '14mm', bottom: '16mm', left: '14mm' },
  });
  await browser.close();
  console.log('PDF_CREATED:', path.resolve(outPath));
})();

// Read-only quality checks for publisher imports. No outside requests.
const { Client } = require("pg");
require("@next/env").loadEnvConfig(process.cwd(), true);
const db = new Client({ connectionString: process.env.DATABASE_URL });
async function audit() {
  await db.connect();
  try {
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const result = await db.query(
      `
 SELECT count(*)::int AS domains,
 (count(*) - count(DISTINCT domain))::int AS duplicate_domains,
 (count(*) - count(DISTINCT "nameKey"))::int AS duplicate_names,
 (count(*) - count(DISTINCT "sampleUrl"))::int AS duplicate_links,
 count(*) FILTER (WHERE "sampleUrl" NOT LIKE 'https://%' OR url NOT LIKE 'https://%' OR "evidenceCount"<1 OR
 "observedAt">NOW() OR provider NOT IN ('Google News RSS','GDELT','GDELT GKG','GDELT GAL','Publisher page','GDELT DOC','Bing News RSS','Publisher RSS') OR
 (provider='Google News RSS' AND (headline IS NULL OR "sampleUrl" NOT LIKE 'https://news.google.com/rss/articles/%')) OR
 (provider IN ('GDELT','GDELT GKG','GDELT GAL','Publisher page','GDELT DOC','Bing News RSS','Publisher RSS') AND "sampleUrl" NOT LIKE url || '/%'))::int AS malformed,
 count(*) FILTER (WHERE "headlineCount" >= 2)::int AS multiple_headlines,
 count(*) FILTER (WHERE "headlineCount" > "evidenceCount" OR ("headlineCount">0) <> (headline IS NOT NULL) OR jsonb_array_length("otherSamples") > 3)::int AS inconsistent,
 count(*) FILTER (WHERE provider='Publisher RSS' AND "feedUrl" IS NOT NULL)::int AS publisher_feeds,
 count(DISTINCT language)::int AS languages,count(DISTINCT edition)::int AS editions,
 count(*) FILTER (WHERE headline IS NULL)::int AS url_evidence_only,
 count(*) FILTER (WHERE headline IS NOT NULL)::int AS headline_evidence,
 sum("evidenceCount")::int AS evidence_matches
 FROM "PropertyPublisher" WHERE "screeningIssue" IS NULL AND "observedAt" >= NOW() - INTERVAL '365 days' AND domain <> ALL($1::text[])`,
      [require("../lib/publisher-exclusions.json")],
    );
    const r = result.rows[0];
    const { key } = require("./publisher-evidence.cjs");
    const samples = await db.query(
      `
      SELECT domain,headline,"sampleUrl","otherSamples","feedUrl",provider FROM "PropertyPublisher"
      WHERE "screeningIssue" IS NULL AND "observedAt" >= NOW()-INTERVAL '365 days' AND domain <> ALL($1::text[])`,
      [require("../lib/publisher-exclusions.json")],
    );
    const urls = new Set(),
      titles = new Set();
    r.duplicate_sample_titles = 0;
    r.duplicate_sample_links = 0;
    r.invalid_evidence_hosts = 0;
    for (const row of samples.rows) {
      if (row.provider === "Publisher RSS") {
        const feed = new URL(row.feedUrl);
        if (
          feed.protocol !== "https:" ||
          feed.username ||
          feed.password ||
          feed.port ||
          !(feed.hostname === row.domain || feed.hostname.endsWith("." + row.domain))
        )
          r.invalid_evidence_hosts++;
      }
      for (const item of [{ link: row.sampleUrl, headline: row.headline }, ...row.otherSamples]) {
        const url = new URL(item.link);
        if (
          url.protocol !== "https:" ||
          url.username ||
          url.password ||
          url.port ||
          !(
            url.hostname === row.domain ||
            url.hostname.endsWith("." + row.domain) ||
            (url.hostname === "news.google.com" && url.pathname.startsWith("/rss/articles/"))
          )
        )
          r.invalid_evidence_hosts++;
        if (urls.has(item.link)) r.duplicate_sample_links++;
        urls.add(item.link);
        if (item.headline) {
          const title = key(item.headline);
          if (titles.has(title)) r.duplicate_sample_titles++;
          titles.add(title);
        }
      }
    }
    r.available_story_links = urls.size;
    console.log(JSON.stringify(r, null, 2));
    if (
      !r.domains ||
      r.duplicate_domains ||
      r.duplicate_names ||
      r.duplicate_links ||
      r.duplicate_sample_links ||
      r.duplicate_sample_titles ||
      r.invalid_evidence_hosts ||
      r.inconsistent ||
      r.malformed
    )
      process.exitCode = 1;
    else if (process.argv.includes("--csv")) {
      const { rows } = await db.query(
        `
        SELECT domain, name, url, provider, "feedUrl", topic, edition, language, "observedAt", "evidenceCount","headlineCount",
        CASE WHEN headline IS NULL THEN 'Archived URL' ELSE 'Headline' END as evidence,
        "sampleUrl", "otherSamples"->0->>'link' as additional_link_1,
        "otherSamples"->1->>'link' as additional_link_2, "otherSamples"->2->>'link' as additional_link_3
        FROM "PropertyPublisher"
        WHERE "screeningIssue" IS NULL AND "observedAt" >= NOW() - INTERVAL '365 days' AND domain <> ALL($1::text[]) ORDER BY domain
      `,
        [require("../lib/publisher-exclusions.json")],
      );
      const cell = (value) => {
        const s =
          value instanceof Date
            ? value.toISOString().slice(0, 10)
            : String(value ?? "")
                .replace(/[\r\n\t]/g, " ")
                .trim();
        return '"' + (/^[=+@-]/.test(s) ? "'" : "") + s.replace(/"/g, '""') + '"';
      };
      const fs = require("node:fs");
      fs.mkdirSync("backups", { recursive: true });
      for (const [name, subset] of [
        ["property-directory", rows],
        ["property-direct-feeds", rows.filter((row) => row.provider === "Publisher RSS")],
        ["property-headlines", rows.filter((row) => row.headlineCount > 0)],
        ["property-url-leads", rows.filter((row) => row.headlineCount === 0)],
        ["property-multiple-headlines", rows.filter((row) => row.headlineCount >= 2)],
      ]) {
        const lines = [Object.keys(rows[0]), ...subset.map((row) => Object.values(row))];
        fs.writeFileSync(
          "backups/" + name + ".csv",
          String.fromCharCode(65279) +
            lines.map((row) => row.map(cell).join(",")).join(String.fromCharCode(13, 10)),
          "utf8",
        );
      }
    }
    await db.query("COMMIT");
  } finally {
    await db.end();
  }
}
audit().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});

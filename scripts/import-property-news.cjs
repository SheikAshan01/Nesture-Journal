// Index public discovery metadata. Publishing and feed activation are separate operations.
const fs = require("node:fs"),
  path = require("node:path"),
  { Client } = require("pg");
const { normalizeObservation, key } = require("./publisher-evidence.cjs");
require("@next/env").loadEnvConfig(process.cwd(), true);
const folder = path.resolve("backups/property-feed");
const files = fs
  .readdirSync(folder)
  .filter((f) => f.endsWith(".json"))
  .sort(
    (a, b) => Number(b.startsWith("publisher-")) - Number(a.startsWith("publisher-")) || Number(/^gdelt-\d/.test(a)) - Number(/^gdelt-\d/.test(b)) || (a<b?-1:a>b?1:0),
  );
const groups = new Map(),
  links = new Set(),
  fingerprints = new Set(),
  observed = new Set();
const stats = { discarded: 0, repeated: 0, nameConflicts: 0 };
const now = Date.now();
for (const file of files) {
  const provider = file.startsWith("publisher-")
    ? "Publisher RSS"
    : file.startsWith("article-")
      ? "Publisher page"
    : file.startsWith("gdelt-gal-")
      ? "GDELT GAL"
    : file.startsWith("bing-")
      ? "Bing News RSS"
      : file.startsWith("gdelt-doc-")
        ? "GDELT DOC"
        : file.startsWith("gdelt-gkg-")
          ? "GDELT GKG"
          : file.startsWith("gdelt-")
            ? "GDELT"
            : "Google News RSS";
  for (const raw of JSON.parse(fs.readFileSync(path.join(folder, file), "utf8"))) {
    if (typeof raw?.domain === "string") observed.add(raw.domain);
    const r = normalizeObservation(raw, provider, now);
    if (!r) {
      stats.discarded++;
      continue;
    }
    if (links.has(r.link) || fingerprints.has(r.fingerprint)) {
      stats.repeated++;
      continue;
    }
    links.add(r.link);
    fingerprints.add(r.fingerprint);
    if (!groups.has(r.domain)) groups.set(r.domain, []);
    groups.get(r.domain).push(r);
  }
}
if (!groups.size) throw Error("No usable observations");
async function run() {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query('LOCK TABLE "PropertyPublisher" IN SHARE ROW EXCLUSIVE MODE');
    const old = (await db.query('SELECT domain,"nameKey",name,"sampleUrl" FROM "PropertyPublisher"')).rows;
    const domains = new Map(old.map((r) => [r.domain, r]));
    const owners = new Map(old.map((r) => [r.nameKey, r.domain]));
    const samples = new Map(old.map((r) => [r.sampleUrl, r.domain]));
    const accepted = new Set(),
      rows = [];
    for (const group of [...groups.values()].sort((a, b) => b.length - a.length)) {
      group.sort(
        (a, b) =>
          Number(!!b.headline) - Number(!!a.headline) ||
          Number(b.provider === "Publisher RSS") - Number(a.provider === "Publisher RSS") ||
          Number(!!b.edition) - Number(!!a.edition) ||
          b.date.localeCompare(a.date),
      );
      const r = group[0],
        prior = domains.get(r.domain);
      const name = r.name === r.domain && prior ? prior.name : r.name;
      const id = key(name);
      if (owners.has(id) && owners.get(id) !== r.domain) {
        stats.nameConflicts++;
        continue;
      }
      if (samples.has(r.link) && samples.get(r.link) !== r.domain) continue;
      owners.set(id, r.domain);
      accepted.add(r.domain);
      const more = group
        .slice(1, 4)
        .map(({ link, headline, provider, topic, date }) => ({ link, headline, provider, topic, date }));
      rows.push([
        r.domain,
        name,
        id,
        r.url,
        r.link,
        r.headline,
        r.topic,
        r.edition,
        r.language,
        r.date,
        group.length,
        r.provider,
        group.filter((x) => x.headline).length,
        JSON.stringify(more),
        r.provider === "Publisher RSS" ? r.feedUrl : null,
      ]);
    }
    const hidden = old.filter((r) => observed.has(r.domain) && !accepted.has(r.domain)).map((r) => r.domain);
    console.log({
      ...stats,
      domains: rows.length,
      heldForReview: hidden.length,
      headlines: rows.filter((r) => r[5]).length,
    });
    if (process.argv.includes("--dry-run")) {
      await db.query("ROLLBACK");
      return;
    }
    if (hidden.length)
      await db.query('UPDATE "PropertyPublisher" SET "screeningIssue"=$1 WHERE domain=ANY($2::text[])', [
        "Missing qualifying evidence or duplicate attribution",
        hidden,
      ]);
    const columns = [
      "domain",
      "name",
      "nameKey",
      "url",
      "sampleUrl",
      "headline",
      "topic",
      "edition",
      "language",
      "observedAt",
      "evidenceCount",
      "provider",
      "headlineCount",
      "otherSamples",
      "feedUrl",
    ].map((c) => '"' + c + '"');
    const change = columns
      .slice(1)
      .map((c) => c + "=excluded." + c)
      .join(",");
    const differences = columns
      .slice(1)
      .map((c) => '"PropertyPublisher".' + c + " IS DISTINCT FROM excluded." + c)
      .join(" OR ");
    for (let i = 0; i < rows.length; i += 250) {
      const batch = rows.slice(i, i + 250);
      const values = batch
        .map((row, n) => "(" + row.map((_, k) => "$" + (n * columns.length + k + 1)).join(",") + ")")
        .join(",");
      await db.query(
        'INSERT INTO "PropertyPublisher" (' +
          columns.join(",") +
          ") VALUES " +
          values +
          " ON CONFLICT (domain) DO UPDATE SET " +
          change +
          ',"screeningIssue"=NULL,"indexedAt"=NOW() WHERE "PropertyPublisher"."screeningIssue" IS NOT NULL OR ' +
          differences,
        batch.flat(),
      );
    }
    await db.query("COMMIT");
    await db.query('ANALYZE "PropertyPublisher"');
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    await db.end();
  }
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});

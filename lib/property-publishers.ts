import exclusions from "./publisher-exclusions.json";
import { Prisma } from "@prisma/client";
import db from "@/lib/db";
type Row = {
  domain: string;
  name: string;
  url: string;
  sampleUrl: string;
  headline: string | null;
  topic: string;
  edition: string | null;
  language: string | null;
  observedAt: Date;
  evidenceCount: number;
  headlineCount: number;
  otherSamples: { link: string; headline: string | null; topic: string; date: string; provider: string }[];
  provider: string;
  feedUrl: string | null;
};

export async function propertyDirectory(
  page: number,
  limit: number,
  query: string,
  language: string,
  edition = "",
  provider = "",
) {
  const q = query.slice(0, 120).toLowerCase();
  const where = Prisma.sql`"screeningIssue" IS NULL AND "observedAt" >= NOW() - INTERVAL '365 days' AND domain NOT IN (${Prisma.join(exclusions)})`;
  const evidence =
    provider === "multiple"
      ? Prisma.sql`"headlineCount" >= 2`
      : provider === "headlines"
        ? Prisma.sql`headline IS NOT NULL`
        : provider
          ? Prisma.sql`provider=${provider}`
          : Prisma.sql`TRUE`;
  const filter = Prisma.sql`${where} AND ${evidence} AND (${edition}='' OR edition=${edition}) AND (${language}='' OR language=${language}) AND
 (${q}='' OR strpos(lower(concat_ws(' ',domain,name,headline,topic)),${q})>0)`;
  const [stats, counts, langs, editions, districts, providers] = await Promise.all([
    db.$queryRaw<
      { total: number; links: number; headlines: number; multiple: number }[]
    >`SELECT count(*)::int total,count(*) FILTER(WHERE headline IS NOT NULL)::int headlines,count(*) FILTER(WHERE "headlineCount">=2)::int multiple,coalesce(sum("evidenceCount"),0)::int links FROM "PropertyPublisher" WHERE ${where}`,
    db.$queryRaw<{ count: number }[]>`SELECT count(*)::int FROM "PropertyPublisher" WHERE ${filter}`,
    db.$queryRaw<
      { language: string }[]
    >`SELECT DISTINCT language FROM "PropertyPublisher" WHERE ${where} AND language IS NOT NULL ORDER BY language`,
    db.$queryRaw<
      { edition: string }[]
    >`SELECT DISTINCT edition FROM "PropertyPublisher" WHERE ${where} AND edition IS NOT NULL ORDER BY edition`,
    db.geoDistrict.count({
      where: { isActive: true, state: { isActive: true } },
    }),
    db.$queryRaw<
      { provider: string; count: number }[]
    >`SELECT provider,count(*)::int FROM "PropertyPublisher" WHERE ${where} GROUP BY provider`,
  ]);
  const totalPages = Math.max(1, Math.ceil(counts[0].count / limit));
  const current = Math.min(page, totalPages);
  const rows = await db.$queryRaw<
    Row[]
  >`SELECT domain,name,url,"sampleUrl",headline,topic,edition,language,"observedAt","evidenceCount","headlineCount","otherSamples","feedUrl",provider FROM "PropertyPublisher" WHERE ${filter} ORDER BY "observedAt" DESC,domain DESC LIMIT ${limit} OFFSET ${(current - 1) * limit}`;
  return {
    page: current,
    totalPages,
    totalSources: stats[0].total,
    filteredTotal: counts[0].count,
    totalDistricts: districts,
    editions: editions.map((row) => row.edition),
    providers: Object.fromEntries(providers.map((p) => [p.provider, p.count])),
    headlineSources: stats[0].headlines,
    multipleSources: stats[0].multiple,
    storyLinks: stats[0].links,
    geoFacets: {
      countries: langs.map((l) => l.language),
      states: [],
      districts: [],
    },
    sources: rows
      .filter((r) => r.url.startsWith("https://") && r.sampleUrl.startsWith("https://"))
      .map((r) => ({
        ...r,
        id: r.domain,
        feedUrl: r.feedUrl?.startsWith("https://") ? r.feedUrl : null,
        otherSamples: r.otherSamples.filter((item) => item.link.startsWith("https://")),
        articleCount: r.evidenceCount,
        category: r.topic,
        description: r.headline || "Property topic matched in the archived article URL.",
        countryName: r.language
          ? new Intl.DisplayNames(["en"], { type: "language" }).of(r.language)
          : "Language unavailable",
      })),
  };
}

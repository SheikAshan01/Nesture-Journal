import { expect, it } from "vitest";
import { createRequire } from "node:module";

const { normalizeObservation, key } = createRequire(import.meta.url)("../../scripts/publisher-evidence.cjs");
const now = Date.parse("2026-05-22T12:00:00Z");
// All fixtures are local data. No network connections or inserts.
const base = {
  domain: "publisher.org",
  name: "Publisher",
  url: "https://www.publisher.org",
  link: "https://www.publisher.org/news/real-estate-market-report?utm_source=social#item",
  date: "2026-05-21T00:00:00Z",
  topic: "real estate",
  headline: "New report on the real estate market",
};
function check(patch: Partial<typeof base>, provider = "GDELT GKG") {
  return normalizeObservation({ ...base, ...patch }, provider, now);
}
it("groups case and punctuation variants and strips URL trackers", () => {
  expect(check({}).link).toBe("https://www.publisher.org/news/real-estate-market-report");
  expect(check({}).fingerprint).toBe(
    check({ headline: "New report on the REAL-ESTATE market!" }).fingerprint,
  );
  expect(key("House News")).toBe(key("House-News"));
  expect(key("வீடு")).not.toBe(key("விடு"));
});
it("drops unrelated and promotional articles and missing attribution", () => {
  for (const patch of [
    { name: "Example News" },
    { name: "Dummy" },
    { name: "Fake News" },
    { name: "" },
    { headline: "Unrelated news headline" },
    { headline: "Press release about real estate" },
    { headline: "Sponsored content on real estate" },
    { date: "2023-04-01" },
    { date: "2026-05-28" },
  ])
    expect(check(patch)).toBeUndefined();
});
it("requires a direct publisher article or a correctly attributed Google News link", () => {
  for (const link of [
    "https://www.publisher.org.other.org/news/real-estate-market",
    "javascript:alert(1)",
    "https://user@www.publisher.org/news/real-estate-market",
    "http://www.publisher.org/news/real-estate-market",
    "https://www.publisher.org/",
  ])
    expect(check({ link })).toBeUndefined();
  const rss = { ...base, edition: "IN", language: "en", link: "https://news.google.com/rss/articles/abc123" };
  expect(normalizeObservation(rss, "Google News RSS", now)).toBeDefined();
  expect(
    normalizeObservation(
      { ...rss, link: rss.link.replace(".com/", ".com.other.org/") },
      "Google News RSS",
      now,
    ),
  ).toBeUndefined();
});
it("keeps archived leads separate and discards incidental property terms", () => {
  const lead = { ...base, headline: null, topic: "apartment building" };
  expect(
    normalizeObservation(
      { ...lead, link: base.url + "/plans-approved-for-new-apartment-building" },
      "GDELT",
      now,
    ),
  ).toBeDefined();
  expect(
    normalizeObservation(
      { ...lead, link: base.url + "/firefighters-rescue-family-from-apartment-building" },
      "GDELT",
      now,
    ),
  ).toBeUndefined();
  expect(
    normalizeObservation({ ...lead, link: base.url + "/movie-in-an-apartment-building" }, "GDELT", now),
  ).toBeUndefined();
});

it("only accepts publisher feeds on the attributed domain", () => {
  const rss = { ...base, feedUrl: "https://feed.publisher.org/feed/" };
  expect(normalizeObservation(rss, "Publisher RSS", now)).toBeDefined();
  expect(
    normalizeObservation({ ...rss, feedUrl: "https://another.org/feed/" }, "Publisher RSS", now),
  ).toBeUndefined();
  expect(
    normalizeObservation(
      { ...rss, feedUrl: "https://publisher.org.unrelated.net/feed/" },
      "Publisher RSS",
      now,
    ),
  ).toBeUndefined();
  expect(normalizeObservation(base, "Publisher RSS", now)).toBeUndefined();
});

it("requires a real topical publisher page title on the same host", () => {
  const provider = "Publisher page";
  expect(check({}, provider).headline).toBe(base.headline);
  expect(check({ headline: "Access denied | Real estate" }, provider)).toBeUndefined();
  expect(check({ headline: "Regional news roundup" }, provider)).toBeUndefined();
  expect(check({ link: "https://another.org/news/real-estate" }, provider)).toBeUndefined();
  expect(check({ headline: "Sponsored real estate listing" }, provider)).toBeUndefined();
});

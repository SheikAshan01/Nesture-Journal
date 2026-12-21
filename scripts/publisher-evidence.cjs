const excluded = new Set(require("../lib/publisher-exclusions.json"));
// Some publisher feeds use the section heading or "RSS XML" as their channel title.
const feedNames = new Map([
  ['realestateasia.com','Real Estate Asia'],
  ['thehindubusinessline.com','The Hindu BusinessLine'],
  ['magicbricks.com','Magicbricks'],
  ['99acres.com','99acres'],
  ['realtor.com','Realtor.com'],
  ['edgeprop.sg','EdgeProp Singapore'],
  ['propertynoise.co.nz','Property Noise'],
  ['londonlovesproperty.com','London Loves Property'],
  ['canadianmortgagetrends.com','Canadian Mortgage Trends'],
]);
const key = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]/gu, "");
const banned =
  /\b(?:fake|dummy|demo|test|example|sample|sponsored|satire|press release|placeholder|localhost|advertorial)\b/i;
const syndicators =
  /^(?:msn|yahoo|google|facebook|youtube|instagram|linkedin|reddit|twitter|tiktok|bing|newsbreak|medium|substack|prnewswire|businesswire|pinterest|tumblr|wikipedia)\./;
const promotion =
  /\b(?:sponsored (?:post|content)|advertorial|press release|paid (?:post|content)|online casino)\b/i;
// A building can be incidental to the story. Reject common incident and promotion matches.
const incidental =
  /\b(?:gun(?:fire|man)|shoot(?:s|ing|ings|er)|dead|murder(?:ed)?|kill(?:ed|ing)?|deaths?|victims?|stabb(?:ed|ing)|arrest(?:s|ed)?|fatal|crimes?|bomb(?:ed|ing)?|abuse|rescued?|suspect|assault|burglary|missiles?|explosion|evacua(?:ted|tion)|robbery|firefighters?|blaze|apartment fire|building fire|complex fire|arson|dog rescue|animal shelter|puppies|kittens|pets?|adoptable)\b/i;
const generic =
  /^(?:apartment (?:complex|building)s?|condominium[s]?|new homes|office space|property owners|new apartments|commercial buildings)$/i;
const propertyContext =
  /\b(?:plan(?:ned|ning|s)?|approv(?:al|ed|es)|propos(?:al|ed|es)|for sale|sell(?:ing|s)?|sold|buy(?:s|ers|ing)?|invest(?:or|ors|ment)?|affordable|rent(?:al|als|s)?|leasing|leased|redevelop(?:ed|ment)?|rezone|zoning|develop(?:er|ers|ment)?|tenants?|landlords?|construction|housing|tax(?:es)?|rera|costs?|price[s]?|mortgages?|real estate|ownership|launch(?:es|ed)?|build(?:s|ing)?|built|acqui(?:re|res|red|sition)|property market|residential|condos?|homes for|units?|permits?|demolition)\b/i;
function normalizeObservation(r, provider, now = Date.now()) {
  if (
    !r ||
    !["domain", "name", "url", "link", "date", "topic"].every((k) => typeof r[k] === "string" && r[k].trim())
  )
    return;
  const { domain, name, topic, headline } = r;
  const date = Date.parse(r.date);
  if (!Number.isFinite(date) || date > now || now - date > 365 * 86400000 || !key(name) || !key(topic))
    return;
  if (
    excluded.has(domain) ||
    syndicators.test(domain) ||
    banned.test(name + " " + domain) ||
    name.length > 254
  )
    return;
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) return;
  if (
    headline != null &&
    (typeof headline !== "string" ||
      headline.length < 10 ||
      headline.length > 600 ||
      promotion.test(headline) ||
      !key(headline).includes(key(topic)))
  )
    return;
  if (/[\\\u0000-\u001f]/.test(r.url + r.link) || !URL.canParse(r.url) || !URL.canParse(r.link)) return;
  const site = new URL(r.url),
    story = new URL(r.link);
  if ([site, story].some((u) => u.protocol !== "https:" || u.username || u.password || u.port)) return;
  if (site.hostname !== domain && !site.hostname.endsWith("." + domain)) return;
  let path;
  try {
    path = decodeURIComponent(story.pathname)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  } catch {
    return;
  }
  if (incidental.test(headline || path) || promotion.test(path) || banned.test(site.hostname)) return;
  if (!headline && generic.test(topic) && !propertyContext.test(path.replace(topic.toLowerCase(), "")))
    return;
  if (provider === "Bing News RSS" && (!/^[A-Z]{2}$/.test(r.edition) || !/^[a-z]{2}$/.test(r.language)))
    return;
  if (provider === "Publisher page" && (
    !headline || banned.test(headline) ||
    /\b(?:access denied|not found|captcha|advertisement|forbidden|just a moment|site blocked|domain for sale)\b/i.test(headline) ||
    (generic.test(topic) && !propertyContext.test(headline.toLowerCase().replace(topic.toLowerCase(), "")))
  )) return;
  if (provider === "Publisher RSS") {
    if (!r.feedUrl || !URL.canParse(r.feedUrl)) return;
    const feed = new URL(r.feedUrl);
    if (
      feed.protocol !== "https:" ||
      feed.username ||
      feed.password ||
      feed.port ||
      !(feed.hostname === domain || feed.hostname.endsWith("." + domain))
    )
      return;
  }
  if (provider === "Google News RSS") {
    if (
      !headline ||
      !/^https:\/\/news\.google\.com\/rss\/articles\/[\w-]+$/.test(story.origin + story.pathname) ||
      !/^[A-Z]{2}$/.test(r.edition) ||
      !/^[a-z]{2}$/.test(r.language)
    )
      return;
  } else {
    if (
      !["GDELT", "GDELT GKG", "GDELT GAL", "Publisher page", "GDELT DOC", "Bing News RSS", "Publisher RSS"].includes(provider) ||
      story.hostname !== site.hostname ||
      story.pathname.length < 10
    )
      return;
    if (provider === "GDELT") {
      if (headline || !(" " + path + " ").includes(" " + topic.toLowerCase() + " ")) return;
    } else if (!headline) return;
  }
  story.hash = "";
  for (const k of [...story.searchParams.keys()])
    if (/^(utm_|fbclid$|gclid$)/i.test(k)) story.searchParams.delete(k);
  return {
    ...r,
    name:provider==="Publisher RSS"?(feedNames.get(domain)??name):name,
    url: site.origin,
    link: story.href,
    provider,
    fingerprint: headline
      ? "title:" + key(headline)
      : "url:" + story.origin + story.pathname.replace(/\/+$/, ""),
  };
}
module.exports = { normalizeObservation, key };

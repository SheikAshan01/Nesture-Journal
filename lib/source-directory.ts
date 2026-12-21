import type { ContentSource } from '@prisma/client';
import { validateExternalHttpUrl } from '@/lib/security/ssrf';

export function domain(url: string | null) {
  if (!url) return '';
  try {
    return new URL(url).hostname
      .toLowerCase()
      .replace(/^www\./, '')
      .replace(/\.$/, '');
  } catch {
    return '';
  }
}

export function sourceKey(name: string) {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '');
}

export function invalidPublisher(name: string, url: string) {
  const host = domain(url);
  if (!sourceKey(name) || !validateExternalHttpUrl(url).valid || !host.includes('.'))
    return 'Invalid website';
  if (
    /(^|\.)(example\.(org|net|com)|localhost|test|example|local|invalid)$/.test(host) ||
    /\b(dummy|fake|sample|test|demo|placeholder|example)\b/i.test(name + ' ' + host)
  )
    return 'Placeholder';
  if (
    /^(bing\.com|google\.[a-z.]+|news\.google\.[a-z.]+|t\.co|bit\.ly|facebook\.com|x\.com|twitter\.com|instagram\.com|youtube\.com|linkedin\.com)$/.test(
      host,
    )
  )
    return 'Search, redirect or social website';
  if (/(?:\/(?:rss|feed|feeder)(?:\/|$)|\.(?:rss|xml)$)/i.test(new URL(url).pathname)) return 'Feed';
  return null;
}

export function directory(records: ContentSource[], links: { sourceUrl: string | null }[]) {
  const counts = new Map<string, number>();
  for (const link of links) {
    const host = domain(link.sourceUrl);
    if (host) counts.set(host, (counts.get(host) || 0) + 1);
  }
  const excluded: { id: string; reason: string }[] = [];
  const seenHosts = new Set<string>(),
    seenNames = new Set<string>();
  const sources = records
    .map((r) => ({ ...r, articleCount: counts.get(domain(r.url)) || 0 }))
    .sort(
      (a, b) =>
        b.articleCount - a.articleCount ||
        Number(b.isEnabled) - Number(a.isEnabled) ||
        a.name.localeCompare(b.name) ||
        a.id.localeCompare(b.id),
    )
    .filter((r) => {
      const host = domain(r.url),
        key = sourceKey(r.name);
      const reason =
        invalidPublisher(r.name, r.url) ||
        (seenHosts.has(host) ? 'Duplicate domain' : seenNames.has(key) ? 'Duplicate name' : null);
      if (reason) {
        excluded.push({ id: r.id, reason });
        return false;
      }
      seenHosts.add(host);
      seenNames.add(key);
      return true;
    })
    .map((r) => {
      const inferred =
        /^Verified (real estate & (?:infrastructure )?news publisher|publisher discovered)/i.test(
          r.description || '',
        );
      return {
        ...r,
        category: inferred
          ? 'Discovered publisher'
          : r.category?.replace(/\s*•?\s*Verified Publisher/gi, '').trim(),
        ...(inferred
          ? {
              description: null,
              countryName: null,
              stateName: null,
              districtName: null,
            }
          : {}),
      };
    });
  return { sources, excluded };
}

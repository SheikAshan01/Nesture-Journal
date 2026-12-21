# Worldwide property news directory

The Worldwide property news tab in /admin/sources uses PropertyPublisher. The existing local article directory, unlinked leads and the scraper feed list are separate. Adding these counts together would double-count publishers. Adding a domain does not enable a feed or publish a story.

The default list and the 15,000-domain goal use domains with property-related headlines. The All evidence filter includes archive leads. Use Direct publisher feeds for first-party RSS observations, or Two or more distinct headlines to see outlets with repeated matches. Provider counts refer to the primary evidence record. Up to three other examples are visible per domain.

## Evidence

- Direct publisher feeds provide an RSS URL and an HTTPS article URL on the same registered domain. The collector reads channel metadata and article headlines. A publisher can republish others’ material.
- Bing News entries include the destination article links extracted from the news feed. GDELT DOC entries require a matching original-language title and a direct article URL.
- Google News RSS entries have a matching headline, publication timestamp, publisher attribution and a news item link. The language and edition describe the feed. They cannot establish publisher location.
- GDELT GKG entries have a page title and a direct article URL. The date represents observation in the archive.
- GDELT event entries have a matching article URL path. This is the weakest evidence. A URL may concern an incident at a property, a syndicated article or a page that has since moved.
- The default directory covers the past 365 days. Evidence matches use normalized headlines when available and URL paths otherwise. A syndicated story can have different titles or paths. Domain, normalized display name and selected evidence URL have database uniqueness constraints. One publisher may own multiple domains.

Use the evidence link to review a publisher before onboarding it. Check the article, masthead, author, original reporting, redistribution rights and dates. The directory does not certify ownership, accuracy or source availability. Additional aggregator domains can be excluded through lib/publisher-exclusions.json. No publisher credentials or paid services are required.

## Local maintenance

Apply the directory, publisher evidence and publisher feed URL migrations in prisma/migrations to the intended database before the initial import. Keep the local feed files in backups/property-feed for subsequent imports. They contain observations used to produce counts. The scripts use the project's AI engine Python environment with httpx and tldextract.

- Run `python scripts/collect-property-evidence.py` for public RSS metadata. The optional `--local` mode uses regional terms. Stop collection on a provider limit and observe its access rules.
- Run `python scripts/collect-property-direct.py` for a curated list of first-party feeds. Cached feeds are skipped.
- Run `python scripts/collect-property-bing.py` or add `--regional` for regional terms. Use `python scripts/collect-property-doc.py` for the GDELT DOC feed. Respect provider limits and pause on responses indicating throttling.
- Run `python scripts/collect-property-archive.py` for a sample of daily event files. The optional `--remaining` flag downloads missing daily files within the year and may use substantial bandwidth.
- Run `python scripts/collect-property-gkg.py 10` to sample multilingual knowledge graph files. The number controls the sample size.
- Run `node scripts/import-property-news.cjs` with the full local cache to upsert sample evidence in batches and refresh table statistics.
- Run `node scripts/audit-publisher-directory.cjs --csv` for a read-only duplicate and URL structure check. A successful check writes backups/property-directory.csv with one row per listed domain. It also writes property-headlines.csv, property-direct-feeds.csv, property-multiple-headlines.csv and property-url-leads.csv. Run `python scripts/check-publisher-domains.py` from the AI engine environment for an independent offline public suffix and export consistency check. These checks cannot identify common corporate owners, guarantee that links are still reachable or prove that each story was first published at the linked site.

The admin Refresh directory button reads the database. Collect Latest News runs the editorial collector separately. No automatic mass publishing or new scheduled imports are enabled.

## Coverage

Districts configured counts active districts with active discovery queries and enabled district feed mappings. Published coverage counts districts with public relevant articles and independent matching source text. Overseas areas exclude India. These figures describe the local database and do not independently establish current administrative boundaries.

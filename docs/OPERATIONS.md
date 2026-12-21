# Nesture Journal operations

## Database and access

The local installation uses a PostgreSQL cluster in .pg_data. Keep backups and environment files private. Use Node 24 LTS with npm ci. On a fresh database run npx prisma migrate deploy, then supply SEED_ADMIN_PASSWORD through the process environment before running npm run prisma:seed. Use a unique password of at least 14 characters within 72 UTF-8 bytes. Clear that variable after setup. Reseeding writes sample content, so use it only for a new demo. Existing password hashes are preserved.

The existing local database in this workspace has already been baselined. For a separate older installation, back it up first and compare the actual schema against prisma/migrations/20261218000000_baseline/migration.sql. Only if it matches and has no Prisma history, run npx prisma migrate resolve --applied 20261218000000_baseline once, then npx prisma migrate deploy. Review any differences before baselining. The deployment script now stops on migration failures.

Sign in with the existing password at /admin/login. Reauthenticate after the token format change. Change any previously shared credentials in settings before publishing the service. Every active staff account has the same access. Disable unused accounts, including older seeded editors. New editor seeds start disabled.

To enable single-admin MFA, provision a unique cryptographically random Base32 secret of at least 160 bits in an authenticator and in ADMIN_TOTP_SECRET on the server. Store a protected recovery copy before enabling. Use SHA-1, six digits and 30-second periods. One secret is used across this single-admin installation. Rotate it through the host if lost. Leave it empty if unconfigured. Set HTTPS=true behind TLS. Only enable TRUST_PROXY=true if your gateway replaces inbound forwarded headers. IMAGE_HOSTS accepts comma-separated HTTPS hostnames for the Next image optimizer.

## Publishing and collection

npm run dev starts the app and local minute timer. Use one scheduler in production. On Vercel use vercel.json with a strong CRON_SECRET and a plan supporting minute intervals. On a standalone server use npm start and npm run jobs with the same CRON_SECRET and APP_URL pointing to your own server. Do not enable a second Celery discovery schedule at the same time. Every minute the job processes up to 100 due schedules and 20 mail jobs. Collection runs every ten minutes on the clock. Keep the application and Python service running. Each scheduled batch rotates through India and worldwide feeds. Collection only creates drafts. Scheduled dates use the browser's local time and are stored in UTC. Check failed jobs and pending schedules after downtime.

New stories are checked in the backend and stay under Unpublished Articles. Open /admin/articles and choose Bulk publish to confirm eligible stories. The batch covers up to 100 eligible stories in the selected category or all categories. The active search, country, region, district and category restrict the batch. Edits trigger new checks. Individual publish and scheduling remain explicit editorial actions.

## Key-free local processing

The backend draft checks run with PostgreSQL and Node alone. Python defaults to heuristic mode. Public RSS and market data still require network connectivity. For Python integration keep matching private AI_ENGINE_API_KEY and INTERNAL_API_SECRET on both services. These are self-generated service credentials. Keep ALLOW_EXTERNAL_AI=false. The backend compares three-word phrases over a bounded sample. It flags numeric differences and likely script mismatches. It cannot verify truth, prove originality or produce a complete automatic translation. Write and review English, Tamil and Hindi editions individually. Costs use recorded ledger entries. The authenticated job response includes budget alerts and service health.

## Email

Configure APP_URL, SMTP_URL and MAIL_FROM. CONTACT_INBOX is optional for notifications. Keep SMTP credentials server-side. Without SMTP delivery stays queued. Review pending recipients before enabling mail. Open /admin/audience to see enquiries, subscriber status and delivery counts. Confirmation links expire after 24 hours. An explicit click confirms or unsubscribes. Delivery retries up to five times. Failed jobs require investigation. A successful SMTP handoff does not confirm inbox delivery. No bounce webhook is configured.

## Verification

Run npm run lint, npm run typecheck and npm run build. Run npm test, Playwright and pytest only with a dedicated seeded database. Set DATABASE_URL and DATABASE_URL_POOLED consistently. Browser sign-in fixtures require E2E_PASSWORD. Avoid pointing tests at the live database. The visual customization suite writes screenshots and changes settings.


## Location directory and source evidence

The admin location browser reads a SQLite snapshot locally using Node 22.13+ with node:sqlite. Run the following commands from the repository root with Python 3.10+ and DuckDB installed.

```sh
python scripts/build-place-directory.py
node scripts/audit-places.cjs
```

The builder uses the [LGD mirror](https://ramseraph.github.io/opendata/lgd/) for Indian districts, subdistricts, villages and urban local bodies, and [GeoNames](https://download.geonames.org/export/dump/) for other countries and populated places under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It preserves parent codes, omits historical, abandoned and destroyed GeoNames places, and labels missing subdivision names as unspecified. Urban local bodies spanning districts have one entry per district. Counts are administrative records, not counts of distinct settlements. Only a match against a location in an article supplies news evidence.

Deploy the generated backups/geo-world/places.sqlite outside the public folder. Set PLACE_DIRECTORY_PATH to its absolute path on the server if using another location. For a fresh snapshot, keep the old index serving via PLACE_DIRECTORY_PATH and build in a fresh checkout with an empty backups/geo-world cache. Audit before switching snapshots. Keep the source data and generated index out of Git.

On the local Python-backed scheduler, the first ten-minute slot each UTC hour also checks recent public [GDELT Article List](https://blog.gdeltproject.org/announcing-the-gdelt-article-list-rss-feed/) snapshots when the property-feed cache exists. The cache and virtual environment are local dependencies. Pause collection to stop future scheduled batches. Recheck the source directory with the commands below. Treat headline matches, URL leads, direct publisher feeds and human verification separately. Never use the number of observations as the publisher count.

```sh
python scripts/collect-property-gal.py --recent
node scripts/import-property-news.cjs --dry-run
node scripts/import-property-news.cjs
node scripts/audit-publisher-directory.cjs --csv
python scripts/check-publisher-domains.py
```


### Confirming headline evidence

The Sources goal counts distinct domains with a matched property headline observed in the last 365 days. URL-only leads are excluded. To revisit those leads, run the CSV audit first, then run `python scripts/verify-property-headlines.py` and repeat the import and audit. The verifier reads only public page metadata from the original host over HTTPS after checking robots.txt. It skips redirects, restrictions and missing or off-topic titles. The recorded date is the archive observation date. Select **Publisher page headline** to inspect direct page matches. This check does not establish ownership, reporting originality or reuse rights.

## Backup and restore

The Node jobs process attempts one encrypted data snapshot per UTC day. Install the Python dependencies from services/ai_engine/requirements.txt in the service virtual environment. CMS_BACKUP_PYTHON can point to another prepared interpreter. CMS_BACKUP_DISABLED=true turns the local job off.

Snapshots are stored in backups/encrypted by default. Keep CMS_BACKUP_DIR on private storage. The first run creates a key at ~/.nesture/backup.key unless CMS_BACKUP_KEY_FILE is set. Restrict access to the service account and keep a recovery copy of the key separately from the encrypted files. Losing the key prevents recovery. Arrange off-site retention and separate backups for uploads, environment settings and location files. Snapshots exclude sessions, recovery tokens and Prisma migration history.

From the project root, substitute the date of an existing file. The restore drill requires local PostgreSQL database creation privileges. It creates a disposable database, runs migrations, restores the rows, checks counts and drops that database.

~~~powershell
services/ai_engine/.venv/Scripts/python.exe scripts/backup-cms.py --verify backups/encrypted/YYYY-MM-DD.nj
node scripts/restore-drill.cjs backups/encrypted/YYYY-MM-DD.nj
~~~

For recovery, migrate an empty replacement database and set RESTORE_DATABASE_URL to that database with a distinct name. Keep DATABASE_URL pointed at the original during restore. Run the same Python command with --restore in place of --verify. Verify administrator sign-in, article counts and media before switching traffic. Keep the scheduler paused during cutover and inspect pending mail and publication jobs before resuming.

## Release checks

- Configure HTTPS APP_URL, SMTP_URL and MAIL_FROM. Test a password recovery link with a controlled mailbox. Reset links expire after 15 minutes. Confirm previous sessions are revoked. No mail is sent by the automated release tests.
- Check the dashboard for missing article dates, failed jobs, backup time, source health and scheduled posts. Record a full day of successful ten-minute collection windows after deployment. Investigate gaps using the scheduler logs.
- Set CROSS_BROWSER=1 to enable the additional Firefox, WebKit and installed Edge projects in Playwright. The reader-editions test covers language guides, the news sitemap and two private endpoints.
- Verify original reporting and republication permission with the publisher before syndication. Direct-feed evidence can be refreshed with python scripts/index-collected-feeds.py from the local collection cache.

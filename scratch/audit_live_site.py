import psycopg
import urllib.request

conn = psycopg.connect("postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal")
cur = conn.cursor()

cur.execute('''
    SELECT
        count(*) FILTER (WHERE status = 'PUBLISHED' AND "isDeleted" = false),
        count(*) FILTER (WHERE status = 'PUBLISHED' AND "isDeleted" = false AND ("shortDescription" LIKE '%...' OR "shortDescription" LIKE '%…')),
        count(*) FILTER (WHERE status = 'PUBLISHED' AND "isDeleted" = false AND ("seoTitle" IS NULL OR "seoDescription" IS NULL)),
        count(*) FILTER (WHERE status = 'PUBLISHED' AND "isDeleted" = false AND ("featuredImage" LIKE '%unsplash%' OR "featuredImage" IS NULL OR "featuredImage" = ''))
    FROM "Article"
''')
pub_tot, pub_ellip, pub_no_seo, pub_bad_img = cur.fetchone()
print(f"PUBLISHED DB AUDIT: total={pub_tot}, ellipsis_short_desc={pub_ellip}, missing_seo={pub_no_seo}, unsplash_or_empty_img={pub_bad_img}")

cur.execute('SELECT id, slug, title, "featuredImage" FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false ORDER BY "publicationDate" DESC NULLS LAST LIMIT 5')
sample_pub = cur.fetchall()
print("SAMPLE PUBLISHED:")
for r in sample_pub:
    print(" ", r[1], "|", r[2][:70], "|", (r[3] or "")[:60])

cur.close()
conn.close()

paths = [
    "/", "/articles", "/trending", "/market-intelligence", "/realty-stocks",
    "/search?q=Mumbai", "/api/health", "/api/articles?limit=10", "/feed.xml", "/sitemap.xml",
    "/admin/articles?status=UNPUBLISHED", "/admin/ai-intelligence"
]
if sample_pub:
    paths.append(f"/articles/{sample_pub[0][1]}")

print("\nLIVE HTTP ROUTE CHECKS (http://127.0.0.1:3000):")
for p in paths:
    try:
        req = urllib.request.Request(f"http://127.0.0.1:3000{p}", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            body = resp.read().decode("utf-8", errors="ignore")
            has_err = "Application error" in body or "__next_error__" in body
            print(f"  {resp.status} {p} (len={len(body)}, next_err={has_err})")
    except Exception as e:
        print(f"  ERR {p}: {e}")

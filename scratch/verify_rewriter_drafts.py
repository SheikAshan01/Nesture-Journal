import psycopg

conn = psycopg.connect("postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal")
cur = conn.cursor()
cur.execute('''
    SELECT count(*) FILTER (WHERE status = 'DRAFT' AND "isDeleted" = false),
           count(*) FILTER (WHERE status = 'DRAFT' AND "isDeleted" = false AND "seoTitle" IS NOT NULL AND LENGTH("seoDescription") >= 40),
           count(*) FILTER (WHERE status = 'DRAFT' AND "isDeleted" = false AND content LIKE '%<h2>Market &amp; Project Overview</h2>%'),
           count(*) FILTER (WHERE status = 'DRAFT' AND "isDeleted" = false AND "isAiGenerated" = true)
    FROM "Article"
''')
tot, seo_ok, sec_ok, ai_flagged = cur.fetchone()
print(f"DRAFT SEO/REWRITE AUDIT: total={tot}, seo_populated={seo_ok}, rewritten_sections={sec_ok}, isAiGenerated_true={ai_flagged}")

cur.execute('SELECT count(DISTINCT "articleId"), count(*) FROM "ArticleTag"')
tagged_arts, tag_links = cur.fetchone()
print(f"SEO TAG LINKS: articles_tagged={tagged_arts}, total_tag_links={tag_links}")

cur.execute('''
    SELECT a.title, a."seoTitle", a."seoDescription", a."readingTime", a."sourceContentStatus"
    FROM "Article" a
    WHERE a.status = 'DRAFT' AND a."isDeleted" = false
    ORDER BY a."updatedDate" DESC
    LIMIT 3
''')
print("SAMPLE REWRITTEN DRAFTS:")
for row in cur.fetchall():
    print("  TITLE:", row[0][:90])
    print("  SEO_T:", row[1], "| LEN:", len(row[1] or ""))
    print("  SEO_D:", (row[2] or "")[:110], "| LEN:", len(row[2] or ""))
    print("  READ_MIN:", row[3], "| SOURCE:", row[4])

cur.close()
conn.close()

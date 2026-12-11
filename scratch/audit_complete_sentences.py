import psycopg

conn = psycopg.connect("postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal")
cur = conn.cursor()
cur.execute('''
    SELECT
        count(*) FILTER (WHERE status = 'DRAFT' AND "isDeleted" = false),
        count(*) FILTER (WHERE status = 'DRAFT' AND "isDeleted" = false AND ("shortDescription" LIKE '%...' OR "shortDescription" LIKE '%…')),
        count(*) FILTER (WHERE status = 'DRAFT' AND "isDeleted" = false AND RIGHT(TRIM("shortDescription"), 1) IN ('.', '!', '?')),
        count(*) FILTER (WHERE status = 'DRAFT' AND "isDeleted" = false AND RIGHT(TRIM("seoDescription"), 1) IN ('.', '!', '?'))
    FROM "Article"
''')
tot, ellipsis_sd, clean_sd, clean_seod = cur.fetchone()
print(f"COMPLETE-SENTENCE AUDIT: total_drafts={tot}, ellipsis_short_desc={ellipsis_sd}, complete_short_desc={clean_sd}, complete_seo_desc={clean_seod}")
cur.close()
conn.close()

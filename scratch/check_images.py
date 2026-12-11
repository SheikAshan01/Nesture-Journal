import psycopg
conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()

cur.execute('SELECT count(*) FROM "NewsImageAsset" WHERE "isValid" = true AND "sourceUrl" IS NOT NULL')
print('Valid NewsImageAsset count:', cur.fetchone()[0])

cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND ("featuredImage" IS NULL OR "featuredImage" = \'\' OR "featuredImage" LIKE \'%unsplash%\')')
print('Total Articles needing real og:image:', cur.fetchone()[0])

cur.execute('''
    SELECT count(*)
    FROM "Article" a
    JOIN "RawNewsItem" r ON r."canonicalUrl" = a."canonicalUrl" OR r."sourceUrl" = a."sourceUrl"
    JOIN "NewsImageAsset" i ON i."rawItemId" = r.id
    WHERE a."isDeleted" = false
      AND (a."featuredImage" IS NULL OR a."featuredImage" = '' OR a."featuredImage" LIKE '%unsplash%')
      AND i."isValid" = true AND i."sourceUrl" IS NOT NULL
''')
print('Articles immediately matchable from NewsImageAsset:', cur.fetchone()[0])

cur.close()
conn.close()

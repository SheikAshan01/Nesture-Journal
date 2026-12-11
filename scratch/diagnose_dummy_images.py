import psycopg

conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()

cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false')
tot = cur.fetchone()[0]

cur.execute('SELECT status, count(*) FROM "Article" WHERE "isDeleted" = false AND "featuredImage" LIKE \'%unsplash%\' GROUP BY status')
print("Unsplash by status:", cur.fetchall())
cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND ("featuredImage" IS NULL OR "featuredImage" = \'\')')
null_cnt = cur.fetchone()[0]

cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND "featuredImage" LIKE \'%unsplash%\'')
unsplash_cnt = cur.fetchone()[0]

cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND "featuredImage" IS NOT NULL AND "featuredImage" != \'\' AND "featuredImage" NOT LIKE \'%unsplash%\'')
real_cnt = cur.fetchone()[0]

print(f"Total Articles: {tot}")
print(f"  Real Publisher Images: {real_cnt}")
print(f"  Unsplash / Dummy Images: {unsplash_cnt}")
print(f"  NULL / Empty Images: {null_cnt}")

cur.execute('''
    SELECT "sourceName", count(*)
    FROM "Article"
    WHERE "isDeleted" = false AND "featuredImage" LIKE '%unsplash%'
    GROUP BY "sourceName"
    ORDER BY count(*) DESC
    LIMIT 20
''')
print("\nTop sources currently having Unsplash/Dummy images:")
for s, cnt in cur.fetchall():
    print(f"  {s}: {cnt}")

cur.execute('''
    SELECT id, title, "sourceUrl", "sourceName"
    FROM "Article"
    WHERE "isDeleted" = false AND "featuredImage" LIKE '%unsplash%' AND "sourceUrl" IS NOT NULL
    LIMIT 10
''')
print("\nSample dummy-image articles:")
for r in cur.fetchall():
    print(f"  [{r[3]}] {r[1][:45]} -> {r[2][:70]}")

cur.close()
conn.close()

import psycopg

conn = psycopg.connect("postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal")
cur = conn.cursor()
cur.execute('''
    SELECT title, "originalSourceTitle", "shortDescription", "seoTitle", "seoDescription"
    FROM "Article"
    WHERE "isDeleted" = false AND LOWER(title) LIKE '%neoliv%'
    LIMIT 2
''')
print("=== NEOLIV ARTICLE CHECK ===")
for row in cur.fetchall():
    print("  NEW TITLE :", row[0])
    print("  ORIG TITLE:", row[1])
    print("  SHORT DESC:", row[2])
    print("  SEO TITLE :", row[3])
    print("  SEO DESC  :", row[4])

cur.execute('''
    SELECT title, "originalSourceTitle", "shortDescription"
    FROM "Article"
    WHERE "isDeleted" = false AND status = 'DRAFT'
    ORDER BY "updatedDate" DESC
    LIMIT 3
''')
print("\n=== LATEST 3 DRAFTS ===")
for row in cur.fetchall():
    print("  NEW :", row[0])
    print("  ORIG:", row[1])
    print("  DESC:", row[2][:160])

cur.close()
conn.close()

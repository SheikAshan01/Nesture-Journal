import psycopg, re

conn = psycopg.connect("postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal")
cur = conn.cursor()

cur.execute('''
    SELECT id, status, title, "originalSourceTitle", "shortDescription", "seoTitle", content
    FROM "Article"
    WHERE LOWER(title) LIKE '%smaller homes%' OR LOWER(title) LIKE '%rolls out%'
    ORDER BY "updatedDate" DESC
    LIMIT 6
''')
for r in cur.fetchall():
    print("ID:", r[0], "| STATUS:", r[1])
    print("  TITLE :", r[2])
    print("  ORIG  :", r[3])
    print("  SDESC :", (r[4] or "")[:180])
    print("  BODY  :", re.sub(r"<[^>]+>", " ", r[6] or "")[:350])

cur.execute('''
    SELECT count(*) FILTER (WHERE LOWER(title) LIKE '%rolls out%' OR LOWER(content) LIKE '%rolls out%')
    FROM "Article" WHERE "isDeleted" = false
''')
print("\nARTICLES WITH 'rolls out' BUG:", cur.fetchone()[0])

cur.execute('''
    SELECT count(*) FILTER (WHERE LOWER(title) LIKE '%introduces%' OR LOWER(title) LIKE '%rolled out%')
    FROM "Article" WHERE "isDeleted" = false
''')
print("ARTICLES WITH introduces/rolled out:", cur.fetchone()[0])

cur.close()
conn.close()

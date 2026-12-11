import psycopg

conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()

cur.execute('''
    SELECT status, count(*), min("publicationDate"), max("publicationDate")
    FROM "Article"
    WHERE "isDeleted" = false
    GROUP BY status
''')
print("Status summary:", cur.fetchall())

# Check articles published around 2026-11-30 11:14 vs earlier
cur.execute('''
    SELECT count(*) FROM "Article"
    WHERE status = 'PUBLISHED' AND "isDeleted" = false
      AND "publicationDate" < '2026-11-30 11:00:00'
''')
print("Published BEFORE 2026-11-30 11:00:", cur.fetchone()[0])

cur.execute('''
    SELECT count(*) FROM "Article"
    WHERE status = 'PUBLISHED' AND "isDeleted" = false
      AND "publicationDate" >= '2026-11-30 11:00:00'
''')
print("Published AFTER 2026-11-30 11:00:", cur.fetchone()[0])

cur.execute('''
    SELECT count(*) FROM "Article"
    WHERE status = 'PUBLISHED' AND "isDeleted" = false
      AND "updatedDate" >= '2026-11-30 11:00:00'
''')
print("Updated AFTER 2026-11-30 11:00:", cur.fetchone()[0])

cur.close()
conn.close()

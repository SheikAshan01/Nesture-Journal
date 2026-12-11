import psycopg
conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()
cur.execute('SELECT status, count(*) FROM "Article" WHERE "isDeleted" = false GROUP BY status')
print('Status counts:', cur.fetchall())
cur.execute('SELECT id, title, "publicationDate", "sourceName" FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false ORDER BY "publicationDate" DESC NULLS FIRST LIMIT 10')
for r in cur.fetchall():
    print('  Pub:', r[0][:15], '|', r[1][:50], '|', r[2], '|', r[3])
cur.close()
conn.close()

import psycopg

conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()
cur.execute('SELECT id, title, "sourceName", "realEstateCategory" FROM "Article" WHERE status = \'DRAFT\' AND "editorialReadiness" = \'NEEDS_EDITORIAL_REVIEW\' LIMIT 10')
for row in cur.fetchall():
    print(f"{row[0][:12]} | {row[1][:60]} | {row[2]} | {row[3]}")
cur.close()
conn.close()

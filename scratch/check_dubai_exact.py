import psycopg

conn = psycopg.connect("postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal")
cur = conn.cursor()
cur.execute('SELECT id, status, title, "shortDescription", "seoTitle", "seoDescription" FROM "Article" WHERE id = \'cmwyg9atw00whagqz3fe9y3u0\' OR LOWER(title) LIKE \'%smaller homes%\' OR LOWER(title) LIKE \'%compact residences%\'')
for r in cur.fetchall():
    print("ID:", r[0], "| STATUS:", r[1])
    print("  TITLE :", r[2])
    print("  SDESC :", r[3])
    print("  SEO_T :", r[4])
    print("  SEO_D :", r[5])
cur.close()
conn.close()

import psycopg
conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()
cur.execute('SELECT id, slug, name FROM "Category"')
print('Categories:', cur.fetchall())
cur.execute('SELECT id, name FROM "Author" LIMIT 3')
print('Authors:', cur.fetchall())
cur.close()
conn.close()

import psycopg

conn = psycopg.connect("postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal")
cur = conn.cursor()
cur.execute(
    'UPDATE "Article" SET title = %s WHERE slug = %s',
    ("The Future of Real Estate, Clearly Told", "the-future-of-real-estate-clearly-told"),
)
conn.commit()
print("Restored seeded hero article title:", cur.rowcount)
cur.close()
conn.close()

import psycopg, re

conn = psycopg.connect("postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal")
cur = conn.cursor()
cur.execute('''
    SELECT title, "shortDescription", "seoTitle", "seoDescription", content, "originalSourceTitle"
    FROM "Article"
    WHERE "isDeleted" = false AND status = 'DRAFT'
      AND (LOWER(title) LIKE '%neoliv%' OR LOWER(title) LIKE '%maharashtra%')
    LIMIT 2
''')
for idx, (t, sd, st, seod, cont, ot) in enumerate(cur.fetchall(), 1):
    print(f"\n=== ARTICLE {idx} ===")
    print("ORIG TITLE :", ot)
    print("NEW TITLE  :", t)
    print("SHORT DESC :", sd)
    print("SEO TITLE  :", st)
    print("SEO DESC   :", seod)
    print("BODY TEXT  :", re.sub(r"<[^>]+>", "\n  ", cont)[:900])
cur.close()
conn.close()

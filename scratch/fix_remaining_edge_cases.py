import psycopg
from pathlib import Path

db_url = [
    l.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    for l in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines()
    if l.startswith("DATABASE_URL=")
][0]

conn = psycopg.connect(db_url)
cur = conn.cursor()
cur.execute('UPDATE "Article" SET continent = %s WHERE "isDeleted"=false AND continent IS NULL AND "countryCode"=%s', ("Asia", "IN"))
cur.execute('UPDATE "Article" SET "countryCode"=%s, continent=%s, "stateName"=%s, "districtName"=%s WHERE id=%s', ("US", "North America", "Arkansas", "Hamburg", "py_0e2833bab86c4bbbadeeb9"))
cur.execute('UPDATE "Article" SET "countryCode"=%s, continent=%s, "stateName"=%s, "districtName"=%s, title=%s WHERE id=%s', ("US", "North America", "California", "Los Angeles", "Costa Mesa apartment complex fetches $9.4 million", "py_9a2aa1174def46d0bc2a9f"))
cur.execute('UPDATE "Article" SET status=%s, "relevanceStatus"=%s WHERE id=%s AND status=%s', ("ARCHIVED", "IRRELEVANT", "py_45ce530ebe0747f9b02d4e", "DRAFT"))
conn.commit()
cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted"=false AND continent IS NULL')
print("Remaining NULL continent:", cur.fetchone()[0])
cur.close()
conn.close()

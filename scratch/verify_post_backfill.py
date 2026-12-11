import psycopg
from pathlib import Path

db_url = [
    l.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    for l in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines()
    if l.startswith("DATABASE_URL=")
][0]

conn = psycopg.connect(db_url)
cur = conn.cursor()

cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted"=false AND continent IS NULL')
print("NULL continent count:", cur.fetchone()[0])

cur.execute('SELECT id, title, "stateName", "districtName", "countryCode", continent, status FROM "Article" WHERE id = %s', ("py_1c0e6ae3c2f742a195c357",))
print("Pollachi article:", cur.fetchone())

cur.execute('SELECT id, title, "stateName", "districtName", "countryCode", continent FROM "Article" WHERE id = ANY(%s)', (["cmxfijhss008lugtsiwvgx1q5", "cmxfi4fgq004dugtsc8kungto", "cmxfi26p7002augts4lhl3usy", "py_b2b885695a534740981468", "py_0e2833bab86c4bbbadeeb9", "py_9a2aa1174def46d0bc2a9f"],))
print("Spot-checked fixed articles:")
for r in cur.fetchall():
    print(" ", r)

cur.execute('SELECT "districtName", count(*) FROM "Article" WHERE "isDeleted"=false AND status != \'ARCHIVED\' AND "stateName"=\'Tamil Nadu\' GROUP BY "districtName" ORDER BY count(*) DESC')
print("Tamil Nadu active counts:", cur.fetchall())

cur.execute('SELECT count(*), status FROM "Article" WHERE "isDeleted"=false GROUP BY status')
print("Final Article counts by status:", cur.fetchall())

cur.close()
conn.close()

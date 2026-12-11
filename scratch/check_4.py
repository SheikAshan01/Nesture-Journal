import psycopg
from pathlib import Path

db_url = [
    l.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    for l in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines()
    if l.startswith("DATABASE_URL=")
][0]

conn = psycopg.connect(db_url)
cur = conn.cursor()
ids = [
    "cmxfi5lqe006bugts9ongtq1w",
    "cmxfi5pcb006lugtsb9payb1h",
    "cmxfi68k90075ugts8h1enpby",
    "py_c41ac995ef38411d90498a",
]
cur.execute('''
    SELECT id, title, "stateName", "districtName", LEFT("originalSourceContent", 900)
    FROM "Article" WHERE id = ANY(%s)
''', (ids,))
for r in cur.fetchall():
    print("="*60)
    print(r[0], "|", r[2], "->", r[3], "|", r[1])
    print(r[4])
cur.close()
conn.close()

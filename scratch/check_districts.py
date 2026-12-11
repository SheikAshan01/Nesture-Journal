import psycopg

conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()

zero_codes = ['IN-AN', 'IN-AR', 'IN-AS', 'IN-BR', 'IN-CH', 'IN-CG', 'IN-DN', 'IN-JH', 'IN-KL', 'IN-LD', 'IN-MP', 'IN-MN', 'IN-ML', 'IN-MZ', 'IN-OD', 'IN-RJ', 'IN-SK', 'IN-TR', 'IN-UK']
cur.execute('SELECT "stateCode", name, "isEnabled", "feedUrl" FROM "NewsSource" WHERE "stateCode" = ANY(%s) ORDER BY "stateCode"', (zero_codes,))
for row in cur.fetchall():
    print(f"  {row[0]} | {row[1]} | enabled={row[2]} | {row[3]}")

cur.close()
conn.close()

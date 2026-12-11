import asyncio, httpx, psycopg

async def test():
    conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
    cur = conn.cursor()
    cur.execute('SELECT id, "featuredImage", "sourceName" FROM "Article" WHERE status = \'DRAFT\' AND "isDeleted" = false ORDER BY "updatedDate" DESC LIMIT 40')
    rows = cur.fetchall()
    cur.close()
    conn.close()

    async with httpx.AsyncClient(follow_redirects=True, timeout=6.0) as client:
        for aid, img, src in rows[:20]:
            try:
                r = await client.get(img, headers={'User-Agent': 'Mozilla/5.0'})
                r_ref = await client.get(img, headers={'User-Agent': 'Mozilla/5.0', 'Referer': 'http://localhost:3000/'})
                print(f"{r.status_code} (no-ref) | {r_ref.status_code} (localhost-ref) | {src[:18]:18} | {img[:65]}")
            except Exception as e:
                print(f"ERR | {src[:18]:18} | {img[:65]} | {e}")

asyncio.run(test())

import httpx, re

# 1. Bing XML check
r = httpx.get('https://www.bing.com/news/search?q=Rohtak+real+estate+housing&format=rss', headers={'User-Agent': 'Mozilla/5.0'}, timeout=8.0)
print('Bing XML News:Image tags:', re.findall(r'<News:Image[^>]*>[^<]+</News:Image>', r.text)[:3])

# 2. MSN API check using one of our real MSN URLs
import psycopg
conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()
cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceName" = \'msn.com\' AND "featuredImage" LIKE \'%unsplash%\' LIMIT 2')
for (u,) in cur.fetchall():
    print('MSN URL:', u)
    m = re.search(r'/([a-z]{2}-[a-z]{2})/.*ar-([A-Za-z0-9]+)', u)
    if m:
        locale, aid = m.group(1), m.group(2)
        r2 = httpx.get(f'https://assets.msn.com/content/view/v2/Detail/{locale}/{aid}', headers={'User-Agent': 'Mozilla/5.0'}, timeout=8.0)
        print('  MSN API status:', r2.status_code)
        imgs = re.findall(r'https://img-s-msn-com\.akamaized\.net/tenant/amp/entityid/[A-Za-z0-9]+\.(?:jpg|jpeg|png|webp)', r2.text)
        print('  MSN API real imgs:', imgs[:2])

# 3. TOI HTML check
cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceName" LIKE \'%timesofindia%\' AND "featuredImage" LIKE \'%unsplash%\' LIMIT 2')
for (u,) in cur.fetchall():
    print('TOI URL:', u)
    r3 = httpx.get(u, headers={'User-Agent': 'Mozilla/5.0'}, timeout=8.0, follow_redirects=True)
    imgs = [x for x in re.findall(r'https://static\.toiimg\.com/thumb/msid-\d+[^"\'\s<>]+\.(?:jpg|jpeg|webp)', r3.text) if '47529300' not in x]
    print('  TOI thumb imgs:', imgs[:2])

# 4. Realty & More RSS feed check for images
r4 = httpx.get('https://realtynmore.com/feed/', headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}, timeout=8.0)
print('Realty & More feed status:', r4.status_code)

cur.close()
conn.close()

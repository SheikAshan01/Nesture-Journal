import json, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
import httpx, re
from sqlalchemy import text
from app.db.session import SessionLocal

# 1. Check all distinct sourceName / hosts in Article
db = SessionLocal()
try:
    rows = db.execute(text('''
        SELECT "sourceName", status, count(*) as cnt,
               min(title) as sample_title
        FROM "Article"
        GROUP BY "sourceName", status
        ORDER BY cnt DESC
    ''')).fetchall()
    print("=== ARTICLE SOURCE BREAKDOWN ===")
    for r in rows:
        print(f"  {r[0]} | {r[1]} | count={r[2]} | sample={str(r[3])[:65]}")
finally:
    db.close()

# 2. Check lgdirectory.gov.in endpoints / download page
with httpx.Client(timeout=15.0, follow_redirects=True) as client:
    for url in [
        "https://lgdirectory.gov.in/downloadDirectory.do",
        "https://lgdirectory.gov.in/globalviewDistrict.do",
    ]:
        try:
            r = client.get(url)
            print(f"\nLGD {url}: status={r.status_code}, len={len(r.text)}")
            links = re.findall(r'href=["\']([^"\']*(?:district|csv|json|xls|download)[^"\']*)["\']', r.text, re.I)
            print("  links:", links[:15])
        except Exception as e:
            print(f"LGD {url}: ERR={e}")

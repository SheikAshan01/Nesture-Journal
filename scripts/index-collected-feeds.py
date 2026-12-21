"""Index same-domain RSS headline evidence from completed intake. No network calls."""
from pathlib import Path
from urllib.parse import urlsplit
from dotenv import load_dotenv
from datetime import timezone
import os
import json
import runpy
import psycopg

root = Path(__file__).resolve().parents[1]
load_dotenv(root/".env.local")
load_dotenv(root/".env")
rules = runpy.run_path(str(root/"scripts"/"collect-property-direct.py"))
rows = []
with psycopg.connect(os.environ["DATABASE_URL"].split("?")[0]) as db:
    db.execute("SET TRANSACTION READ ONLY")
    for name, feed, link, title, detected, date in db.execute("""
        SELECT n.name,n."feedUrl",i."sourceUrl",i.title,i."detectedLanguage",i."discoveredAt"
        FROM "RawNewsItem" i JOIN "NewsSource" n ON n.id=i."sourceId"
        JOIN "ScrapeRun" r ON r.id=i."scrapeRunId"
        WHERE n."sourceType"='RSS' AND n."isEnabled" AND n."robotsAllowed"
        AND i."isRelevant" AND NOT i."isDuplicate" AND r.status='COMPLETED'
        AND i."discoveredAt" BETWEEN now()-interval '365 days' AND now()
        AND i."sourceUrl" LIKE 'https://%' AND n."feedUrl" LIKE 'https://%'
        ORDER BY i."discoveredAt" DESC,i.id LIMIT 50000"""):
        try:
            page = urlsplit(link)
            host = page.hostname
            domain = rules["registered"](host)
            if not domain or domain != rules["registered"](urlsplit(feed).hostname):
                continue
            if not rules["feed"]["is_clean_publisher_host"](host,link):
                continue
            match = rules["terms"].search(title)
            if not match or not 15<=len(title)<=500 or not 10<=len(page.path)<=1200:
                continue
            rows.append(dict(name=name,domain=domain,url="https://"+host,link=link,
                             headline=title,topic=match[0],language=detected,edition=None,
                             date=date.replace(tzinfo=timezone.utc).isoformat(),feedUrl=feed))
        except (TypeError,ValueError,AttributeError):
            continue
target=rules["out"]/"publisher-zz-collected.json"
if rows:
    tmp=target.with_suffix(".tmp")
    tmp.write_text(json.dumps(rows),encoding="utf8")
    tmp.replace(target)
print("Same-domain RSS observations",len(rows),"domains",len({row["domain"] for row in rows}))


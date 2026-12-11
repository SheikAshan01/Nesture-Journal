import json, os, sys
from pathlib import Path
from urllib.parse import urlparse
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from sqlalchemy import text
from app.db.session import SessionLocal

# Check EVERY non-India or ambiguous Article among 508
db = SessionLocal()
try:
    rows = db.execute(text('''
        SELECT id, title, status, "sourceName", "sourceUrl", "stateName", "districtName", "countryCode", continent, "priorityLevel", "originalSourceTitle"
        FROM "Article"
        ORDER BY id
    ''')).fetchall()

    suspects = []
    for r in rows:
        aid, title, st, sname, surl, state_n, dist_n, cc, cont, prio, orig_t = r
        host = urlparse(surl or "").netloc.lower()
        t_low = f"{title or ''} {orig_t or ''}".lower()
        is_us = "housingwire.com" in host or "curbed.com" in host or "realtor.com" in host or "bisnow.com" in host
        is_uk = "propertywire.com" in host or "propertyweek.com" in host or "ft.com" in host
        is_gl = "reuters.com" in host or "bloomberg.com" in host
        is_ae = "thenationalnews.com" in host or "gulfnews.com" in host
        if is_us or is_uk or is_gl or is_ae:
            suspects.append({
                "id": aid, "status": st, "sourceName": sname, "host": host,
                "title": (title or "")[:80], "stateName": state_n,
                "proposed_cc": "US" if is_us else ("GB" if is_uk else ("AE" if is_ae else ("IN" if "india" in t_low or "mumbai" in t_low or "nri" in t_low else "GL"))),
                "proposed_cont": "North America" if is_us else ("Europe" if is_uk else ("Asia")),
            })
    print(f"Domain-flagged international/global articles: {len(suspects)}")
    for s in suspects:
        print(f"  [{s['status']}] {s['id']} | {s['sourceName']} ({s['host']}) -> {s['proposed_cc']}/{s['proposed_cont']} | {s['title']}")

    # Check if any OTHER articles without Indian state/district look foreign
    other_foreign = []
    indian_hosts = (
        "indiatimes.com", "thehindu.com", "thehindubusinessline.com", "indianexpress.com",
        "hindustantimes.com", "livemint.com", "moneycontrol.com", "rbi.org.in",
        "realtynmore.com", "propnewstime.com", "constructionweekonline.in",
        "greaterkashmir.com", "risingkashmir.com", "garhwalpost.in", "eastmojo.com",
        "nenow.in", "sentinelassam.com", "theshillongtimes.com", "morungexpress.com",
        "andamansheekha.com", "nesturejournal.com"
    )
    for r in rows:
        aid, title, st, sname, surl, state_n, dist_n, cc, cont, prio, orig_t = r
        host = urlparse(surl or "").netloc.lower()
        if any(ih in host for ih in indian_hosts):
            continue
        if any(s["id"] == aid for s in suspects):
            continue
        other_foreign.append((aid, st, sname, host, (title or "")[:70]))
    print(f"\nOther non-standard Indian hosts: {len(other_foreign)}")
    for o in other_foreign[:30]:
        print(" ", o)
finally:
    db.close()

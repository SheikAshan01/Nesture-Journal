import json, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from sqlalchemy import text
from app.db.session import SessionLocal

# 1. Safe transactional metadata-only fix for the 33 US/UK articles (preserving IDs, content, titles, slugs, statuses)
US_HOSTS = ("housingwire.com", "curbed.com")
GB_HOSTS = ("propertywire.com",)

db = SessionLocal()
try:
    rows = db.execute(text('SELECT id, "sourceUrl", "countryCode", continent, status FROM "Article"')).fetchall()
    us_ids = []
    gb_ids = []
    for aid, surl, cc, cont, st in rows:
        low = (surl or "").lower()
        if any(h in low for h in US_HOSTS):
            us_ids.append(aid)
        elif any(h in low for h in GB_HOSTS):
            gb_ids.append(aid)

    if us_ids:
        db.execute(
            text('UPDATE "Article" SET "countryCode" = \'US\', continent = \'North America\', "priorityLevel" = 5 WHERE id = ANY(:ids)'),
            {"ids": us_ids},
        )
    if gb_ids:
        db.execute(
            text('UPDATE "Article" SET "countryCode" = \'GB\', continent = \'Europe\', "priorityLevel" = 5 WHERE id = ANY(:ids)'),
            {"ids": gb_ids},
        )
    db.commit()
    print(f"Safely corrected Article metadata: US={len(us_ids)}, GB={len(gb_ids)}")
    counts = db.execute(text('SELECT "countryCode", continent, count(*) FROM "Article" GROUP BY "countryCode", continent ORDER BY count(*) DESC')).fetchall()
    print("Article country distribution after fix:", counts)
except Exception as e:
    db.rollback()
    raise
finally:
    db.close()

# 2. Rebuild lgd_india_data.json from today's 2026-11-28 official 790-district LGD snapshot
snap = json.loads(Path(__file__).resolve().parent.joinpath("lgd_official_2026_11_28.json").read_text(encoding="utf-8"))
states_out = []
for st in snap["states"]:
    reg_type = "UT" if "union" in str(st.get("state_or_ut", "")).lower() or st.get("state_or_ut") == "U" else "STATE"
    # Match exact existing regionType rules if U/S single char
    if str(st.get("state_or_ut", "")).upper() in {"U", "UT", "UNION TERRITORY"}:
        reg_type = "UT"
    states_out.append({
        "lgdStateCode": str(st["state_code"]).strip(),
        "name": str(st["state_name"]).strip(),
        "regionType": reg_type,
    })

dists_out = []
for dt in snap["districts"]:
    raw_name = str(dt["district_name"]).strip()
    clean_name = raw_name.title() if raw_name.isupper() else raw_name
    dists_out.append({
        "lgdCode": str(dt["district_code"]).strip(),
        "lgdStateCode": str(dt["state_code"]).strip(),
        "name": clean_name,
    })

out_lgd = {
    "source": "LGD India (https://lgdirectory.gov.in/ official 2026-11-28 snapshot, 36 States/UTs & 790 Districts)",
    "snapshotObservedOn": "2026-11-28",
    "states": states_out,
    "districts": dists_out,
}
lgd_target = Path(__file__).resolve().parents[1] / "services" / "ai_engine" / "app" / "geography" / "lgd_india_data.json"
lgd_target.write_text(json.dumps(out_lgd, indent=2, ensure_ascii=False), encoding="utf-8")
print(f"Updated {lgd_target}: {len(states_out)} states, {len(dists_out)} districts (observed 2026-11-28)")

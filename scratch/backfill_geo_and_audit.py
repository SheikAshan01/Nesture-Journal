"""Audit and backfill PostgreSQL GeoDistrict metadata and Article geo mappings.

Usage:
  python backfill_geo_and_audit.py           # dry-run (0 DB writes)
  python backfill_geo_and_audit.py --apply   # sync LGD geography + commit Article updates
"""

import argparse
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, r"d:\demo2\services\ai_engine")
os.chdir(r"d:\demo2\services\ai_engine")

import psycopg
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.db.models import Base, GeoCountry
from app.db.session import SessionLocal
from app.geography.india_lgd import seed_india_geography
from app.geography.overseas_subdivisions import (
    OVERSEAS_GEO_HIERARCHY,
    extract_overseas_subdivision,
    has_conflicting_country_signal,
)
from app.geography.worldwide_registry import seed_worldwide_countries
from app.intelligence.pipeline import (
    classify_real_estate,
    verify_india_location_with_evidence,
    verify_worldwide_location,
)


def get_db_url() -> str:
    env_path = Path(r"d:\demo2\.env")
    for line in env_path.read_text(encoding="utf-8").splitlines():
        if line.startswith("DATABASE_URL="):
            return line.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    raise RuntimeError("DATABASE_URL not found in d:\\demo2\\.env")


def strip_old_district_prefix(text_val: str, old_dist: str | None) -> str:
    if not text_val or not old_dist:
        return text_val or ""
    pat = rf"^{re.escape(old_dist)}(?:\s+(?:Property Market Trends|Residential Real Estate|Commercial Real Estate|Housing Projects|Infrastructure & Property|Regional Real Estate|RERA and Legal Updates|Government Housing Policies|Real Estate Investment|Smart Cities and Urban Development|Development|Real Estate))?:\s*"
    return re.sub(pat, "", text_val, flags=re.IGNORECASE).strip()


def build_fast_eval_db():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    SessionTesting = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    mem_db = SessionTesting()
    seed_india_geography(mem_db)
    seed_worldwide_countries(mem_db)
    return mem_db


def _title_mentions_overseas_country_or_city(cc: str, title: str, cname: str) -> bool:
    t = (title or "").lower()
    if cname and re.search(rf"\b{re.escape(cname.lower())}\b", t):
        return True
    entry = OVERSEAS_GEO_HIERARCHY.get(cc)
    if not entry:
        return False
    for st_name, cities in entry.get("states", {}).items():
        if re.search(rf"\b{re.escape(st_name.lower())}\b", t):
            return True
        for c in cities:
            if len(c) >= 4 and re.search(rf"\b{re.escape(c.lower())}\b", t):
                return True
    return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="Commit changes to PostgreSQL")
    args = parser.parse_args()

    eval_db = build_fast_eval_db()
    country_map = {
        c.iso2.upper(): (c.name.split(",")[0].strip(), c.continent or "Global")
        for c in eval_db.query(GeoCountry).all()
    }

    if args.apply:
        pg_sa = SessionLocal()
        sync_res = seed_india_geography(pg_sa, include_diff=True)
        pg_sa.close()
        print("Synced PostgreSQL LGD geography:", {k: sync_res[k] for k in ("states", "districts", "districtsAdded", "districtsUpdated")})
    else:
        print("[DRY-RUN] Using updated in-memory LGD & worldwide registries.")

    db_url = get_db_url()
    conn = psycopg.connect(db_url)
    cur = conn.cursor()

    cur.execute('''
        SELECT id, title, "originalSourceTitle", "originalSourceContent", content,
               "sourceName", "countryCode", continent, "stateName", "districtName", status
        FROM "Article"
        WHERE "isDeleted" = false
        ORDER BY "updatedDate" DESC
    ''')
    rows = cur.fetchall()
    print(f"Auditing {len(rows)} non-deleted Article rows...")

    geo_updates = []
    continent_updates = []
    spam_archives = []

    drifted_districts = {
        "Ambala", "Farrukhabad", "Rudraprayag", "Udham Singh Nagar",
        "Murshidabad", "West", "Puri", "Mandi", "Anand", "Sagar",
        "Dindigul", "Etawah", "Anantnag", "Salem",
    }

    for row in rows:
        (
            aid, title, orig_title, orig_content, body_html,
            source_name, cur_cc, cur_cont, cur_state, cur_dist, status,
        ) = row
        cur_cc = (cur_cc or "IN").upper()
        clean_orig_title = strip_old_district_prefix(orig_title or title or "", cur_dist)
        clean_title = strip_old_district_prefix(title or "", cur_dist)
        eval_title = clean_orig_title or clean_title
        eval_body = (orig_content or "") or re.sub(r"<[^>]+>", " ", body_html or "")
        if cur_dist and eval_body.startswith(f"{cur_dist},"):
            eval_body = eval_body[len(cur_dist) + 1:].lstrip(" ,")

        # 1. Blatant non-realty spam in DRAFTs (keep highway/political borderline items unless blatantly non-realty)
        is_re, _, _, re_reason = classify_real_estate(eval_title, eval_body[:1500])
        if status == "DRAFT" and not is_re and "IRRELEVANT: Non-real-estate topic detected" in re_reason:
            if "(lok sabha)" not in re_reason:
                spam_archives.append((aid, cur_cc, cur_state, cur_dist, eval_title[:80], re_reason))
                continue

        # 2. Continent backfill
        expected_cont = "Asia" if cur_cc == "IN" else country_map.get(cur_cc, ("Global", "Global"))[1]
        if not cur_cont and expected_cont:
            continent_updates.append((aid, expected_cont))

        # 3. Re-verify geo mapping
        if cur_cc == "IN":
            if has_conflicting_country_signal("IN", eval_title, eval_body[:600]):
                w_name, w_code, w_cont = verify_worldwide_location(eval_title, eval_body[:800], eval_db)
                if w_code == "GL" and re.search(r",\s*(?:AR|KY|OR|TX|CA|FL|NY|IL|WA|MA|GA|NC|NJ)\b|\$\s?\d", f"{eval_title} {eval_body[:350]}"):
                    w_name, w_code, w_cont = "United States", "US", "North America"
                if w_code != "GL":
                    ov_st, ov_city = extract_overseas_subdivision(w_code, eval_title, eval_body[:800], country_name=w_name)
                    new_title = title
                    if cur_dist and title.startswith(f"{cur_dist}: "):
                        new_title = f"{ov_city or w_name}: {title[len(cur_dist) + 2:]}"
                    geo_updates.append((aid, w_code, w_cont, ov_st, ov_city, new_title, f"IN->{w_code} ({cur_state}/{cur_dist} -> {ov_st}/{ov_city}) | {eval_title[:65]}"))
                    continue

            v_state, v_dist, _, geo_score, _, ev_json = verify_india_location_with_evidence(
                eval_title, eval_body[:1200], eval_db
            )
            in_title_match = False
            if ev_json:
                try:
                    in_title_match = bool(json.loads(ev_json).get("inTitle"))
                except Exception:
                    pass

            if (v_state or v_dist) and (v_state != cur_state or v_dist != cur_dist):
                should_update = (
                    cur_dist in drifted_districts
                    or in_title_match
                    or (cur_state is None and v_state is not None)
                )
                if should_update:
                    new_title = title
                    if cur_dist and title.startswith(f"{cur_dist}: "):
                        prefix = v_dist or v_state or "India"
                        new_title = f"{prefix}: {title[len(cur_dist) + 2:]}"
                    geo_updates.append((aid, "IN", "Asia", v_state, v_dist, new_title, f"{cur_state}/{cur_dist} -> {v_state}/{v_dist} | {eval_title[:65]}"))
            elif cur_dist in drifted_districts and v_state is None and v_dist is None:
                new_title = title
                if cur_dist and title.startswith(f"{cur_dist}: "):
                    new_title = title[len(cur_dist) + 2:]
                geo_updates.append((aid, "IN", "Asia", None, None, new_title, f"{cur_state}/{cur_dist} -> None/None | {eval_title[:65]}"))
        else:
            cur_cname = country_map.get(cur_cc, ("", ""))[0]
            headline_owns_cur = _title_mentions_overseas_country_or_city(cur_cc, eval_title, cur_cname)

            if has_conflicting_country_signal(cur_cc, eval_title, eval_body[:600]) and not headline_owns_cur:
                v_state, v_dist, _, geo_score, _, _ = verify_india_location_with_evidence(
                    eval_title, eval_body[:1200], eval_db
                )
                if v_state and geo_score >= 0.88:
                    geo_updates.append((aid, "IN", "Asia", v_state, v_dist, title, f"{cur_cc}->IN ({cur_state}/{cur_dist} -> {v_state}/{v_dist}) | {eval_title[:65]}"))
                    continue
                w_name, w_code, w_cont = verify_worldwide_location(eval_title, eval_body[:800], eval_db)
                if w_code == "GL" and re.search(r",\s*(?:AR|KY|OR|TX|CA|FL|NY|IL|WA|MA|GA|NC|NJ)\b|arkansas|oregon|kentucky|costa mesa", f"{eval_title} {eval_body[:400]}", re.I):
                    w_name, w_code, w_cont = "United States", "US", "North America"
                if w_code != "GL" and w_code != cur_cc:
                    ov_st, ov_city = extract_overseas_subdivision(w_code, eval_title, eval_body[:800], country_name=w_name)
                    geo_updates.append((aid, w_code, w_cont, ov_st, ov_city, title, f"{cur_cc}->{w_code} ({cur_state}/{cur_dist} -> {ov_st}/{ov_city}) | {eval_title[:65]}"))
                    continue

            if not headline_owns_cur:
                v_state, v_dist, _, geo_score, _, ev_json = verify_india_location_with_evidence(
                    eval_title, eval_body[:1200], eval_db
                )
                in_title_match = bool(ev_json and json.loads(ev_json).get("inTitle"))
                if v_state and v_dist and in_title_match and geo_score >= 0.94:
                    geo_updates.append((aid, "IN", "Asia", v_state, v_dist, title, f"{cur_cc}->IN ({cur_state}/{cur_dist} -> {v_state}/{v_dist}) | {eval_title[:65]}"))
                    continue

            # Update overseas subdivision ONLY from headline match or when cur_state is NULL
            title_st, title_city = extract_overseas_subdivision(cur_cc, eval_title, "", country_name=cur_cname)
            full_st, full_city = extract_overseas_subdivision(cur_cc, eval_title, eval_body[:800], source_name=source_name or "", country_name=cur_cname)
            entry = OVERSEAS_GEO_HIERARCHY.get(cur_cc)
            is_default = bool(entry and title_st == entry["defaultState"] and title_city == entry["defaultCity"])
            if cur_state is None and full_st and full_city:
                geo_updates.append((aid, cur_cc, expected_cont, full_st, full_city, title, f"{cur_cc} sub: None -> {full_st}/{full_city} | {eval_title[:65]}"))
            elif title_st and title_city and not is_default and (title_st != cur_state or title_city != cur_dist):
                geo_updates.append((aid, cur_cc, expected_cont, title_st, title_city, title, f"{cur_cc} sub: {cur_state}/{cur_dist} -> {title_st}/{title_city} | {eval_title[:65]}"))

    print(f"\nSummary: {len(geo_updates)} geo updates, {len(continent_updates)} continent backfills, {len(spam_archives)} non-realty DRAFT archives")
    print("\n--- Geo Updates (sample 80) ---")
    for g in geo_updates[:80]:
        print(" ", g[0], g[6])
    print("\n--- Non-Realty Spam Draft Archives (sample 40) ---")
    for s in spam_archives[:40]:
        print(" ", s)

    if args.apply:
        for aid, cont in continent_updates:
            cur.execute('UPDATE "Article" SET continent = %s WHERE id = %s', (cont, aid))
        for aid, cc, cont, st, dist, new_title, _ in geo_updates:
            cur.execute(
                '''UPDATE "Article"
                   SET "countryCode" = %s, continent = %s, "stateName" = %s, "districtName" = %s, title = %s
                   WHERE id = %s''',
                (cc, cont, st, dist, new_title, aid),
            )
        for aid, *_ in spam_archives:
            cur.execute(
                '''UPDATE "Article"
                   SET status = 'ARCHIVED', "relevanceStatus" = 'IRRELEVANT'
                   WHERE id = %s AND status = 'DRAFT' ''',
                (aid,),
            )
        conn.commit()
        print("\n[APPLIED] Committed all PostgreSQL updates cleanly!")
    else:
        print("\n[DRY-RUN] No rows modified.")

    cur.close()
    conn.close()
    eval_db.close()


if __name__ == "__main__":
    main()

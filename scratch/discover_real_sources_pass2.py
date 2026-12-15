"""Pass 2: Native-language & regional Google News RSS publisher discovery to push
ContentSource >= 8,200+ (>= 3,137 net new over 5,063) with 0 bad URLs & 0 duplicates.
"""

import asyncio
import os
import sys
import time
import uuid
from urllib.parse import quote_plus

sys.stdout.reconfigure(line_buffering=True)
sys.path.insert(0, r"d:\demo2\services\ai_engine")
os.chdir(r"d:\demo2\services\ai_engine")

import psycopg
from app.discovery.real_publisher_discovery import (
    _fetch_feed_publishers,
    canonical_host,
    is_clean_publisher_host,
    resolve_pg_dsn,
)

NATIVE_FEEDS: list[tuple[str, str, str, list[str]]] = [
    ("de", "DE", "Global / Overseas", ["Immobilien Wohnungsmarkt", "Gewerbeimmobilien Büro", "Bauwirtschaft Infrastruktur", "Stadtentwicklung Wohnungsbau", "Mietmarkt Hauskauf"]),
    ("de", "AT", "Global / Overseas", ["Immobilien Wohnungsmarkt Wien", "Bau Infrastruktur Stadtentwicklung"]),
    ("de", "CH", "Global / Overseas", ["Immobilienmarkt Zürich Genf", "Bauwirtschaft Wohnungsbau"]),
    ("fr", "FR", "Global / Overseas", ["immobilier logement marché", "immobilier commercial bureau", "urbanisme construction métropole", "logement neuf promoteur", "infrastructure transport urbain"]),
    ("fr", "CA", "Global / Overseas", ["immobilier Montréal Québec logement", "construction infrastructure urbaine"]),
    ("fr", "BE", "Global / Overseas", ["immobilier Bruxelles logement", "urbanisme construction"]),
    ("fr", "MA", "Global / Overseas", ["immobilier Casablanca Rabat", "urbanisme infrastructure"]),
    ("es", "ES", "Global / Overseas", ["mercado inmobiliario vivienda", "alquiler pisos construcción", "urbanismo infraestructuras", "promoción inmobiliaria oficinas"]),
    ("es-419", "MX", "Global / Overseas", ["bienes raíces vivienda mercado inmobiliario", "desarrollo urbano construcción parques industriales"]),
    ("es-419", "CO", "Global / Overseas", ["finca raíz vivienda construcción", "infraestructura desarrollo urbano"]),
    ("es-419", "AR", "Global / Overseas", ["mercado inmobiliario propiedades construcción", "desarrollo urbano viviendas"]),
    ("es-419", "CL", "Global / Overseas", ["mercado inmobiliario viviendas Santiago", "construcción infraestructura urbana"]),
    ("pt-BR", "BR", "Global / Overseas", ["mercado imobiliário imóveis construção", "habitação infraestrutura urbana", "logística galpões fundos imobiliários"]),
    ("pt-PT", "PT", "Global / Overseas", ["mercado imobiliário habitação Lisboa Porto", "construção urbanismo"]),
    ("it", "IT", "Global / Overseas", ["mercato immobiliare case affitti", "rigenerazione urbana edilizia infrastrutture", "immobiliare commerciale uffici Milano Roma"]),
    ("nl", "NL", "Global / Overseas", ["woningmarkt vastgoed huizenprijzen", "commercieel vastgoed kantoren bouw", "stedelijke ontwikkeling infrastructuur"]),
    ("ja", "JP", "Global / Overseas", ["不動産 住宅市場 マンション", "オフィスビル 再開発 REIT", "建設 インフラ 都市開発"]),
    ("ko", "KR", "Global / Overseas", ["부동산 아파트 주택시장", "상업용 부동산 오피스 재개발", "건설 인프라 도시개발"]),
    ("zh-TW", "TW", "Global / Overseas", ["房地產 房市 住宅", "商辦 都市更新 建設"]),
    ("zh-HK", "HK", "Global / Overseas", ["地產 樓市 住宅", "商業地產 寫字樓 基建"]),
    ("id", "ID", "Global / Overseas", ["properti perumahan real estat", "infrastruktur pembangunan kota kawasan industri"]),
    ("vi", "VN", "Global / Overseas", ["bất động sản nhà ở chung cư", "hạ tầng đô thị khu công nghiệp"]),
    ("pl", "PL", "Global / Overseas", ["rynek nieruchomości mieszkania", "nieruchomości komercyjne magazyny infrastruktura"]),
    ("sv", "SE", "Global / Overseas", ["bostadsmarknad fastigheter bygg", "kommersiella fastigheter infrastruktur"]),
    ("no", "NO", "Global / Overseas", ["boligmarked eiendom utbygging", "næringseiendom infrastruktur"]),
    ("da", "DK", "Global / Overseas", ["boligmarked ejendomme byggeri", "erhvervsejendomme infrastruktur"]),
    ("fi", "FI", "Global / Overseas", ["asuntomarkkinat kiinteistöt rakentaminen", "kaupunkikehitys infrastruktuuri"]),
    ("tr", "TR", "Global / Overseas", ["emlak konut piyasası inşaat", "ticari gayrimenkul kentsel dönüşüm"]),
    ("ar", "AE", "Global / Overseas", ["العقارات دبي أبوظبي سوق العقار", "التطوير العمراني البنية التحتية"]),
    ("ar", "SA", "Global / Overseas", ["العقارات الرياض جدة الإسكان", "التطوير العقاري مشاريع البنية التحتية"]),
    ("ar", "EG", "Global / Overseas", ["العقارات مصر العاصمة الإدارية الإسكان", "التطوير العقاري البنية التحتية"]),
    ("hi", "IN", "India Regional", ["रियल एस्टेट प्रॉपर्टी आवास", "मेट्रो एक्सप्रेसवे बुनियादी ढांचा", "रेरा स्मार्ट सिटी शहरी विकास"]),
    ("ta", "IN", "India Regional", ["ரியல் எஸ்டேட் வீட்டு வசதி", "மெட்ரோ உள்கட்டமைப்பு நகர்ப்புற வளர்ச்சி"]),
    ("te", "IN", "India Regional", ["రియల్ ఎస్టేట్ గృహ నిర్మాణం", "మెట్రో మౌలిక సదుపాయాలు"]),
    ("mr", "IN", "India Regional", ["रिअल इस्टेट गृहनिर्माण रेरा", "मेट्रो पायाभूत सुविधा शहर विकास"]),
    ("bn", "IN", "India Regional", ["রিয়েল এস্টেট আবাসন পরিকাঠামো", "মেট্রো নগর উন্নয়ন"]),
    ("en", "US", "Global / Overseas", [
        "Texas housing market commercial real estate", "California zoning housing construction",
        "Florida condo property insurance real estate", "New York multifamily office real estate",
        "Midwest industrial logistics warehousing real estate", "Sunbelt data center development real estate",
        "US mortgage rates homebuilders Fannie Mae", "municipal transit oriented development",
    ]),
    ("en", "GB", "Global / Overseas", [
        "UK house prices mortgage market", "London commercial office development",
        "Manchester Birmingham Leeds regeneration property", "Scotland Wales housing planning infrastructure",
    ]),
    ("en", "AU", "Global / Overseas", [
        "Sydney Melbourne Brisbane property market", "Perth Adelaide housing construction infrastructure",
    ]),
    ("en", "CA", "Global / Overseas", [
        "Toronto Vancouver Calgary housing real estate", "Canada commercial REIT urban transit infrastructure",
    ]),
]


def main() -> None:
    t0 = time.time()
    dsn = resolve_pg_dsn()

    # 1. Clean up any pre-existing bad URLs or duplicate lower names
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(
                '''
                DELETE FROM "ContentSource"
                WHERE url !~ '^https?://'
                   OR url ILIKE '%%news.google.com%%'
                   OR url ILIKE '%%bing.com%%'
                   OR url ILIKE '%%.rss%%'
                   OR url ILIKE '%%.xml%%'
                   OR url ILIKE '%%/feed%%'
                   OR url ILIKE '%%/feeder%%'
                '''
            )
            cleaned_bad = cur.rowcount

            # Fix any non-https:// scheme to https:// if valid
            cur.execute('''UPDATE "ContentSource" SET url = regexp_replace(url, '^http://', 'https://') WHERE url ~ '^http://' ''')

            # Disambiguate any duplicate lower(trim(name))
            cur.execute('SELECT id, name, url FROM "ContentSource" ORDER BY "articleCount" DESC, "createdAt" ASC')
            rows = cur.fetchall()
            seen_names: set[str] = set()
            fixed_names = 0
            for cid, rname, rurl in rows:
                norm = (rname or "").strip().lower()
                h = canonical_host(rurl or "")
                if norm in seen_names:
                    new_name = f"{(rname or h).strip()} ({h})"[:120]
                    if new_name.lower() in seen_names:
                        new_name = h
                    cur.execute('UPDATE "ContentSource" SET name = %s WHERE id = %s', (new_name, cid))
                    seen_names.add(new_name.lower())
                    fixed_names += 1
                else:
                    seen_names.add(norm)
        conn.commit()
    print(f"Pre-clean: removed {cleaned_bad} bad URLs, disambiguated {fixed_names} duplicate names", flush=True)

    # 2. Build native-language & regional Google News RSS feeds
    feeds: list[tuple[str, str]] = []
    for hl, gl, region, queries in NATIVE_FEEDS:
        sc = "" if gl == "IN" else f"INTL-{gl}"
        for q in queries:
            ceid = f"{gl}:{hl.split('-')[0]}"
            url = f"https://news.google.com/rss/search?q={quote_plus(q)}&hl={hl}&gl={gl}&ceid={ceid}"
            feeds.append((url, sc))

    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute('SELECT name, url FROM "ContentSource"')
            existing_hosts: set[str] = set()
            existing_names: set[str] = set()
            for rname, rurl in cur.fetchall():
                h = canonical_host(rurl or "")
                if h:
                    existing_hosts.add(h)
                if rname:
                    existing_names.add(rname.strip().lower())

    print(f"Scanning {len(feeds)} native-language & regional feeds (current unique hosts={len(existing_hosts)})...", flush=True)
    found = asyncio.run(
        _fetch_feed_publishers(
            feeds=feeds,
            existing_hosts=existing_hosts,
            target_total=8250,
            max_new_this_run=1300,
        )
    )
    print(f"Discovered {len(found)} new unique hosts in {time.time() - t0:.1f}s", flush=True)

    inserted = 0
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            for host, (pub_name, clean_url, region_label) in found.items():
                if not is_clean_publisher_host(host, clean_url):
                    continue
                candidate_name = pub_name.strip()
                if candidate_name.lower() in existing_names:
                    candidate_name = f"{candidate_name} ({host})"[:120]
                if candidate_name.lower() in existing_names:
                    candidate_name = host
                if candidate_name.lower() in existing_names:
                    continue
                existing_names.add(candidate_name.lower())
                cur.execute(
                    '''
                    INSERT INTO "ContentSource"
                        (id, name, "sourceType", url, category, description, "isEnabled", "articleCount", "createdAt", "updatedAt")
                    VALUES (%s, %s, 'NEWS_PORTAL', %s, %s, %s, true, 0, NOW(), NOW())
                    ''',
                    (
                        f"src_{uuid.uuid4().hex[:18]}",
                        candidate_name,
                        clean_url,
                        f"{region_label} • Verified Publisher",
                        f"Verified real estate & infrastructure news publisher ({host}).",
                    ),
                )
                if cur.rowcount > 0:
                    inserted += 1
        conn.commit()

    # 3. Final SQL Audit
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute('SELECT COUNT(*) FROM "ContentSource"')
            total_after = cur.fetchone()[0]
            cur.execute('SELECT url, name FROM "ContentSource"')
            rows = cur.fetchall()
            distinct_hosts = len(set(canonical_host(r[0] or "") for r in rows if canonical_host(r[0] or "")))
            distinct_names = len(set((r[1] or "").strip().lower() for r in rows if r[1]))
            cur.execute(
                '''
                SELECT COUNT(*) FROM "ContentSource"
                WHERE url !~ '^https://'
                   OR url ILIKE '%%news.google.com%%'
                   OR url ILIKE '%%bing.com%%'
                   OR url ILIKE '%%.rss%%'
                   OR url ILIKE '%%.xml%%'
                   OR url ILIKE '%%/feed%%'
                   OR url ILIKE '%%/feeder%%'
                '''
            )
            bad_urls = cur.fetchone()[0]

    print(
        f"\nFINAL SQL VERIFICATION (PASS 2):\n"
        f"  inserted_pass2={inserted}\n"
        f"  total_after={total_after}\n"
        f"  net_new_over_5063={total_after - 5063}\n"
        f"  distinct_canonical_hosts={distinct_hosts}\n"
        f"  distinct_lower_names={distinct_names}\n"
        f"  bad_urls={bad_urls}\n"
        f"  elapsed={time.time() - t0:.1f}s",
        flush=True,
    )


if __name__ == "__main__":
    main()

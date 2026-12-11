import sys, os
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import NewsSource, WorldwideNewsSource, GeoCountry
from app.discovery.worldwide_sources import seed_worldwide_sources

db = SessionLocal()

# 1. Update India sources in NewsSource
ht_bhopal = db.query(NewsSource).filter(NewsSource.name == "HT Bhopal").first()
if ht_bhopal:
    ht_bhopal.baseUrl = "https://www.amarujala.com"
    ht_bhopal.feedUrl = "https://www.amarujala.com/rss/madhya-pradesh.xml"
    ht_bhopal.language = "hi"
    print("Updated NewsSource 'HT Bhopal' -> Amar Ujala MP RSS")

sentinel = db.query(NewsSource).filter(NewsSource.name == "Sentinel Assam & NE").first()
if sentinel:
    sentinel.baseUrl = "https://hubnetwork.in"
    sentinel.feedUrl = "https://hubnetwork.in/feed/"
    print("Updated NewsSource 'Sentinel Assam & NE' -> Hub News NE RSS")

db.commit()

# 2. Seed and sync worldwide sources
res = seed_worldwide_sources(db)
print(f"Seed worldwide sources result: {res}")

# 3. Update healthStatus for fixed worldwide sources
fixed_names = [
    "Domain Australia",
    "Straits Times Property",
    "Gulf News Property",
    "Arabian Business",
    "Khaleej Times Business",
    "Business Day SA Property",
    "Daily Maverick",
    "Property Week UK",
    "The Property Tribune AU",
    "STOREYS Real Estate Canada",
    "Property Investor Today UK",
    "ME Construction News",
    "The Local Germany",
    "The Local France",
    "The Local Italy",
    "Japan Times Business",
    "Hong Kong Free Press",
    "The Thaiger",
    "VnExpress Business",
    "Inquirer Business Philippines",
    "Brazil Journal",
    "Doha News",
    "Flanders Today",
    "Nepali Times",
    "RTE Business News"
]

updated_health = 0
for name in fixed_names:
    src = db.query(WorldwideNewsSource).filter(WorldwideNewsSource.name == name).first()
    if src:
        src.healthStatus = "HEALTHY"
        updated_health += 1

db.commit()
print(f"Updated healthStatus to HEALTHY for {updated_health} sources.")

# Verify coverage status for countries
countries_with_sources = db.query(GeoCountry).join(WorldwideNewsSource, WorldwideNewsSource.countryId == GeoCountry.id).all()
print(f"Total GeoCountries linked to sources: {len(set(c.id for c in countries_with_sources))}")

db.close()

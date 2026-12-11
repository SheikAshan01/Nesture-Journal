import sys, os
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from app.discovery.worldwide_sources import WORLDWIDE_SOURCES

existing_countries = {s.get("countryIso2") for s in WORLDWIDE_SOURCES if s.get("countryIso2")}
print("Existing countries in WORLDWIDE_SOURCES:", sorted(list(existing_countries)))
candidate_countries = {'CA', 'DE', 'FR', 'IT', 'ES', 'SE', 'CH', 'NL', 'BE', 'IE', 'JP', 'HK', 'MY', 'TH', 'VN', 'PH', 'MX', 'BR', 'NZ', 'NP', 'QA'}
missing = candidate_countries - existing_countries
print("Countries in probe without any source in WORLDWIDE_SOURCES:", missing)

import httpx

fastapi_urls = [
    "http://127.0.0.1:8000/api/v1/health",
    "http://127.0.0.1:8000/api/v1/coverage/india",
    "http://127.0.0.1:8000/api/v1/coverage/worldwide",
    "http://127.0.0.1:8000/api/v1/monitoring/summary",
]

nextjs_urls = [
    "http://localhost:3000/api/health",
    "http://localhost:3000/api/articles?limit=5&status=PUBLISHED",
    "http://localhost:3000/api/articles?limit=5&status=UNPUBLISHED",
    "http://localhost:3000/api/sources",
    "http://localhost:3000/api/categories",
]

print("--- FastAPI AI Engine Endpoints ---")
for u in fastapi_urls:
    try:
        r = httpx.get(u, timeout=5.0)
        print(f"[{r.status_code}] {u}")
        if "worldwide" in u:
            data = r.json()
            print(f"    Worldwide coverage: totalCountries={data.get('totalCountries')}, countriesWithSources={data.get('countriesWithSources')}")
        elif "india" in u:
            data = r.json()
            print(f"    India coverage: totalDistricts={data.get('totalDistricts')}, coveredDistricts={data.get('coveredDistricts')}")
        elif "monitoring" in u:
            data = r.json()
            print(f"    Monitoring: status={data.get('status')}")
    except Exception as e:
        print(f"[FAIL] {u}: {e}")

print("\n--- Next.js Endpoints ---")
for u in nextjs_urls:
    try:
        r = httpx.get(u, timeout=5.0)
        print(f"[{r.status_code}] {u}")
        if "articles" in u and "status=PUBLISHED" in u:
            data = r.json()
            print(f"    Published total: {data.get('pagination', {}).get('total')}")
        elif "articles" in u and "status=UNPUBLISHED" in u:
            data = r.json()
            print(f"    Unpublished total: {data.get('pagination', {}).get('total')}")
    except Exception as e:
        print(f"[FAIL] {u}: {e}")

import urllib.request, json, psycopg

req = urllib.request.Request(
    'http://127.0.0.1:8000/api/v1/monitoring/summary',
    headers={'X-Api-Key': 'nj_ai_MxgaRQBM50UJ_fyOTR9YHGU6EquEhzSUKhmhgujsUu8'}
)
with urllib.request.urlopen(req) as r:
    m = json.loads(r.read().decode())
    cov = m['coverage']
    met = m['metrics']
    cc = m['costControl']
    print(f"FastAPI Coverage: States={cov['totalStates']}, UTs={cov['totalUts']}, Districts={cov['totalDistricts']}, NewsFound={cov['districtsNewsFound']}, NoNews={cov['districtsNoNews']}, Failed={cov['districtsFailed']}")
    print(f"FastAPI Metrics: Drafts={met['draftsGenerated']}, Published={met['publishedArticles']}, Review={met['pendingReviews']}, ActiveSources={met['activeSources']}")
    print(f"FastAPI CostControl: provider={cc['provider']}, model={cc['model']}, state={cc['aiState']}, dailyCost=${cc['dailyCostUsd']:.6f}")

for port in [3000, 3001]:
    try:
        with urllib.request.urlopen(f'http://localhost:{port}/api/articles?status=UNPUBLISHED&limit=2') as r:
            d1 = json.loads(r.read().decode())
        with urllib.request.urlopen(f'http://localhost:{port}/api/articles?status=PUBLISHED&limit=2') as r:
            d2 = json.loads(r.read().decode())
        with urllib.request.urlopen(f'http://localhost:{port}/admin/ai-intelligence') as r:
            html = r.read().decode('utf-8', errors='ignore')
            has_backslash_dollar = r'\$' in html
        u_tot = d1.get('pagination', {}).get('total')
        p_tot = d2.get('pagination', {}).get('total')
        print(f"Port {port}: UNPUBLISHED={u_tot}, PUBLISHED={p_tot}, escaped_dollar_bug={has_backslash_dollar}")
    except Exception as e:
        print(f"Port {port} error:", e)

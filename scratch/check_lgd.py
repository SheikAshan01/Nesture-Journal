import json, sys
sys.path.insert(0, r'd:\demo2\services\ai_engine')
from app.geography.india_lgd import HISTORICAL_AND_RENAMED_BY_LGD, INDIA_STATES_AND_UTS

d = json.load(open(r'd:\demo2\services\ai_engine\app\geography\lgd_india_data.json', encoding='utf-8'))
by_code = {str(x['lgdCode']): x for x in d['districts']}
st_by_code = {str(s['lgdStateCode']): s['name'] for s in d['states']}

print('--- HISTORICAL_AND_RENAMED_BY_LGD check ---')
for code, meta in HISTORICAL_AND_RENAMED_BY_LGD.items():
    dist = by_code.get(code)
    dname = dist['name'] if dist else None
    sname = st_by_code.get(str(dist['lgdStateCode'])) if dist else None
    print(f"LGD {code}: json={dname} ({sname}) | aliases={meta.get('aliases')} cities={meta.get('majorCities')}")

print('\n--- Search key districts in lgd_india_data.json ---')
for x in d['districts']:
    n = x['name'].lower()
    if any(k in n for k in ['gautam', 'farrukhabad', 'gurugram', 'gurgaon', 'tirupati', 'vijayawada', 'ntr', 'krishnagiri', 'dindigul', 'coimbatore', 'kancheepuram', 'chengalpattu', 'tiruvallur', 'allahabad', 'prayagraj', 'faizabad', 'ayodhya', 'new delhi', 'chandigarh']):
        print(x['lgdCode'], x['name'], '<-', st_by_code.get(str(x['lgdStateCode'])))

print('\n--- Check INDIA_STATES_AND_UTS districts vs lgd_india_data.json ---')
by_norm = {}
for x in d['districts']:
    norm = ''.join(ch for ch in x['name'].lower() if ch.isalnum())
    by_norm.setdefault(norm, []).append((x['lgdCode'], x['name'], st_by_code.get(str(x['lgdStateCode']))))
for st in INDIA_STATES_AND_UTS:
    for dist in st['districts']:
        norm = ''.join(ch for ch in dist['name'].lower() if ch.isalnum())
        matches = by_norm.get(norm, [])
        code_match = by_code.get(str(dist['lgdCode']))
        print(f"{st['name']} -> {dist['name']} (code={dist['lgdCode']}): code_in_json={code_match['name'] if code_match else None}, norm_matches={matches}")

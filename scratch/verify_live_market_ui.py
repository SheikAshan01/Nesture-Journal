import urllib.request, json

print("=== LIVE MARKET API RANGE VERIFICATION ===")
for rng in ("1mo", "3mo", "6mo", "1y"):
    d = json.loads(urllib.request.urlopen(f"http://127.0.0.1:3000/api/market?range={rng}", timeout=10).read())
    idx = d["index"]
    print(f"  range={rng} source={d['source']} idx={idx['currentValue']} pts={len(idx['dataPoints'])} periodPct={idx['periodChangePercent']}% stocks={len(d['stocks'])} kpis={[(k['label'], k['value']) for k in d['kpis']]}")

print("\n=== LIVE HTML CONTENT VERIFICATION ===")
for path in ("/", "/market-intelligence", "/realty-stocks"):
    html_txt = urllib.request.urlopen(f"http://127.0.0.1:3000{path}", timeout=10).read().decode("utf-8", errors="ignore")
    has_dummy_idx = "5,892.40" in html_txt
    has_dummy_qoq = "+8.4% QoQ" in html_txt or "+6.9% QoQ" in html_txt
    has_demo_banner = "DEMO DATA — NOT LIVE MARKET INFORMATION" in html_txt
    has_live_idx = "NIFTY Realty" in html_txt or "CNXREALTY" in html_txt or "DLF" in html_txt
    print(f"  {path}: dummy_idx={has_dummy_idx}, dummy_qoq={has_dummy_qoq}, demo_banner={has_demo_banner}, live_signals={has_live_idx}")

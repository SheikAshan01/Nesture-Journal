import json, httpx

r = httpx.get("https://ramseraph.github.io/opendata/lgd/data/metadata.json", timeout=15)
meta = r.json()
for k, v in meta.get("datasets", {}).items():
    if any(w in k for w in ("state", "dist", "change", "admin")):
        d = v.get("daily", {})
        print(f"{k}: rows={d.get('rows')}, observed={d.get('observed_on')}, url={d.get('file', {}).get('url')}")

import httpx, csv, io

urls = [
    ("planemad", "https://raw.githubusercontent.com/planemad/india-local-government-directory/main/administrative/2-district.csv"),
    ("ramseraph_districts", "https://ramseraph.github.io/opendata/lgd/districts.csv"),
    ("ramseraph_archive", "https://storage.googleapis.com/lgd_data_archive/districts.csv"),
    ("datameet_districts", "https://raw.githubusercontent.com/datameet/maps/master/Districts/Census_2011/2011_Dist.csv"),
]

with httpx.Client(timeout=15.0, follow_redirects=True) as client:
    for name, u in urls:
        try:
            r = client.get(u)
            print(f"{name}: status={r.status_code}, len={len(r.text)}")
            if r.status_code == 200:
                lines = r.text.splitlines()
                print("  header:", lines[0][:120] if lines else "")
                print("  rows:", len(lines) - 1)
        except Exception as e:
            print(f"{name}: ERR={e}")

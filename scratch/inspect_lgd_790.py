import json, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
import httpx, io
import pyarrow.parquet as pq
from app.db.session import SessionLocal
from app.db.models import GeoState, GeoDistrict

r_st = httpx.get("https://ramseraph.github.io/opendata/lgd/data/states.3a760944dab3b3ff.parquet", timeout=20)
r_dt = httpx.get("https://ramseraph.github.io/opendata/lgd/data/districts.8edd1bf95e5bfeec.parquet", timeout=20)

st_tbl = pq.read_table(io.BytesIO(r_st.content)).to_pylist()
dt_tbl = pq.read_table(io.BytesIO(r_dt.content)).to_pylist()

print("Official States/UTs count:", len(st_tbl), "cols:", list(st_tbl[0].keys()))
print("Official Districts count:", len(dt_tbl), "cols:", list(dt_tbl[0].keys()))
print("Sample district row:", dt_tbl[0])

# Save normalized official 790 snapshot to scratch for comparison
snapshot = {"observed_on": "2026-11-28", "states": st_tbl, "districts": dt_tbl}
Path(__file__).resolve().parent.joinpath("lgd_official_2026_11_28.json").write_text(
    json.dumps(snapshot, indent=2, default=str), encoding="utf-8"
)

db = SessionLocal()
try:
    cur_dists = {d.lgdCode: d for d in db.query(GeoDistrict).all()}
    off_by_code = {str(d.get("district_code") or d.get("code") or ""): d for d in dt_tbl}

    new_codes = [c for c in off_by_code if c and c not in cur_dists]
    inactive_or_removed = [c for c in cur_dists if cur_dists[c].isActive and c not in off_by_code]
    renamed = []
    for c, off in off_by_code.items():
        if c in cur_dists:
            off_name = str(off.get("district_name_english") or off.get("name") or "").strip()
            if off_name and cur_dists[c].name.strip().lower() != off_name.lower():
                renamed.append((c, cur_dists[c].name, off_name))

    print(f"\nDIFF vs DB ({len(cur_dists)} total, {sum(1 for d in cur_dists.values() if d.isActive)} active):")
    print(f"  New official districts: {len(new_codes)}")
    for c in new_codes:
        print("   +", c, off_by_code[c])
    print(f"  Removed/Inactive in official LGD: {len(inactive_or_removed)}")
    for c in inactive_or_removed:
        print("   -", c, cur_dists[c].name)
    print(f"  Renamed/Spelling diffs: {len(renamed)}")
    for c, old_n, new_n in renamed[:30]:
        print(f"   ~ {c}: '{old_n}' -> '{new_n}'")
finally:
    db.close()

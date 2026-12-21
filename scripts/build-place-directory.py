"""Build an offline index. Requires duckdb and Python 3.10+. Run from repo root."""
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import sqlite3
from urllib.request import urlopen
from zipfile import ZipFile
import duckdb

root = Path("backups/geo-world")
root.mkdir(parents=True, exist_ok=True)


def download(name, url, digest=None):
    target = root / name
    if not target.exists() or (digest and hashlib.sha256(target.read_bytes()).hexdigest() != digest):
        tmp = target.with_suffix(".part")
        with urlopen(url, timeout=180) as response, tmp.open("wb") as out:
            shutil.copyfileobj(response, out)
        if digest and hashlib.sha256(tmp.read_bytes()).hexdigest() != digest:
            raise ValueError(name)
        tmp.replace(target)
    return target


for f in ["admin1CodesASCII.txt", "admin2Codes.txt", "countryInfo.txt", "allCountries.zip"]:
    download(f, "https://download.geonames.org/export/dump/" + f)
lgd = download("lgd.json", "https://ramseraph.github.io/opendata/lgd/data/metadata.json")
datasets = json.loads(lgd.read_bytes())["datasets"]
for k in ["states", "districts", "subdistricts", "villages", "statewise_ulbs_coverage"]:
    info = datasets[k]["daily"]["file"]
    duckdb.read_parquet(str(download(k+".parquet", info["url"], info["sha256"]))).create_view(k)


def lookup(file, col=1):
    with (root / (file+".txt")).open(encoding="utf8") as stream:
        return {x[0]: x[col] for line in stream if not line.startswith("#")
                and len(x := line.rstrip().split("\t")) > col and x[0] != "IN" and not x[0].startswith("IN.")}


countries = lookup("countryInfo", 4)
countries["IN"] = "India"
states = lookup("admin1CodesASCII")
areas = lookup("admin2Codes")
tmp = root/"building.sqlite"
tmp.unlink(missing_ok=True)
db = sqlite3.connect(tmp)
db.executescript("""
PRAGMA journal_mode=OFF;
PRAGMA synchronous=OFF;
PRAGMA cache_size=-120000;
CREATE TABLE countries(code TEXT PRIMARY KEY,name TEXT);
CREATE TABLE states(code TEXT PRIMARY KEY,name TEXT,country TEXT);
CREATE TABLE areas(code TEXT PRIMARY KEY,name TEXT,state TEXT);
CREATE TABLE places(id TEXT,area TEXT,name TEXT,kind TEXT,sub TEXT,alias TEXT);
""")
for code, name in duckdb.sql("select state_code,state_name from states").fetchall():
    states["IN."+code] = name
for state, code, name in duckdb.sql("select state_code,district_code,district_name from districts").fetchall():
    areas["IN."+state+"."+code] = name
rows = duckdb.execute("""
select 'V'||village_code, 'IN.'||state_code||'.'||district_code, village_name,
       'Village',subdistrict_name,village_name_local from villages
union all select 'S'||subdistrict_code,'IN.'||state_code||'.'||district_code,
       subdistrict_name,'Subdistrict','','' from subdistricts
union all select distinct 'U'||local_body_code||'.'||d.district_code,
       'IN.'||d.state_code||'.'||d.district_code,local_body_name,'Urban local body','',''
       from statewise_ulbs_coverage u join districts d using(district_code)
""")
insert = "insert into places values(?,?,?,?,?,?)"
while batch := rows.fetchmany(25000):
    db.executemany(insert, batch)
print("India", db.execute("select kind,count(*) from places group by kind").fetchall(), flush=True)
with ZipFile(root/"allCountries.zip") as z, z.open("allCountries.txt") as raw:
    batch = []
    for line in io.TextIOWrapper(raw, encoding="utf8"):
        fields = line.split("\t")
        if fields[6] != "P" or fields[7] in {"PPLH","PPLQ","PPLW"}:
            continue
        country = fields[8]
        if country == "IN" or country not in countries:
            continue
        state = country+"."+(fields[10] or "_")
        area = state+"."+(fields[11] or "_")
        states.setdefault(state, "")
        areas.setdefault(area, "")
        batch.append(("G"+fields[0], area, fields[1], fields[7], "", fields[2]))
        if len(batch) >= 25000:
            db.executemany(insert, batch)
            batch.clear()
    db.executemany(insert, batch)
for area in areas:
    states.setdefault(area.rsplit(".",1)[0],"")
db.executemany("insert into countries values(?,?)",countries.items())
for table, values in [("states",states),("areas",areas)]:
    db.executemany(f"insert into {table} values(?,?,?)",
                   [(code,name,code.rsplit(".",1)[0]) for code,name in values.items()])
print("Indexing", flush=True)
db.executescript("""
CREATE INDEX by_country ON states(country,name);
CREATE INDEX by_state ON areas(state,name);
CREATE INDEX by_area ON places(area,name COLLATE NOCASE,id);
CREATE UNIQUE INDEX by_id ON places(id);
""")
if db.execute("select count(*) from places left join areas on area=code where code is null").fetchone()[0]:
    raise ValueError("Unmapped place")
for table in ["countries","states","areas","places"]:
    print(table,db.execute(f"select count(*) from {table}").fetchone())
db.close()
tmp.replace(root/"places.sqlite")


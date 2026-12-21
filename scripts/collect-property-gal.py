"""Sample GDELT Article List archives, retaining only topical HTTPS headline evidence."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Event
import datetime as dt
import gzip
import json
import runpy
import sys
import time
import httpx

doc = runpy.run_path(str(Path(__file__).with_name("collect-property-doc.py")))
out = doc["out"]
stop = Event()
today = dt.datetime.now(dt.timezone.utc).date()

def collect(i):
    if stop.is_set():
        return
    if isinstance(i, dt.datetime):
        stamp = i.strftime("%Y%m%d%H0100")
    else:
        day = today - dt.timedelta(days=1+(i*37)%364)
        hour = (i*7+i//364*5+9)%24
        stamp = f"{day:%Y%m%d}{hour:02d}0100"
    file = out/("gdelt-gal-"+stamp+".json")
    if file.exists():
        return
    try:
        response = client.get("https://data.gdeltproject.org/gdeltv3/gal/"+stamp+".gal.json.gz")
        if response.status_code in (403,429):
            stop.set()
            print("Paused",response.status_code,flush=True)
            return
        response.raise_for_status()
        rows = {}
        for line in gzip.decompress(response.content).splitlines():
            try:
                obj = json.loads(line)
                obj["seendate"] = dt.datetime.fromisoformat(obj["date"].replace("Z","+00:00")).strftime("%Y%m%dT%H%M%SZ")
                row = doc["article"](obj,None)
                if row:
                    rows[row["link"]] = row
            except (ValueError,KeyError,TypeError,AttributeError):
                continue
        temp = file.with_suffix(".tmp")
        temp.write_text(json.dumps(list(rows.values())),encoding="utf8")
        temp.replace(file)
        print(stamp,len(rows),flush=True)
    except Exception as exc:
        print(stamp,type(exc).__name__,flush=True)
    time.sleep(1)

if __name__ == "__main__":
    with httpx.Client(timeout=25,headers={"User-Agent":"NestureJournal/1.0 (public archive reader)"}) as client, ThreadPoolExecutor(max_workers=4) as pool:
        if "--recent" in sys.argv:
            now = dt.datetime.now(dt.timezone.utc)
            # Archive delivery may lag. Cached observations are never downloaded twice.
            for hours in range(1, 4):
                collect(now - dt.timedelta(hours=hours))
        else:
            list(pool.map(collect,range(min(int(sys.argv[1]) if len(sys.argv)>1 else 30,364*24))))
    if stop.is_set():
        sys.exit(75)

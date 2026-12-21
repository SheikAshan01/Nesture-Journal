"""Check the exported publisher directory against the offline public suffix list."""
import csv
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit
import tldextract

base = Path(__file__).resolve().parents[1] / "backups"
suffix = tldextract.TLDExtract(suffix_list_urls=(), include_psl_private_domains=True)

def registered(url):
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.port or parsed.username or parsed.password:
        return None
    return suffix(parsed.hostname or "").top_domain_under_public_suffix

def read(name):
    with (base / (name + ".csv")).open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))

def check():
    rows = read("property-directory")
    domains = Counter()
    mismatches = []
    for row in rows:
        domain = row["domain"]
        domains[registered(row["url"])] += 1
        for key in ("url","feedUrl","sampleUrl","additional_link_1","additional_link_2","additional_link_3"):
            url = row[key]
            if not url:
                continue
            if key not in ("url","feedUrl") and url.startswith("https://news.google.com/rss/articles/"):
                continue
            if registered(url) != domain:
                mismatches.append((domain,key))
    duplicates = sum(n-1 for n in domains.values())
    print("Domains",len(domains),"duplicate registered domains",duplicates,"domain mismatches",len(mismatches))
    if not rows or duplicates or mismatches:
        raise ValueError(mismatches[:10])
    for name,condition in [
        ("property-headlines",lambda r:int(r["headlineCount"])>0),
        ("property-multiple-headlines",lambda r:int(r["headlineCount"])>=2),
        ("property-url-leads",lambda r:int(r["headlineCount"])==0),
        ("property-direct-feeds",lambda r:bool(r["feedUrl"])),
    ]:
        selected=read(name)
        if selected != [r for r in rows if condition(r)]:
            raise ValueError(name+" does not match the full export")
        print(name,len(selected))

if __name__ == "__main__":
    check()

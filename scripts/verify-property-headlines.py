"""Verify archived article leads using public publisher page metadata only."""
import csv
import html
import ipaddress
import json
import re
import socket
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

import httpx
import tldextract
from bs4 import BeautifulSoup, SoupStrainer

root = Path(__file__).resolve().parents[1] / "backups"
suffix = tldextract.TLDExtract(suffix_list_urls=(), include_psl_private_domains=True)
agent = "NestureJournal"
bad = re.compile(r"not found|access denied|captcha|press release|advertorial|sponsored|paid content|just a moment|sign in to|page unavailable", re.I)


def fetch(url, domain, robots=False):
    parsed = urlsplit(url)
    host = parsed.hostname
    if (parsed.scheme != "https" or not host or parsed.username or parsed.password or parsed.port
            or suffix(host).top_domain_under_public_suffix != domain):
        raise ValueError("host")
    ip = socket.getaddrinfo(host, 443, socket.AF_INET, socket.SOCK_STREAM)[0][4][0]
    if not ipaddress.ip_address(ip).is_global:
        raise ValueError("address")
    with client.stream("GET", httpx.URL(url).copy_with(host=ip), headers={"Host": host},
                       extensions={"sni_hostname": host}) as response:
        if robots and response.status_code in (404, 410):
            return ""
        response.raise_for_status()
        if not robots and "html" not in response.headers.get("content-type","").lower():
            raise ValueError("not html")
        data = bytearray()
        for chunk in response.iter_bytes(16384):
            data.extend(chunk)
            if not robots and b"</head>" in data[-16400:].lower():
                break
            if len(data) > 524288:
                break
        return data.decode(response.encoding or "utf-8", "replace")


def verify(row):
    domain, link = row["domain"], row["sampleUrl"]
    target = root/"property-feed"/("article-"+domain+".json")
    if target.exists():
        return "cached"
    try:
        robots = RobotFileParser()
        robots.parse(fetch(row["url"]+"/robots.txt",domain,True).splitlines())
        if not robots.can_fetch(agent, link):
            return "restricted"
        page = BeautifulSoup(fetch(link,domain), "html.parser", parse_only=SoupStrainer(["meta","title"]))
        for node in [page.find("meta",property="og:title"),page.find("meta",attrs={"name":"twitter:title"}), page.title]:
            if not node:
                continue
            title = " ".join(html.unescape(node.get("content") or node.get_text()).split())
            if not 15 <= len(title) <= 500 or bad.search(title) or "\ufffd" in title:
                continue
            match = re.search(r"(?<!\w)"+re.escape(row["topic"]).replace(r"\ ",r"[\s-]+")+r"(?!\w)", title,re.I)
            if not match:
                continue
            data = dict(domain=domain, name=domain, url=row["url"], link=link, headline=title,
                        date=row["observedAt"]+"T00:00:00Z",topic=match[0],language=None,edition=None)
            tmp = target.with_suffix(".tmp")
            tmp.write_text(json.dumps([data]),encoding="utf8")
            tmp.replace(target)
            return "matched"
        return "no-match"
    except httpx.HTTPStatusError as err:
        return str(err.response.status_code)
    except (httpx.HTTPError, ValueError, OSError, LookupError) as err:
        return type(err).__name__


if __name__ == "__main__":
    from collections import Counter
    with (root/"property-url-leads.csv").open(encoding="utf-8-sig") as stream:
        leads = list(csv.DictReader(stream))
    counts = Counter()
    with httpx.Client(headers={"User-Agent":agent+"/1.0 (public news metadata)"},trust_env=False,
                      limits=httpx.Limits(max_keepalive_connections=0),timeout=7) as client, ThreadPoolExecutor(18) as pool:
        for n,status in enumerate(pool.map(verify,leads),1):
            counts[status]+=1
            if n%100==0 or n==10:
                print(n,counts,flush=True)
    print(counts,flush=True)

"""Collect public GDELT article metadata. Retain only matching headlines and direct HTTPS story links."""
from pathlib import Path
import datetime as dt
import hashlib, html, json, re, runpy, time
from urllib.parse import urlsplit
import httpx

archive = runpy.run_path(str(Path(__file__).with_name('collect-property-gkg.py')))
feed = archive['feed']
terms = archive['terms']
out = archive['out']
languages = dict(p.split(':') for p in
    'german:de spanish:es russian:ru italian:it french:fr portuguese:pt english:en polish:pl chinese:zh japanese:ja ukrainian:uk turkish:tr arabic:ar dutch:nl romanian:ro korean:ko vietnamese:vi indonesian:id thai:th hindi:hi greek:el swedish:sv hebrew:he czech:cs norwegian:no bengali:bn finnish:fi danish:da tamil:ta'.split())
topics = [
    '("real estate" OR "housing market" OR "housing prices" OR mortgage)',
    '("apartment prices" OR "housing construction" OR "housing project" OR "affordable housing" OR "property prices")',
    '("housing shortage" OR "housing crisis" OR "public housing" OR "rental housing" OR "housing costs" OR "housing development")'
]
def article(item, lang):
    title = html.unescape(item['title']).strip()
    match = terms.search(title)
    if not match or not 15 <= len(title) <= 500 or '\0' in title: return
    link = item['url']
    if not link.startswith('https://') or len(link)>1200: return
    url = urlsplit(link)
    if len(url.path)<10 or url.username or url.password or url.port: return
    host = (url.hostname or '').removeprefix('www.')
    reg = feed['suffix'](host).top_domain_under_public_suffix
    if not reg or not feed['is_clean_publisher_host'](reg) or not feed['is_clean_publisher_host'](host,link): return
    date = dt.datetime.strptime(item['seendate'],'%Y%m%dT%H%M%SZ').replace(tzinfo=dt.timezone.utc)
    return dict(domain=reg,name=reg,url='https://'+url.hostname,headline=title,link=link,edition=None,
                language=lang,date=date.isoformat(),topic=match[0])

def collect():
    with httpx.Client(timeout=40,headers={'User-Agent':'NestureJournal/1.0 (news feed reader)'}) as client:
        for topic in topics:
            for language,code in languages.items():
                query=topic+' sourcelang:'+language
                file=out/('gdelt-doc-'+hashlib.sha256(query.encode()).hexdigest()[:20]+'.json')
                if file.exists(): continue
                start=time.monotonic()
                try:
                    response=client.get('https://api.gdeltproject.org/api/v2/doc/doc',
                        params=dict(query=query,format='json',mode='artlist',maxrecords=250,timespan='85d',sort='datedesc'))
                    if response.status_code in (403,429):
                        print('Feed paused',response.status_code,flush=True)
                        return
                    response.raise_for_status()
                    articles=response.json()['articles']
                    rows=[]
                    for item in articles:
                        try: row=article(item,code)
                        except (TypeError,KeyError,ValueError): continue
                        if row: rows.append(row)
                    tmp=file.with_suffix('.tmp')
                    tmp.write_text(json.dumps(rows,ensure_ascii=False), encoding='utf8')
                    tmp.replace(file)
                    print(language,len(articles),len(rows),flush=True)
                except Exception as exc: print(language,type(exc).__name__,flush=True)
                time.sleep(max(1,7-(time.monotonic()-start)))
if __name__=='__main__': collect()


"""Read property headlines from public Bing News RSS. Never follow redirect URLs."""
import sys, html, json, hashlib, datetime as dt, time, runpy, re
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from email.utils import parsedate_to_datetime
import xml.etree.ElementTree as ET
import httpx

archive = runpy.run_path(str(Path(__file__).with_name('collect-property-gkg.py')))
feed, out = archive['feed'], archive['out']
markets = 'de-DE fr-FR it-IT es-ES pt-BR ja-JP nl-NL en-IN en-US en-GB en-CA en-AU es-MX es-AR en-ZA fr-CA de-AT de-CH en-NZ en-SG zh-TW zh-HK ko-KR pl-PL tr-TR id-ID vi-VN ar-SA hi-IN ta-IN en-IE fr-BE pt-PT es-CL es-CO en-MY en-PH sv-SE fi-FI ru-RU'.split()

def parse(item,market,term):
    title=html.unescape(item.findtext('title','')).strip()
    name=next((node.text for node in item if node.tag.endswith('}Source')),None)
    if not name or len(name)>120 or not 18<=len(title)<=500 or term.casefold() not in title.casefold():return
    url=urlsplit(item.findtext('link',''))
    if url.hostname!='www.bing.com' or url.path!='/news/apiclick.aspx':return
    link=parse_qs(url.query)['url'][0]
    target=urlsplit(link)
    if target.scheme!='https' or target.username or target.password or target.port or len(target.path)<12 or len(link)>1200:return
    host=(target.hostname or '').removeprefix('www.')
    domain=feed['suffix'](host).top_domain_under_public_suffix
    if not domain or not feed['is_clean_publisher_host'](domain) or not feed['is_clean_publisher_host'](host,link):return
    if re.search(r'(^|\.)(msn|yahoo|bing|google)\.',host):return
    date=parsedate_to_datetime(item.findtext('pubDate')).astimezone(dt.timezone.utc)
    if not dt.timedelta(0)<=dt.datetime.now(dt.timezone.utc)-date<dt.timedelta(days=365):return
    lang,edition=market.split('-')
    return dict(domain=domain,name=html.unescape(name).strip(),url='https://'+target.hostname,headline=title,link=link,
        date=date.isoformat(),language=lang,edition=edition,topic=term)

def searches():
    if '--regional' in sys.argv:
        places={}
        for lang,edition,search in feed['local_jobs']():
            term,place=search.split('@',1)
            places.setdefault((lang,place),(lang+'-'+edition,term,place))
        # Take a geographical mix rather than exhausting one country first.
        by_market={}
        for job in places.values():
            by_market.setdefault(job[0],[]).append(job)
        for i in range(max(map(len,by_market.values()))):
            for jobs in by_market.values():
                if i<len(jobs):yield jobs[i]
    else:
        for i in range(4):
            for market in markets:
                topics=feed['topics'][market[:2]]
                if len(topics)>i:yield market,topics[i],''

def main():
    with httpx.Client(timeout=15,headers={'User-Agent':'NestureJournal/1.0 (news feed reader)'}) as client:
        for market, term, place in searches():
            filename='bing-'+hashlib.sha256((market+term+place).encode()).hexdigest()[:16]+'.json'
            file=out/filename
            if file.exists():continue
            try:
                res=client.get('https://www.bing.com/news/search',params={'q':'"'+term+'" '+place,'format':'rss','mkt':market,'count':100})
                if res.status_code in (429,403):
                    print('Paused',res.status_code,flush=True)
                    return
                res.raise_for_status()
                records=[]
                for item in ET.fromstring(res.content).findall('channel/item'):
                    try:row=parse(item,market,term)
                    except (ValueError,TypeError,KeyError):continue
                    if row:records.append(row)
                tmp=file.with_suffix('.tmp')
                tmp.write_text(json.dumps(records),encoding='utf8')
                tmp.replace(file)
                print(market,place,len(records),flush=True)
            except Exception as exc:print(market,type(exc).__name__,flush=True)
            time.sleep(3)
if __name__=='__main__':main()


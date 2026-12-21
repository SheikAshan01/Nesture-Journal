"""Extract property article links from the public GDELT daily event archive."""
import datetime as dt, json, re, io, time, zipfile, runpy
from pathlib import Path
from urllib.parse import urlsplit,unquote
import httpx,sys
from concurrent.futures import ThreadPoolExecutor
from threading import Event
feed=runpy.run_path(str(Path(__file__).with_name('collect-property-evidence.py')))
out=feed['root']/'backups/property-feed'
out.mkdir(exist_ok=True,parents=True)
pattern=re.compile(r'\b(real estate|realty market|housing (?:market|prices?|development|project|affordability|crisis|supply|shortage|construction|units|loan|starts|costs?)|affordable housing|rental housing|public housing|mortgages?|home (?:prices?|loans?|sales|buyers?)|house prices?|commercial property|property (?:prices?|market|taxes?|developers?|investment)|rental market|apartment (?:complex|building|project|development)|condominiums?|residential development|housing authority|rental prices?|rent control|office leasing|new apartments?)\b')
# Also match non-English property-specific terms on URL word boundaries.
localized = ['mercado inmobiliario','precio de la vivienda','hipotecas','immobilier','immobiliere','wohnungsmarkt','immobilien','hauspreise','mercado imobiliario','mutuo casa','mercato immobiliare','woningmarkt','vastgoed','nieruchomosci','homebuilders','foreclosures','homebuyers','rental apartments','apartment rents','apartment construction','property sales','housing estate','housing projects','housing developments','housing scheme','housing policy','housing finance','housing minister','rental properties','housing insecurity','social housing','housing association','first time buyers','home values','landlords','rental units','apartment buildings','housing grants','condo sales','new homes','rental homes','housing program','property owners','housing plan','house sales','housing demand','commercial buildings','office space','luxury apartments','homeownership','property management']
pattern=re.compile(pattern.pattern+r'|\b(?:'+'|'.join(map(re.escape,localized))+r')\b')
with httpx.Client(timeout=30) as client:
    stopped=Event()
    def collect(offset):
        if stopped.is_set():return
        day=dt.date.today()-dt.timedelta(days=offset)
        file=out/('gdelt-'+str(day)+'.json')
        if file.exists():return
        try:
            res=client.get(f'https://data.gdeltproject.org/events/{day:%Y%m%d}.export.CSV.zip')
            if res.status_code in (429,403):stopped.set();return
            res.raise_for_status()
            rows={}
            with zipfile.ZipFile(io.BytesIO(res.content)) as z:
                with z.open(z.namelist()[0]) as stream:
                    for line in stream:
                        link=line.rsplit(b'\t',1)[-1].strip().decode('utf8','ignore')
                        if not link.startswith('https://') or len(link)>1200:continue
                        url=urlsplit(link)
                        path=re.sub('[^a-z0-9]+',' ',unquote(url.path).lower()).strip()
                        match=pattern.search(path)
                        if not match or len(path)<30 or url.username or url.password or url.port:continue
                        host=(url.hostname or '').removeprefix('www.')
                        reg=feed['suffix'](host).top_domain_under_public_suffix
                        if not reg or not feed['is_clean_publisher_host'](reg) or not feed['is_clean_publisher_host'](host,link):continue
                        if re.search(r'(^|\.)(example|test|dummy|demo|fake|sample|localhost)\.',host):continue
                        rows[link]=dict(domain=reg,host=host,name=reg,url='https://'+url.hostname,headline=None,link=link,edition=None,language=None,date=day.isoformat()+'T00:00:00+00:00',topic=match[0])
            temp=file.with_suffix('.tmp')
            temp.write_text(json.dumps(list(rows.values())),encoding='utf8')
            temp.replace(file)
            print(day,len(rows),flush=True)
        except Exception as exc:print(day,type(exc).__name__,flush=True)
        time.sleep(1)

    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(collect,range(1,365) if '--remaining' in sys.argv else range(3,363,3) if '--history' in sys.argv else range(2,180,5)))

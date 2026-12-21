"""Sample multilingual GDELT knowledge graph page titles. Keep only matched metadata."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Event
from urllib.parse import urlsplit
import datetime as dt, html, io, json, re, runpy, sys, time, zipfile
import httpx

feed = runpy.run_path(str(Path(__file__).with_name('collect-property-evidence.py')))
out = feed['root']/'backups/property-feed'
out.mkdir(parents=True,exist_ok=True)
words=set(w.lower() for group in feed['topics'].values() for w in group)
words.difference_update(['immobili','mieten','habitação','properti','logement','vivienda','konut','alquileres'])
words.update('immobilienmarkt|immobilienpreise|wohnungsnot|hauskauf|baugrundstücke|bytů|hypotéky|precios de la vivienda|precio de la vivienda|viviendas|mercado de alquiler|sector inmobiliario|imobiliária|imobiliário|moradia popular|aluguel de imóveis|apartamentos|квартиры|квартир|жилье|жильё|ипотеки|недвижимость|застройщик|рынок жилья|новостройки|квартиру|жилья|іпотека|kira fiyatları|emlak|konut fiyatları|konut kredisi|سوق العقارات|العقارات|อสังหาริมทรัพย์|woonmarkt|huizenprijzen|huurwoningen|projet immobilier|logements sociaux|logements neufs|appartamenti|case in vendita|mutui|房地产|房地產|不動産|房价|房價|住宅ローン|マンション|아파트|부동산|bất động sản|chung cư|nhà đất|perumahan|kredit rumah|nekretnine|nekretnina|ingatlanpiac|недвижими имоти|房地产市场|недвижимост|kredyt hipoteczny|mieszkań|mieszkania|mieszkanie|住房|住宅価格|樓市|租金|房贷|房貸'.split('|'))
# Housing policy, planning, leasing and development also appear without the words "real estate".
words.update((
    "housing crisis|housing shortage|housing supply|housing costs|housing prices|housing affordability|housing construction|housing units|"
    "housing plan|housing projects|housing project|social housing|public housing|housing policy|housing authority|housing finance|housing starts|"
    "housing scheme|housing demand|housing grants|housing development|homes for sale|house sales|house price|home prices|home values|"
    "first-time buyers|first-time homebuyers|homebuilders|homebuyers|homeownership|home loans|mortgages|rent control|rent prices|"
    "rental prices|rental market|rent increases|apartment development|apartment project|apartment construction|rental apartments|"
    "apartment units|condo sales|residential development|residential project|landlords|rental properties|housing association|"
    "property developers|property developer|property sales|property tax|property taxes|property management|property investment|"
    "property values|property valuations|office leasing|industrial real estate|office rents|commercial leasing|residential towers|"
    "condo market|homebuilding|rental units|housing estate|housing minister|housing reform|housing strategy|new housing|"
    "woningbouw|woningtekort|huurprijzen|huurmarkt|koopwoningen|woningprijzen|huizenmarkt|bouw van woningen|"
    "wohnraum|wohnungen|mietpreise|mietmarkt|mietpreisbremse|neubauwohnungen|eigentumswohnungen|sozialwohnungen|"
    "vivienda social|vivienda protegida|vivienda asequible|crisis de vivienda|precio del alquiler|precios del alquiler|compra de vivienda|"
    "habitação social|mercado de imóveis|casas populares|minha casa minha vida|logement social|crise du logement|prix des logements|"
    "construction de logements|edilizia residenziale|prezzi delle case|affitti brevi|housing loan|residential plots|land acquisition"
).split("|"))
terms=re.compile('|'.join(re.escape(w) if re.search('[一-鿿ぁ-ヿ가-힣ء-ي]',w) else r'(?<!\w)'+re.escape(w)+r'(?!\w)' for w in sorted(words,key=len,reverse=True)),re.I)
stopped=Event()
today=dt.date.today()
def collect(i):
    if stopped.is_set():return
    day=today-dt.timedelta(days=1+(i*37)%364)
    stamp=day.strftime('%Y%m%d')+f'{(6+i*5%14):02d}{(i%4)*15:02d}00'
    variant = '' if '--original' in sys.argv else '.translation'
    file=out/('gdelt-gkg-'+('original-' if not variant else '')+stamp+'.json')
    if file.exists():return
    try:
        res=client.get('https://data.gdeltproject.org/gdeltv2/'+stamp+variant+'.gkg.csv.zip')
        if res.status_code in (403,429):stopped.set();return
        res.raise_for_status()
        rows={}
        with zipfile.ZipFile(io.BytesIO(res.content)) as z, z.open(z.namelist()[0]) as stream:
            for line in stream:
                if b'<PAGE_TITLE>' not in line:continue
                title=html.unescape(line.rsplit(b'<PAGE_TITLE>',1)[1].split(b'</PAGE_TITLE>',1)[0].decode('utf8','ignore')).strip()
                if not 15<=len(title)<=500 or '\0' in title:continue
                match=terms.search(title)
                if not match:continue
                link=line.split(b'\t',5)[4].decode('utf8','ignore')
                if not link.startswith('https://') or len(link)>1200:continue
                url=urlsplit(link)
                host=(url.hostname or '').removeprefix('www.')
                reg=feed['suffix'](host).top_domain_under_public_suffix
                if not reg or len(url.path)<12 or url.username or url.password or url.port or not feed['is_clean_publisher_host'](reg) or not feed['is_clean_publisher_host'](host,link):continue
                rows[link]=dict(domain=reg,name=reg,url='https://'+url.hostname,headline=title,link=link,edition=None,language=None,date=day.isoformat()+'T00:00:00+00:00',topic=match[0])
        tmp=file.with_suffix('.tmp')
        tmp.write_text(json.dumps(list(rows.values())),encoding='utf8')
        tmp.replace(file)
        print(i,stamp,len(rows),flush=True)
    except Exception as exc:print(i,type(exc).__name__,flush=True)
    time.sleep(1)
if __name__=='__main__':
    with httpx.Client(timeout=35) as client, ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(collect,range(min(int(sys.argv[1]) if len(sys.argv)>1 else 10,364))))

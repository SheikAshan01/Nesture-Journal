"""Read publisher attribution from public news editions. No publisher URLs are fetched.
Usage: services/ai_engine/.venv/Scripts/python.exe scripts/collect-property-evidence.py
Each row is an observation, not publisher accreditation or approval to publish.
"""
import sys, json, time, re, html, hashlib, datetime, argparse
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from threading import Event
from urllib.parse import urlsplit
from email.utils import parsedate_to_datetime
import xml.etree.ElementTree as ET
import httpx, tldextract

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'services/ai_engine'))
from app.discovery.real_publisher_discovery import is_clean_publisher_host

suffix=tldextract.TLDExtract(suffix_list_urls=(),include_psl_private_domains=True)
topics = {
'en': ['real estate','housing market','house prices','mortgage','property market','home sales','affordable housing','apartment rents','commercial property','housing development','rental housing','property prices'],
'es':['inmobiliario','vivienda','hipotecas','alquileres','inmobiliaria','precio de la vivienda'],
'fr':['immobilier','logement','loyers','immobilière','crédit immobilier'],
'de':['Immobilien','Wohnungsmarkt','Mieten','Wohnungsbau','Hauspreise'],
'pt':['imobiliário','imóveis','habitação','aluguel','imobiliária'],
'it':['immobiliare','mutui','affitti','immobili'],
'ja':['不動産','住宅価格','マンション','住宅ローン'],
'ko':['부동산','아파트','주택시장'],
'zh':['房地产','房地產','楼市','房價','房市','房屋'],
'ar':['العقارات','العقاري','الإسكان','العقارية'],
'hi':['रियल एस्टेट','प्रॉपर्टी','आवास योजना'],
'ta':['ரியல் எஸ்டேட்','வீட்டுக் கடன்','வீட்டுமனை'],
'nl':['woningmarkt','vastgoed','huizenprijzen'],
'pl':['nieruchomości','mieszkania','kredyt hipoteczny'],
'ru':['недвижимость','ипотека','недвижимости','жилья'],
'tr':['konut','gayrimenkul','emlak'],
'vi':['bất động sản','nhà ở','chung cư'],
'id':['properti','perumahan','harga rumah'],
'th':['อสังหาริมทรัพย์','ราคาบ้าน'],
'bn':['আবাসন','রিয়েল এস্টেট'],
'ro':['imobiliare','locuințe'],'el':['ακινήτων','ακίνητα'],'sv':['bostadsmarknaden','fastigheter'],
'cs':['nemovitosti','bydlení'],'da':['boligmarkedet','ejendomme'],'no':['boligmarkedet','boligpriser'],
'fi':['asuntomarkkinat','asuntojen hinnat'],'uk':['нерухомість','житла'],'he':['נדל"ן','משכנתא']
}
editions={'en':'US IN GB AU CA NZ IE SG ZA NG PH KE MY PK GH BD UG ZW TZ BW IL','es':'ES MX AR CO PE CL VE EC CU','fr':'FR CA BE CH SN MA','de':'DE AT CH','pt':'BR PT','it':'IT','ja':'JP','ko':'KR','zh':'TW HK','ar':'EG SA AE MA LB','hi':'IN','ta':'IN','nl':'NL BE','pl':'PL','ru':'RU UA','tr':'TR','vi':'VN','id':'ID','th':'TH','bn':'BD IN','ro':'RO','el':'GR','sv':'SE','cs':'CZ','da':'DK','no':'NO','fi':'FI','uk':'UA','he':'IL'}
def jobs():
    for n in range(max(map(len,topics.values()))):
        for lang, countries in editions.items():
            if n>=len(topics[lang]): continue
            for country in countries.split():
                if lang=='en' and n>2 and country not in 'US IN GB AU CA NZ IE SG ZA NG PH KE'.split():continue
                yield lang,country,topics[lang][n]
    # Wider date windows provide historical evidence beyond the current headlines.
    for n in (1,2,3):
        for lang,countries in editions.items():
            for country in countries.split()[:(5 if lang in ('en','es') else 2)]:
                for topic in topics[lang][:2]:
                    date=datetime.date.today()-datetime.timedelta(days=80*n)
                    yield lang,country,topic+'|'+date.isoformat()

def local_jobs():
    places={
        'en': 'California|Texas|Florida|New York|Ohio|Pennsylvania|Illinois|Alabama|Georgia|Colorado|Arizona|Nevada|North Carolina|Virginia|Maryland|Michigan|Indiana|Iowa|Kentucky|Kansas|Tennessee|Nebraska|Vermont|Alaska|Oklahoma|Connecticut|Arkansas|Oregon|Wisconsin|Massachusetts|Utah|Minnesota|Washington|New Jersey|Idaho|Missouri|Mississippi|South Carolina|New Hampshire|Maine|Louisiana|Hawaii|Montana|Wyoming|North Dakota|South Dakota|West Virginia|New Mexico|Rhode Island|Delaware|Boston|Chicago|Los Angeles|Houston|Philadelphia|San Francisco|New Orleans|Detroit|Miami|Denver|Seattle|Austin|Dallas|Atlanta|Las Vegas|San Diego|Cleveland|Baltimore|Nashville|San Antonio|Minneapolis|Kansas City|Toronto|Vancouver|Calgary|Ontario|Alberta|London|Yorkshire|Scotland|Wales|Liverpool|Manchester|Leeds|Bristol|Cornwall|Birmingham|Dublin|Sydney|Melbourne|Brisbane|Perth|Dubai|Abu Dhabi|Singapore|Mumbai|Bengaluru|Chennai|Hyderabad|Delhi|Pune|Kolkata|Gurugram|Ahmedabad|Noida|Goa|Kochi|Cape Town|Nairobi|Lagos|Johannesburg|Manila|Pakistan|Bangladesh|Sri Lanka|Malaysia|Thailand|Jakarta|Ghana|Uganda|Nigeria|Kenya|South Africa|Philippines|Egypt|Qatar|Oman|Bahrain|Israel|Saudi Arabia',
        'es':'Madrid|Barcelona|Valencia|Alicante|Andalucía|Sevilla|Murcia|Málaga|Galicia|Granada|Zaragoza|Castilla|Asturias|Cádiz|Canarias|Baleares|Valladolid|Navarra|Toledo|Córdoba|Salamanca|Tenerife|Mallorca|Bilbao|México|Guadalajara|Monterrey|Yucatán|Puebla|Querétaro|Tijuana|Cancún|Argentina|Buenos Aires|Mendoza|Rosario|Santa Fe|Chile|Santiago|Colombia|Bogotá|Medellín|Cali|Ecuador|Perú|Lima|Uruguay|Paraguay|Bolivia|Costa Rica|Panamá|República Dominicana|Venezuela|Honduras|El Salvador|Guatemala',
        'de':'Berlin|Bayern|München|Hamburg|Frankfurt|Leipzig|Dresden|Köln|Stuttgart|Bremen|Nürnberg|Düsseldorf|Thüringen|Hessen|Sachsen|Baden-Württemberg|Nordrhein-Westfalen|Schleswig-Holstein|Dortmund|Hannover|Rheinland|Potsdam|Mecklenburg|Österreich|Schweiz|Wien|Zürich|Salzburg|Graz',
        'fr':'Paris|Lyon|Bordeaux|Toulouse|Marseille|Rennes|Lille|Nantes|Nice|Strasbourg|Bretagne|Normandie|Grenoble|Montpellier|Dijon|Rouen|Tours|Corse|Québec|Montréal|Genève|Bruxelles|Maroc|Algérie|Tunisie|Sénégal|Luxembourg|Cameroun|Abidjan',
        'it':'Roma|Milano|Torino|Napoli|Firenze|Genova|Sicilia|Puglia|Venezia|Verona|Bologna|Palermo|Toscana|Sardegna|Bari|Padova|Calabria|Lombardia',
        'pt':'São Paulo|Rio de Janeiro|Paraná|Bahia|Fortaleza|Belo Horizonte|Santa Catarina|Porto Alegre|Brasília|Salvador|Recife|Goiânia|Manaus|Curitiba|Campinas|Florianópolis|Ceará|Minas Gerais|Pernambuco|Lisboa|Porto|Algarve',
        'ru':'Москва|Петербург|Новосибирск|Краснодар|Екатеринбург|Казань|Сочи|Омск|Владивосток|Крым|Самара|Тюмень|Пермь|Калининград|Казахстан|Беларусь|Алматы',
        'pl':'Warszawa|Kraków|Wrocław|Poznań|Gdańsk|Łódź|Katowice|Lublin|Szczecin|Bydgoszcz',
        'ja':'東京|大阪|愛知|京都|北海道|神奈川|福岡|名古屋|広島|沖縄|埼玉|札幌',
        'id':'Jakarta|Bali|Surabaya|Bandung|Semarang|Medan|Sumatera|Batam|Sulawesi|Makassar|Yogyakarta',
        'tr':'İstanbul|Ankara|İzmir|Antalya|Bursa|Konya|Mersin|Gaziantep|Samsun|Kayseri|Trabzon|Kocaeli',
    }
    for n in (0,1):
        for lang,names in places.items():
            for place in names.split('|'):
                yield lang,editions[lang].split()[0],topics[lang][n]+'@'+place

def item(row,lang,country,topic):
    source=row.find('source')
    if source is None:return
    url=urlsplit(source.get('url',''))
    host=(url.hostname or '').lower().removeprefix('www.').rstrip('.')
    if url.scheme!='https' or not is_clean_publisher_host(host) or not re.fullmatch(r'[a-z0-9.-]+',host):return
    reg=suffix(host).top_domain_under_public_suffix
    if not reg or not is_clean_publisher_host(reg) or reg in {'t.co','bit.ly','medium.com','substack.com','tiktok.com','newsbreak.com','yahoo.co.jp','newsnow.co.uk','aol.com','money.yahoo.com'}:return
    name=html.unescape(source.text or '').strip()
    title=html.unescape(row.findtext('title') or '').removesuffix(' - '+name).strip()
    link=row.findtext('link') or ''
    if not link.startswith('https://news.google.com/rss/articles/') or not 2<=len(name)<=120:return
    if re.search(r'\b(test|fake|demo|sample|example|dummy|satire|press release)\b',name+' '+host,re.I):return
    if len(title)<10 or topic.casefold() not in title.casefold() or len(title)>600:return
    date=parsedate_to_datetime(row.findtext('pubDate')).astimezone(datetime.timezone.utc)
    age=datetime.datetime.now(datetime.timezone.utc)-date
    if age.total_seconds()<0 or age.days>365:return
    return dict(domain=reg,host=host,name=name,url='https://'+url.hostname,headline=title,link=link,edition=country,language=lang,date=date.isoformat(),topic=topic)
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,default=root/'backups'/'property-feed')
    parser.add_argument('--retry',action='store_true')
    parser.add_argument('--local',action='store_true')
    options=parser.parse_args()
    options.out.mkdir(parents=True,exist_ok=True)
    domains=set()
    with httpx.Client(timeout=12,headers={'User-Agent':'NestureJournal/1.0 (news feed reader)'}) as client:
        stopped=Event()
        def read_feed(job):
            if stopped.is_set():return
            i,(lang,country,topic)=job
            key=hashlib.sha256((lang+country+topic).encode()).hexdigest()[:16]
            file=options.out/(key+'.json')
            if file.exists() and not options.retry:
                domains.update(r['domain'] for r in json.loads(file.read_text(encoding='utf8')))
                return
            topic,_,before=topic.partition('|')
            topic,_,place=topic.partition('@')
            code='zh-Hant' if lang=='zh' else lang
            try:
                res=client.get('https://news.google.com/rss/search',params={'q':'"'+topic+'"'+(' before:'+before if before else '')+(' '+place if place else ''),'hl':code+'-'+country if lang=='en' else code,'gl':country,'ceid':country+':'+code})
                if res.is_redirect and res.headers.get('location','').startswith('https://news.google.com/rss/search?'):
                    res=client.get(res.headers['location'])
                if res.status_code in (429,403):
                    stopped.set()
                    print('Feed limited, stopped',res.status_code,res.headers.get('retry-after'),flush=True)
                    return
                res.raise_for_status()
                rows=[]
                for story in ET.fromstring(res.content).findall('channel/item'):
                    try: r=item(story,lang,country,topic)
                    except (ValueError,TypeError):continue
                    if r: rows.append(r); domains.add(r['domain'])
                temp=file.with_suffix('.tmp')
                temp.write_text(json.dumps(rows,ensure_ascii=False),encoding='utf8')
                temp.replace(file)
                print(i,lang,country,len(rows),len(domains),flush=True)
            except Exception as e:print(i,type(e).__name__,str(e)[:90],flush=True)
            time.sleep(1.5)
        with ThreadPoolExecutor(max_workers=1) as pool:
            list(pool.map(read_feed,enumerate(local_jobs() if options.local else jobs())))
if __name__=='__main__':main()

"""Read public publisher RSS. Only editorial feed URLs in this file are requested."""
from pathlib import Path
from email.utils import parsedate_to_datetime
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit
import datetime as dt, html, httpx, json, re, runpy
import xml.etree.ElementTree as ET

feed = runpy.run_path(str(Path(__file__).with_name('collect-property-evidence.py')))
out = feed['root']/'backups/property-feed'
out.mkdir(exist_ok=True, parents=True)
# Keep first-party article URLs only. Do not follow redirects or request article pages.
endpoints = """
realty.economictimes.indiatimes.com/rss/lateststories
www.epra.com/feed/
www.property118.com/feed/
eyeonhousing.org/feed/
www.thepropertyjournal.co.nz/feed/
www.landlordzone.co.uk/feed/
www.ukpropertyforums.com/feed/
londonlovesproperty.com/feed/
mortgagesoup.co.uk/feed/
www.mortgagestrategy.co.uk/feed/
www.mortgagesolutions.co.uk/feed/
www.whatmortgage.co.uk/feed/
www.housingtoday.co.uk/sectionrss
www.propertynews.ae/feed/
www.penangpropertytalk.com/feed/
www.asiapropertyawards.com/en/feed/
stackedhomes.com/feed/
propertymarkets.news/feed/
propertybuzz.com.au/feed/
www.propertynoise.co.nz/feed/
bostonrealestatetimes.com/feed/
www.multifamilyaffordablehousing.com/feed/
realestatedaily-news.com/feed/
realtynewsreport.com/feed/
seniorshousingbusiness.com/feed/
www.virginiarealtors.org/feed/
themortgagereports.com/feed/
themortgagepoint.com/feed/
buildingsaltlake.com/feed/
www.buildingindiana.com/feed/
www.realestatemagazine.ca/feed/
www.constructionweekonline.com/feed/
therealtytoday.com/feed/
www.realtynmore.com/feed/
www.propertyfundsworld.com/feed/
www.propertycasualty360.com/feed/
www.realestateweekly.com/feed/
www.globest.com/rss/
www.credaily.com/feed/
rejournals.com/feed/
www.cpexecutive.com/feed/
www.housingfinance.com/rss/
www.multifamilyexecutive.com/rss/
www.urbanland.uli.org/feed/
www.theurbandeveloper.com/feed/
www.bisnow.com/rss
www.propertyforum.com/feed/
www.mingtiandi.com/feed/
www.theedgemarkets.com/rss.xml
realestateasia.com/rss.xml
www.reit.com/rss.xml
www.rentecdirect.com/blog/feed/
www.housingmarketnews.com/feed/
www.canadianmortgagetrends.com/feed/
housing.com/news/feed/
propnewstime.com/feed/
realtynmore.com/feed/
www.constructionweekonline.in/feed/
www.financialexpress.com/business/industry/real-estate/feed/
www.magicbricks.com/blog/feed/
www.99acres.com/articles/feed
www.proptiger.com/guide/feed
www.thehindubusinessline.com/news/real-estate/feeder/default.rss
www.hindustantimes.com/feeds/rss/real-estate/rssfeed.xml
economictimes.indiatimes.com/industry/services/property-/-cstruction/rssfeeds/13358354.cms
www.realtyplusmag.com/feed/
www.realtyquarter.com/feed/
www.thepropertytimes.in/feed/
www.track2realty.track2media.com/feed/
www.connectcre.com/feed
therealdeal.com/feed/
www.housingwire.com/feed/
www.propertywire.com/feed/
www.europeanproperty.com/news/feed/
www.nar.realtor/feeds/all/rss.xml
www.theglobeandmail.com/arc/outboundfeeds/rss/category/real-estate/
thepropertytribune.com.au/feed/
www.propertyinvestortoday.co.uk/rss
meconstructionnews.com/feed/
www.inman.com/feed/
commercialobserver.com/feed/
www.multihousingnews.com/feed/
www.commercialsearch.com/news/feed/
www.globest.com/feed/
www.realestatenews.com/feed/
www.realtor.com/news/feed/
www.redfin.com/news/feed/
www.zillow.com/research/feed/
www.rismedia.com/feed/
www.biggerpockets.com/blog/feed
www.mortgagenewsdaily.com/rss
www.thetruthaboutmortgage.com/feed/
www.canadianmortgagetrends.com/feed/
renx.ca/feed
storeys.com/feed/
www.realestate.com.au/news/feed/
propertyupdate.com.au/feed/
www.propertyobserver.com.au/feed/
www.yourinvestmentpropertymag.com.au/feed/
www.propertyreporter.co.uk/rss
propertyindustryeye.com/feed/
www.propertyweek.com/sectionrss
www.thelondoneconomic.com/property/feed/
www.estateagenttoday.co.uk/feed/
www.landlordtoday.co.uk/feed/
www.buyassociationgroup.com/en-gb/news/feed/
www.insidehousing.co.uk/sectionrss
www.irishbuildingmagazine.ie/feed/
www.constructionenquirer.com/feed/
www.pbctoday.co.uk/news/feed/
www.propertynews.ae/feed/
www.propertyfinder.ae/blog/feed/
www.bayut.com/mybayut/feed/
www.edgeprop.sg/rss.xml
www.99.co/singapore/insider/feed/
www.propertyguru.com.sg/property-management-news/feed
www.propertyreport.com/feed/
www.globalpropertyguide.com/rss
www.property24.com/articles/rss
propertywheel.co.za/feed/
www.privateproperty.co.za/advice/rss
www.housingfinanceafrica.org/feed/
""".strip().split()
terms=re.compile(r'\b(?:real estate|realty|commercial property|property (?:market|prices?|sales?|sector|tax|developer|investment|management)|housing|mortgages?|affordable homes|residential|apartments?|rental (?:market|housing|properties)|landlords?|home (?:prices?|sales?|loans?|buyers?|values?)|condominiums?|office (?:space|leasing|market)|homebuyers?|house prices?|reits?|rera|multifamily|new homes|residential development|townships?|logistics parks?|housing finance|retail leasing|warehousing)\b',re.I)

def registered(host):
    return feed['suffix'](host).top_domain_under_public_suffix

def parse(body,endpoint):
    if b'<!DOCTYPE' in body.upper() or b'<!ENTITY' in body.upper():return []
    channel=ET.fromstring(body).find('channel')
    if channel is None:return []
    host=urlsplit(endpoint).hostname
    domain=registered(host)
    if not domain or not feed['is_clean_publisher_host'](domain):return []
    name=html.unescape(channel.findtext('title','')).strip()
    if not 2<=len(name)<=100:return []
    records=[]
    for item in channel.findall('item'):
        try:
            link=item.findtext('link','').strip()
            url=urlsplit(link)
            if not link.startswith('https://') or len(link)>1200 or url.username or url.password or url.port or len(url.path)<12:continue
            if registered(url.hostname)!=domain or not feed['is_clean_publisher_host'](url.hostname,link):continue
            title=html.unescape(item.findtext('title','')).strip()
            match=terms.search(title)
            if not match or not 15<=len(title)<=500:continue
            stamp=parsedate_to_datetime(item.findtext('pubDate')).astimezone(dt.timezone.utc)
            if not dt.timedelta()<=dt.datetime.now(dt.timezone.utc)-stamp<dt.timedelta(days=365):continue
            records.append(dict(domain=domain,name=name,headline=title,link=link,url='https://'+url.hostname,
                topic=match[0],language='en',edition=None,date=stamp.isoformat(),feedUrl=endpoint))
        except (ValueError,TypeError,AttributeError):continue
    return records

def fetch(endpoint):
    try:
        with client.stream('GET','https://'+endpoint) as response:
            response.raise_for_status()
            body=bytearray()
            for chunk in response.iter_bytes():
                body.extend(chunk)
                if len(body)>4_000_000:return
        records=parse(bytes(body),'https://'+endpoint)
        if records:
            file=out/('publisher-'+records[0]['domain']+'.json')
            tmp=file.with_suffix('.tmp')
            tmp.write_text(json.dumps(records),encoding='utf8')
            tmp.replace(file)
            print(records[0]['domain'],len(records),flush=True)
    except (httpx.HTTPError,ET.ParseError,ValueError):pass

if __name__=='__main__':
    with httpx.Client(timeout=12,headers={'User-Agent':'NestureJournal/1.0 (public RSS reader)'}) as client, ThreadPoolExecutor(max_workers=4) as pool:
        unique={registered(urlsplit('https://'+url).hostname):url for url in endpoints}
        list(pool.map(fetch,[url for domain,url in unique.items() if not (out/('publisher-'+domain+'.json')).exists()]))


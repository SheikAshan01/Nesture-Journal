import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getSiteUrl} from '@/lib/seo/site-url';
import type {Metadata} from 'next';

const editions={
  en:{
    name:'English',title:'How to read a property market report',back:'Browse news',
    sections:[
      ['What does the price measure?', 'An asking price is the amount a seller lists. A sale price is what a buyer actually paid. If a report says prices rose, check which of these figures it tracked.'],
      ['Which area is included?', 'A district average can hide differences between neighbourhoods. Look for the locations covered and whether the figures combine apartments, houses and plots.'],
      ['What changed over time?', 'A quarterly change compares two consecutive quarters. An annual change compares the same period a year apart. Check the dates in the source before comparing headlines.']
    ]
  },
  ta:{
    name:'தமிழ்',title:'சொத்துச் சந்தை அறிக்கையைப் படிப்பது எப்படி?',back:'செய்திகளைப் பார்க்க',
    sections:[
      ['எந்த விலையைக் குறிப்பிடுகிறார்கள்?', 'விளம்பரத்தில் உரிமையாளர் கேட்கும் விலையும், வாங்கியவர் கொடுத்த விலையும் வேறுபடலாம். விலை உயர்ந்ததாகச் செய்தி வந்தால், இந்த இரண்டில் எதை அளந்தார்கள் என்று பாருங்கள்.'],
      ['எந்தப் பகுதிகள் கணக்கில் உள்ளன?', 'ஒரு மாவட்டத்தின் சராசரி விலை எல்லா ஊர்களிலும் ஒரே மாதிரி இருக்காது. எந்தெந்த ஊர்களைச் சேர்த்தார்கள் என்றும், அடுக்குமாடி வீடு, தனி வீடு, வீட்டுமனை ஆகியவற்றைத் தனித்தனியாகக் கணக்கிட்டார்களா என்றும் பாருங்கள்.'],
      ['எந்தக் காலத்துடன் ஒப்பிடுகிறார்கள்?', 'காலாண்டு மாற்றம் என்பது முந்தைய மூன்று மாதங்களுடனான ஒப்பீடு. ஆண்டு மாற்றம் என்பது கடந்த ஆண்டின் அதே காலத்துடனான ஒப்பீடு. தலைப்புகளை ஒப்பிடும் முன் மூல அறிக்கையில் தேதிகளைப் பாருங்கள்.']
    ]
  },
  hi:{
    name:'हिन्दी',title:'संपत्ति बाज़ार की रिपोर्ट कैसे पढ़ें?',back:'ख़बरें देखें',
    sections:[
      ['किस कीमत की बात हो रही है?', 'विज्ञापन में माँगी गई कीमत और खरीदार ने जो कीमत चुकाई, उनमें अंतर हो सकता है। कीमत बढ़ने की ख़बर में देखें कि रिपोर्ट ने किस आँकड़े का इस्तेमाल किया है।'],
      ['कौन से इलाके शामिल हैं?', 'ज़िले की औसत कीमत से हर मोहल्ले की स्थिति पता नहीं चलती। देखें कि रिपोर्ट में कौन से इलाके शामिल हैं और क्या फ़्लैट, मकान और भूखंड के आँकड़े अलग दिए गए हैं।'],
      ['तुलना किस अवधि से है?', 'तिमाही बदलाव पिछली तिमाही से तुलना बताता है। सालाना बदलाव में पिछले साल की उसी अवधि से तुलना होती है। सुर्खियों की तुलना करने से पहले मूल रिपोर्ट में तारीखें देखें।']
    ]
  }
};
type Props={params:Promise<{lang:string}>};
function edition(lang:string){
  if(lang!=='en' && lang!=='ta' && lang!=='hi')notFound();
  return editions[lang];
}
export async function generateMetadata({params}:Props):Promise<Metadata>{
  const {lang}=await params;
  const data=edition(lang);
  const base=getSiteUrl()+'/guides/';
  return {title:data.title,description:data.sections[0][1],alternates:{canonical:base+lang,
    languages:{en:base+'en',ta:base+'ta',hi:base+'hi','x-default':base+'en'}}};
}
export default async function Guide({params}:Props){
  const {lang}=await params;
  const data=edition(lang);
  return <main lang={lang} className="mx-auto max-w-3xl space-y-8 px-5 py-12">
    <nav className="flex gap-5 text-sm font-semibold text-emerald-800">{Object.entries(editions).map(([key,e])=>
      <Link key={key} href={'/guides/'+key} lang={key} aria-current={key===lang?'page':undefined} className="aria-[current=page]:underline">{e.name}</Link>)}</nav>
    <h1 className="font-serif text-3xl font-bold leading-snug sm:text-4xl">{data.title}</h1>
    {data.sections.map(([title,body])=><section key={title} className="border-t pt-6">
      <h2 className="mb-3 text-xl font-bold">{title}</h2><p className="text-lg leading-loose">{body}</p>
    </section>)}
    <Link className="inline-block font-bold text-emerald-800" href="/articles">{data.back} →</Link>
  </main>;
}

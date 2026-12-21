import db from '@/lib/db';
import {getSiteUrl} from '@/lib/seo/site-url';
export const dynamic='force-dynamic';

const xml=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
export async function GET(){
  const now=new Date();
  const rows=await db.article.findMany({
    where:{status:'PUBLISHED',isDeleted:false,relevanceStatus:'RELEVANT',publicationDate:{gte:new Date(+now-48*3600000),lte:now}},
    orderBy:{publicationDate:'desc'},take:1000,
    select:{title:true,slug:true,originalLanguage:true,publicationDate:true}
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${rows.map(row=>`<url><loc>${xml(getSiteUrl()+'/articles/'+encodeURIComponent(row.slug))}</loc>
<news:news><news:publication><news:name>Nesture Journal</news:name><news:language>${xml(row.originalLanguage)}</news:language></news:publication>
<news:publication_date>${row.publicationDate!.toISOString()}</news:publication_date>
<news:title>${xml(row.title)}</news:title></news:news></url>`).join('\n')}
</urlset>`,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, s-maxage=300'}});
}

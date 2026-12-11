"use strict";(()=>{var e={};e.id=6717,e.ids=[6717],e.modules={53524:e=>{e.exports=require("@prisma/client")},20399:e=>{e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},30517:e=>{e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},91096:(e,r,t)=>{t.r(r),t.d(r,{originalPathname:()=>g,patchFetch:()=>h,requestAsyncStorage:()=>d,routeModule:()=>u,serverHooks:()=>y,staticGenerationAsyncStorage:()=>m});var a={};t.r(a),t.d(a,{GET:()=>p,dynamic:()=>c});var i=t(49303),o=t(88716),l=t(60670),n=t(87070),s=t(9487);let c="force-dynamic";async function p(){try{let[e,r]=await Promise.all([s.Z.article.findMany({where:{status:"PUBLISHED"},select:{slug:!0,updatedDate:!0,publicationDate:!0},orderBy:{publicationDate:"desc"}}),s.Z.category.findMany({select:{slug:!0,updatedAt:!0}})]),t=process.env.APP_URL||"http://localhost:3000",a=[{loc:`${t}/`,priority:"1.0",changefreq:"daily"},{loc:`${t}/articles`,priority:"0.9",changefreq:"daily"},{loc:`${t}/market-intelligence`,priority:"0.8",changefreq:"daily"},{loc:`${t}/realty-stocks`,priority:"0.8",changefreq:"daily"},{loc:`${t}/trending`,priority:"0.8",changefreq:"daily"},{loc:`${t}/about`,priority:"0.5",changefreq:"monthly"},{loc:`${t}/editorial-policy`,priority:"0.5",changefreq:"monthly"},{loc:`${t}/privacy-policy`,priority:"0.3",changefreq:"monthly"},{loc:`${t}/terms`,priority:"0.3",changefreq:"monthly"}],i=`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${a.map(e=>`
    <url>
      <loc>${e.loc}</loc>
      <changefreq>${e.changefreq}</changefreq>
      <priority>${e.priority}</priority>
    </url>`).join("")}
  ${r.map(e=>`
    <url>
      <loc>${t}/category/${e.slug}</loc>
      <lastmod>${e.updatedAt.toISOString().split("T")[0]}</lastmod>
      <changefreq>daily</changefreq>
      <priority>0.8</priority>
    </url>`).join("")}
  ${e.map(e=>`
    <url>
      <loc>${t}/articles/${e.slug}</loc>
      <lastmod>${(e.updatedDate||e.publicationDate||new Date).toISOString().split("T")[0]}</lastmod>
      <changefreq>weekly</changefreq>
      <priority>0.7</priority>
    </url>`).join("")}
</urlset>`;return new n.NextResponse(i,{headers:{"Content-Type":"application/xml","Cache-Control":"public, s-maxage=3600, stale-while-revalidate=59"}})}catch(e){return console.error("Sitemap generation error:",e),new n.NextResponse("Internal Server Error",{status:500})}}let u=new i.AppRouteRouteModule({definition:{kind:o.x.APP_ROUTE,page:"/sitemap.xml/route",pathname:"/sitemap.xml",filename:"route",bundlePath:"app/sitemap.xml/route"},resolvedPagePath:"D:\\demo2\\app\\sitemap.xml\\route.ts",nextConfigOutput:"",userland:a}),{requestAsyncStorage:d,staticGenerationAsyncStorage:m,serverHooks:y}=u,g="/sitemap.xml/route";function h(){return(0,l.patchFetch)({serverHooks:y,staticGenerationAsyncStorage:m})}},9487:(e,r,t)=>{t.d(r,{Z:()=>o,_:()=>i});var a=t(53524);let i=global.prisma||new a.PrismaClient({log:["error"]}),o=i}};var r=require("../../webpack-runtime.js");r.C(e);var t=e=>r(r.s=e),a=r.X(0,[8948,5972],()=>t(91096));module.exports=a})();
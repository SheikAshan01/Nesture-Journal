"use strict";(()=>{var e={};e.id=6246,e.ids=[6246],e.modules={53524:e=>{e.exports=require("@prisma/client")},20399:e=>{e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},30517:e=>{e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},83539:(e,t,r)=>{r.r(t),r.d(t,{originalPathname:()=>h,patchFetch:()=>x,requestAsyncStorage:()=>d,routeModule:()=>c,serverHooks:()=>g,staticGenerationAsyncStorage:()=>m});var a={};r.r(a),r.d(a,{GET:()=>u,dynamic:()=>p});var n=r(49303),i=r(88716),o=r(60670),s=r(87070),l=r(9487);let p="force-dynamic";async function u(){try{let e=await l.Z.article.findMany({where:{status:"PUBLISHED"},include:{category:!0,author:!0},orderBy:{publicationDate:"desc"},take:30}),t=process.env.APP_URL||"http://localhost:3000",r=`<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Nesture Journal | Real Estate News &amp; Market Intelligence</title>
  <link>${t}</link>
  <description>In-depth real estate journalism, policy updates, and property market analysis.</description>
  <language>en-in</language>
  <atom:link href="${t}/feed.xml" rel="self" type="application/rss+xml" />
  ${e.map(e=>`
  <item>
    <title><![CDATA[${e.title}]]></title>
    <link>${t}/articles/${e.slug}</link>
    <guid>${t}/articles/${e.slug}</guid>
    <pubDate>${e.publicationDate?e.publicationDate.toUTCString():new Date().toUTCString()}</pubDate>
    <description><![CDATA[${e.shortDescription}]]></description>
    <category><![CDATA[${e.category.name}]]></category>
    <author><![CDATA[${e.author.name}]]></author>
  </item>`).join("")}
</channel>
</rss>`;return new s.NextResponse(r,{headers:{"Content-Type":"application/rss+xml; charset=utf-8","Cache-Control":"public, s-maxage=1800, stale-while-revalidate=59"}})}catch(e){return console.error("RSS feed error:",e),new s.NextResponse("Internal Server Error",{status:500})}}let c=new n.AppRouteRouteModule({definition:{kind:i.x.APP_ROUTE,page:"/feed.xml/route",pathname:"/feed.xml",filename:"route",bundlePath:"app/feed.xml/route"},resolvedPagePath:"D:\\demo2\\app\\feed.xml\\route.ts",nextConfigOutput:"",userland:a}),{requestAsyncStorage:d,staticGenerationAsyncStorage:m,serverHooks:g}=c,h="/feed.xml/route";function x(){return(0,o.patchFetch)({serverHooks:g,staticGenerationAsyncStorage:m})}},9487:(e,t,r)=>{r.d(t,{Z:()=>i,_:()=>n});var a=r(53524);let n=global.prisma||new a.PrismaClient({log:["error"]}),i=n}};var t=require("../../webpack-runtime.js");t.C(e);var r=e=>t(t.s=e),a=t.X(0,[8948,5972],()=>r(83539));module.exports=a})();
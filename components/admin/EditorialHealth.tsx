'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
type Report={
  last?:{startedAt:string;status:string;districtsScanned:number}; slots:number;failedRuns:number;next:string;
  size:string;backup?:string;mail:boolean;mfa:boolean;failed:number;
  sources:{working:number;broken:number};
  queue:{articleId:string;scheduledFor:string;article:{title:string}}[];
  undated:{id:string;title:string}[];
};
const date=(s:string)=>new Date(s).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
export default function EditorialHealth(){
  const [info,set]=useState<Report>();
  const [error,warn]=useState(false);
  useEffect(()=>{
    const poll=async()=>{
      if(document.hidden)return;
      try{
        const res=await fetch('/api/health/editorial',{cache:'no-store'});
        if(!res.ok)throw Error();
        set(await res.json());warn(false);
      }catch{warn(true)}
    };
    void poll();
    const id=setInterval(poll,60000);
    return ()=>clearInterval(id);
  },[]);
  if(!info)return error?<p role="alert">Editorial status unavailable</p>:null;
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-800">
    <h2 className="font-serif text-lg font-bold">Publishing &amp; operations</h2>
    {error && <p role="alert">Showing the last available status.</p>}
    <div className="my-3 grid gap-4 text-xs leading-6 text-slate-600 sm:grid-cols-2 xl:grid-cols-4">
      <div><strong>Collection · last 24 hours</strong><p>{info.slots} completed intervals · {info.failedRuns} failed runs</p>
      <p>{info.last?date(info.last.startedAt)+' · '+info.last.status:'No scheduled run recorded'}</p><p>Next slot {date(info.next)}</p></div>
      <div><strong>Database · {info.size}</strong><p>{info.backup?'Backup '+date(info.backup):'No local backup found for today (UTC)'}</p>
        <p>Authenticator {info.mfa?'configured':'not configured'}</p></div>
      <div><strong>Source health</strong><p>{info.sources.working} healthy · {info.sources.broken} unavailable or blocked</p>
        <Link className="text-blue-700" href="/admin/ai-intelligence">View coverage →</Link></div>
      <div><strong>Mail delivery</strong><p>{info.mail?'SMTP configured':'SMTP not configured'} · {info.failed} failed jobs</p>
        <Link className="text-blue-700" href="/admin/audience">Manage audience →</Link></div>
    </div>
    <details className="border-t pt-3 text-sm">
      <summary className="cursor-pointer font-semibold">Publication schedule and missing dates</summary>
      {!info.queue.length && <p className="mt-2 text-slate-500">No scheduled articles</p>}
      {info.queue.map(q=><Link key={q.articleId} href={'/admin/articles/'+q.articleId+'/edit'} className="block py-2 text-blue-800">{date(q.scheduledFor)} · {q.article.title}</Link>)}
      {info.undated.map(a=><Link key={a.id} href={'/admin/articles/'+a.id+'/edit'} className="block py-2 text-amber-800">Missing publication date · {a.title}</Link>)}
    </details>
  </section>
}

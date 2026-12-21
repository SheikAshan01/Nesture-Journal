'use client';
import { useEffect, useRef, useState } from 'react';
import {sanitizeEditorialHtml} from '@/lib/security/sanitize';

type Copy = {title:string;content:string;shortDescription:string;originalLanguage:string};
type Version = {id:string;savedAt:string;title:string};

export function EditorRecovery({articleId,copy,onLoad,saving}:{articleId?:string;copy:Copy;onLoad:(c:Copy)=>void;saving:boolean}){
  const [key,setKey]=useState('');
  const [local,setLocal]=useState<Copy>();
  const [history,setHistory]=useState<Version[]>([]);
  const [message,setMessage]=useState('');
  const [width,preview]=useState(0);
  const value=JSON.stringify(copy);
  const initial=useRef(value);
  useEffect(()=>{
    let active=true;
    fetch('/api/auth/me',{cache:'no-store'}).then(r=>r.json()).then(({user})=>{
      if(!active || !user?.id)return;
      const k='nj:editor:'+user.id+':'+(articleId||'new');
      setKey(k);
      const saved=sessionStorage.getItem(k);
      if(saved && saved!==initial.current)setLocal(JSON.parse(saved));
    }).catch(()=>setMessage('Tab recovery unavailable'));
    if(articleId)fetch('/api/articles/'+articleId+'/revisions',{cache:'no-store'})
      .then(r=>r.json()).then(list=>{if(active && Array.isArray(list))setHistory(list)})
      .catch(()=>setMessage('Revision history unavailable'));
    return ()=>{active=false};
  },[articleId]);
  useEffect(()=>{
    if(!key || local || saving)return;
    if(value===initial.current){
      try{sessionStorage.removeItem(key);setMessage('')}
      catch{setMessage('Tab recovery unavailable')}
      return;
    }
    const save=()=>{
      try{sessionStorage.setItem(key,value);setMessage('Text saved in this tab')}
      catch{setMessage('Local save unavailable. Save your draft before leaving.')}
    };
    const timer=setTimeout(save,1200);
    window.addEventListener('pagehide',save);
    return ()=>{clearTimeout(timer);window.removeEventListener('pagehide',save)};
  },[value,key,local,saving]);
  async function restore(id:string){
    if(!id || !confirm('Load this version into the editor? Unsaved text will be replaced.'))return;
    try{
      const res=await fetch('/api/articles/'+articleId+'/revisions?version='+encodeURIComponent(id));
      const [row]=await res.json();
      onLoad(row.snapshot);setLocal(undefined);setMessage('Revision loaded. Save to keep it.');
    }catch{setMessage('Could not load this version.')}
  }
  return <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="font-semibold text-blue-700" onClick={()=>preview(width===390?0:390)}>Mobile preview</button>
      <button type="button" className="font-semibold text-blue-700" onClick={()=>preview(width===960?0:960)}>Desktop preview</button>
      {history.length>0 && <select aria-label="Previous versions" className="max-w-full rounded-lg border p-2" value="" onChange={e=>void restore(e.target.value)}>
        <option value="">Previous versions</option>
        {history.map(v=><option key={v.id} value={v.id}>{new Date(v.savedAt).toLocaleString()} · {v.title.slice(0,42)}</option>)}
      </select>}
      <span role="status" className="ml-auto text-xs">{message}</span>
    </div>
    {local && <div className="mt-2 flex flex-wrap gap-3 rounded-lg bg-amber-50 p-3">
      Unsaved text from this tab
      <button type="button" className="font-bold" onClick={()=>{onLoad(local);setLocal(undefined)}}>Restore text</button>
      <button type="button" onClick={()=>{sessionStorage.removeItem(key);setLocal(undefined)}}>Discard</button>
    </div>}
    {!!width && <article lang={copy.originalLanguage} className="mx-auto mt-4 max-h-[60vh] max-w-full overflow-auto rounded-xl border p-5 text-base" style={{width}}>
      <button type="button" onClick={()=>preview(0)} className="float-right text-xs">Close preview</button>
      <h2 className="font-serif text-2xl font-bold">{copy.title}</h2>
      <p className="my-3 text-slate-500">{copy.shortDescription}</p>
      <div className="article-rich-html-content" dangerouslySetInnerHTML={{__html:sanitizeEditorialHtml(copy.content)}}/>
    </article>}
  </div>
}

'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
type Bookmark = { slug: string; title: string };
function read(): Bookmark[] {
  try {
    const data = JSON.parse(localStorage.getItem('nj.saved') || '[]');
    return Array.isArray(data)
      ? data.filter((x) => typeof x?.slug === 'string' && typeof x.title === 'string')
      : [];
  } catch {
    return [];
  }
}
export default function ReaderTools({ article }: { article?: Bookmark }) {
  const [items, set] = useState<Bookmark[]>([]);
  const [error, warn] = useState(false);
  const [scale,size]=useState(100);
  const [night,toggleNight]=useState(false);
  useEffect(()=>{
    try{size(Number(localStorage.getItem('nj.font')) || 100);toggleNight(localStorage.getItem('nj.night')==='1')}catch{}
  },[]);
  useEffect(()=>{
    const body=document.getElementById('story-body');
    if(!body)return;
    body.style.setProperty('--reading-size',Math.max(85,Math.min(scale,150))+'%');
    body.classList.toggle('night-reading',night);
    return ()=>{body.style.removeProperty('--reading-size');body.classList.remove('night-reading')};
  },[scale,night]);
  const [progress, update] = useState(0);
  useEffect(() => {
    const sync = () => set(read());
    function scroll() {
      const body = document.getElementById('story-body');
      if (!body) return;
      const { top, height } = body.getBoundingClientRect();
      update(Math.min(100, Math.max(0, Math.round(((innerHeight - top) * 100) / Math.max(height, 1)))));
    }
    sync();
    scroll();
    addEventListener('storage', sync);
    addEventListener('scroll', scroll, { passive: true });
    return () => {
      removeEventListener('storage', sync);
      removeEventListener('scroll', scroll);
    };
  }, []);
  function toggle(item: Bookmark) {
    const list = read();
    const next = list.some((x) => x.slug === item.slug)
      ? list.filter((x) => x.slug !== item.slug)
      : [item, ...list].slice(0, 200);
    try {
      localStorage.setItem('nj.saved', JSON.stringify(next));
      set(next);
    } catch {
      warn(true);
    }
  }
  if (error) return <p>Enable browser storage to save stories.</p>;
  if (!article)
    return (
      <section className="divide-y">
        {!items.length && <p>No articles saved on this browser yet.</p>}
        {items.map((x) => (
          <div className="flex justify-between gap-4 py-5" key={x.slug}>
            <Link href={'/articles/' + encodeURIComponent(x.slug)}>{x.title}</Link>
            <button onClick={() => toggle(x)}>Remove</button>
          </div>
        ))}
      </section>
    );
  const active = items.some((x) => x.slug === article.slug);
  return (
    <div className="flex flex-wrap items-center gap-4 text-sm text-emerald-800 my-4">
      <div
        className="fixed top-0 left-0 h-1 bg-emerald-600 z-[100]"
        role="progressbar"
        aria-label="Reading progress"
        aria-valuenow={progress}
        style={{ width: progress + '%' }}
      />
      <button aria-pressed={active} onClick={() => toggle(article)}>
        {active ? '✓ Saved on this device' : 'Save article'}
      </button>
      <Link href="/saved">Reading list →</Link>
      <button aria-label="Decrease text size" disabled={scale<=90} onClick={()=>{size(scale-10);try{localStorage.setItem('nj.font',String(scale-10))}catch{}}}>A−</button>
      <button aria-label="Increase text size" disabled={scale>=150} onClick={()=>{size(scale+10);try{localStorage.setItem('nj.font',String(scale+10))}catch{}}}>A+</button>
      <button aria-pressed={night} onClick={()=>{toggleNight(!night);try{localStorage.setItem('nj.night',night?'0':'1')}catch{}}}>Night reading</button>
    </div>
  );
}

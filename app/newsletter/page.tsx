'use client';
import { useState, useEffect } from 'react';
export default function Subscription() {
  const [result, set] = useState('');
  const [action, change] = useState('');
  useEffect(() => change(new URLSearchParams(location.search).get('action') || ''), []);
  async function submit() {
    const params = new URLSearchParams(location.search);
    const res = await fetch('/api/newsletter', {
      method: 'PATCH',
      body: JSON.stringify({ action: params.get('action'), token: location.hash.slice(1) }),
    });
    set((await res.json()).message || 'Invalid or expired link.');
  }
  return (
    <main className="mx-auto max-w-xl p-10 space-y-6">
      <h1 className="text-3xl font-serif">Nesture Journal newsletter</h1>
      {result ? (
        <p>{result}</p>
      ) : (
        <button className="bg-emerald-800 text-white rounded p-3" onClick={submit}>
          {action === 'unsubscribe' ? 'Unsubscribe' : 'Confirm subscription'}
        </button>
      )}
    </main>
  );
}

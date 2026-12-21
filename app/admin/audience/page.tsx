'use client';

import AdminLayout from '@/components/admin/AdminLayout';
import { useEffect, useState } from 'react';
import {
  Users,
  MailCheck,
  Inbox,
  Clock3,
  Download,
  Send,
  ChevronDown,
  RefreshCw,
  Mail,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';

type Enquiry = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
};
type Stats = {
  active: number;
  smtp: boolean;
  enquiries: Enquiry[];
  enquiryCount: number;
  mail: { status: string; _count: number }[];
};
type Subscribers = {
  total: number;
  subscribers: { id: string; email: string; createdAt: string; status: string; consentGiven: boolean }[];
};
const number = (n?: number) => (n === undefined ? '—' : n.toLocaleString('en-IN'));
const date = (value: string) =>
  new Date(value).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
const panel = 'bg-white rounded-2xl border border-slate-200/90 shadow-sm min-w-0';
const field =
  'block w-full mt-2 border border-slate-200 rounded-xl p-3 text-sm font-normal bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600';
const secondary =
  'inline-flex items-center justify-center gap-2 border border-slate-200 bg-white px-3 py-2 text-xs font-semibold rounded-xl hover:bg-slate-50 disabled:opacity-40';
export default function Audience() {
  const [stats, setStats] = useState<Stats>();
  const [list, setList] = useState<Subscribers>();
  const [offset, setOffset] = useState(0);
  const [refresh, reload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean }>();
  useEffect(() => {
    const abort = new AbortController();
    async function get(url: string) {
      const r = await fetch(url, { signal: abort.signal, cache: 'no-store' });
      if (!r.ok) throw Error();
      return r.json();
    }
    setLoading(true);
    setFailure(false);
    Promise.all([get('/api/audience'), get('/api/newsletter?offset=' + offset)])
      .then(([data, subscribers]) => {
        if (!abort.signal.aborted) {
          setStats(data);
          setList(subscribers);
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailure(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [refresh, offset]);
  const queued = stats?.mail.find((x) => x.status === 'QUEUED')?._count ?? 0;
  const ready = !!stats?.smtp && !!stats.active && !failure && !busy && !loading;
  async function queue() {
    if (!ready || !review) return;
    setBusy(true);
    try {
      const r = await fetch('/api/audience', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, body, confirmed: true, expectedCount: stats.active }),
      });
      const data = await r.json();
      setNotice({
        ok: r.ok,
        text: r.ok
          ? number(data.count) + ' emails queued.'
          : data.error || 'Unable to queue this newsletter.',
      });
      if (r.ok) {
        setSubject('');
        setBody('');
      }
      reload((x) => x + 1);
    } catch {
      setNotice({ ok: false, text: 'Delivery status unknown. Check the queue before trying again.' });
    } finally {
      setBusy(false);
      setReview(false);
    }
  }
  return (
    <AdminLayout>
      <div className="max-w-[1500px] mx-auto space-y-5 text-slate-900">
        <header className={panel + ' p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4'}>
          <div>
            <div className="flex items-center gap-2 mb-2 text-emerald-700 text-xs font-bold">
              <Mail size={15} /> Reader relations
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl">Audience &amp; inbox</h1>
            <p className="text-sm text-slate-500 mt-1">
              Manage newsletter subscriptions and respond to readers.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={secondary} disabled={loading || busy} onClick={() => reload((x) => x + 1)}>
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <a
              className="inline-flex gap-2 items-center rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 font-semibold text-xs"
              href="/api/newsletter?format=csv"
              title="Latest 5,000 subscribers"
            >
              <Download size={15} />
              Export CSV
            </a>
          </div>
        </header>
        {failure && (
          <div role="alert" className="bg-rose-50 text-rose-800 p-4 rounded-xl text-sm">
            Audience data could not be refreshed. Retry before queueing email.
          </div>
        )}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {[
            { name: 'Subscribers', value: list?.total, Icon: Users, color: 'text-blue-700 bg-blue-50' },
            {
              name: 'Confirmed',
              value: stats?.active,
              Icon: MailCheck,
              color: 'text-emerald-700 bg-emerald-50',
            },
            {
              name: 'Queued emails',
              value: stats ? queued : undefined,
              Icon: Clock3,
              color: 'text-amber-700 bg-amber-50',
            },
            {
              name: 'Enquiries',
              value: stats?.enquiryCount,
              Icon: Inbox,
              color: 'text-violet-700 bg-violet-50',
            },
          ].map(({ name, value, Icon, color }) => (
            <div key={name} className={panel + ' p-4 sm:p-5'}>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] tracking-wide font-bold uppercase text-slate-500">{name}</span>
                <span className={'p-2 rounded-xl ' + color}>
                  <Icon size={17} />
                </span>
              </div>
              <div className="font-serif text-3xl mt-2 font-bold">{number(value)}</div>
            </div>
          ))}
        </div>
        <div className="grid xl:grid-cols-5 gap-5 items-start">
          <section className={panel + ' xl:col-span-3 p-5 sm:p-6 space-y-4'}>
            <h2 className="font-bold text-lg flex gap-2 items-center">
              <Send size={18} className="text-emerald-700" />
              {review ? 'Review newsletter' : 'New newsletter'}
            </h2>
            {stats && !stats.smtp && (
              <div className="flex items-start gap-2 p-3 text-xs text-amber-900 bg-amber-50 border border-amber-100 rounded-xl">
                <AlertCircle size={16} className="shrink-0" />
                Delivery is paused until SMTP and a sender address are configured.
              </div>
            )}
            {notice && (
              <p role="status" className={notice.ok ? 'text-emerald-700 text-sm' : 'text-rose-700 text-sm'}>
                {notice.text}
              </p>
            )}
            {review ? (
              <div className="space-y-4">
                <div className="border p-4 bg-slate-50 rounded-xl break-words">
                  <h3 className="font-bold">{subject}</h3>
                  <p className="whitespace-pre-wrap text-sm mt-3">{body}</p>
                </div>
                <p className="text-xs text-slate-600">An unsubscribe link is included in every email.</p>
                <div className="flex gap-2">
                  <button className={secondary} disabled={busy} onClick={() => setReview(false)}>
                    Edit
                  </button>
                  <button
                    className="bg-emerald-700 text-white rounded-xl px-4 py-2 text-sm disabled:opacity-50"
                    onClick={queue}
                    disabled={!ready}
                  >
                    {busy ? 'Queueing…' : 'Queue for ' + number(stats?.active) + ' subscribers'}
                  </button>
                </div>
              </div>
            ) : (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  setNotice(undefined);
                  setReview(true);
                }}
              >
                <label className="block font-semibold text-xs">
                  Subject
                  <input
                    required
                    maxLength={150}
                    className={field}
                    placeholder="This week in real estate"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </label>
                <label className="block font-semibold text-xs">
                  Message
                  <textarea
                    required
                    maxLength={15000}
                    className={field + ' resize-y'}
                    rows={7}
                    placeholder="Write your update for readers…"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                  />
                </label>
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <span className="flex items-center gap-1.5 text-xs text-slate-500">
                    <CheckCircle2 size={14} />
                    {number(stats?.active)} confirmed recipients
                  </span>
                  <button
                    className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-50 inline-flex gap-2 items-center"
                    disabled={!subject.trim() || !body.trim()}
                  >
                    Review newsletter <ArrowRight size={14} />
                  </button>
                </div>
              </form>
            )}
            {!!stats?.mail.length && (
              <div className="flex flex-wrap gap-2 border-t pt-3">
                {stats.mail.map((m) => (
                  <span className="text-xs bg-slate-100 rounded-full px-3 py-1" key={m.status}>
                    {m.status.toLowerCase()} · {number(m._count)}
                  </span>
                ))}
              </div>
            )}
          </section>
          <section className={panel + ' xl:col-span-2 overflow-hidden'}>
            <div className="p-5 border-b border-slate-100 flex gap-2 items-center">
              <Inbox size={19} className="text-emerald-700" />
              <h2 className="font-bold text-lg">Latest enquiries</h2>
              <span className="ml-auto text-xs text-slate-500">Latest 50</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[490px] overflow-auto">
              {stats?.enquiries.map((x) => (
                <details key={x.id} className="group p-5 text-sm break-words">
                  <summary className="flex items-center cursor-pointer gap-3 list-none">
                    <span className="flex items-center justify-center w-9 h-9 rounded-full shrink-0 text-emerald-800 font-bold bg-emerald-50">
                      {x.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate">{x.subject}</strong>
                      <span className="text-slate-500 text-xs">
                        {x.name} · {date(x.createdAt)}
                      </span>
                    </span>
                    <ChevronDown size={15} className="group-open:rotate-180" />
                  </summary>
                  <p className="whitespace-pre-wrap mt-4 text-slate-600">{x.message}</p>
                  <a href={'mailto:' + x.email} className="inline-block mt-3 text-blue-700 font-medium">
                    {x.email}
                  </a>
                </details>
              ))}
            </div>
            {!stats?.enquiries.length && (
              <div className="text-center py-16 px-5 text-slate-500 text-sm">
                <Inbox size={30} className="mx-auto text-slate-300 mb-3" />
                {failure ? 'Inbox unavailable' : loading ? 'Loading inbox…' : 'No enquiries yet'}
              </div>
            )}
          </section>
        </div>
        <section className={panel + ' overflow-hidden'}>
          <div className="p-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-lg">Subscribers</h2>
            <span className="text-xs text-slate-500">CSV export includes the latest 5,000 entries</span>
          </div>
          <div className="overflow-x-auto">
            <table className="text-left text-sm w-full">
              <thead className="text-slate-500 text-xs uppercase bg-slate-50">
                <tr>
                  {['Email', 'Status', 'Consent', 'Joined'].map((label) => (
                    <th key={label} className="px-5 py-3">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list?.subscribers.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-4">{s.email}</td>
                    <td className="px-5">
                      <span
                        className={
                          'text-[11px] font-semibold px-2 py-1 rounded-full ' +
                          (s.status === 'ACTIVE' && s.consentGiven
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-slate-100 text-slate-600')
                        }
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-5">{s.consentGiven ? 'Yes' : 'No'}</td>
                    <td className="px-5 whitespace-nowrap">{date(s.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!list?.total && (
            <p className="p-8 text-sm text-slate-500 text-center">
              {failure
                ? 'Subscriber list unavailable'
                : loading
                  ? 'Loading subscribers…'
                  : 'No subscribers yet'}
            </p>
          )}
          {!!list?.total && (
            <div className="p-4 border-t flex justify-between items-center text-xs gap-2">
              <span>
                {offset + 1}–{offset + list.subscribers.length} of {number(list.total)}
              </span>
              <div className="flex gap-2">
                <button
                  className={secondary}
                  disabled={loading || !offset}
                  onClick={() => setOffset(offset - 50)}
                >
                  Previous
                </button>
                <button
                  className={secondary}
                  disabled={loading || offset + 50 >= list.total}
                  onClick={() => setOffset(offset + 50)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}

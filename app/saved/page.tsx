import Header from '@/components/layout/Header';
import ReaderTools from '@/components/articles/ReaderTools';
import Link from 'next/link';
export default function Saved() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl p-6 space-y-5">
        <h1 className="font-serif text-3xl">Saved articles</h1>
        <ReaderTools />
        <Link className="text-emerald-800 block" href="/articles">
          Browse all articles →
        </Link>
      </main>
    </>
  );
}

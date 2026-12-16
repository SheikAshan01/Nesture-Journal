export function getSiteUrl(): string {
  const prodHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : '';
  const raw =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    prodHost ||
    'https://nesture-journalvercelapp.vercel.app';

  return raw.replace(/\/+$/, '');
}

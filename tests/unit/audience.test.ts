import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/audience/route';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  count: vi.fn(),
  findMany: vi.fn(),
  createMany: vi.fn(),
}));
vi.mock('@/lib/security/api-helpers', () => ({ requireApiAuth: mocks.auth }));
vi.mock('@/lib/seo/site-url', () => ({ getSiteUrl: () => 'https://example.org' }));
vi.mock('@/lib/db', () => ({
  default: {
    $transaction: (run: (tx: unknown) => unknown) =>
      run({
        newsletterSubscriber: { count: mocks.count, findMany: mocks.findMany },
        mailJob: { createMany: mocks.createMany },
      }),
  },
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({});
  vi.stubEnv('SMTP_URL', 'smtp://example.org');
  vi.stubEnv('MAIL_FROM', 'example@example.org');
});
afterEach(() => vi.unstubAllEnvs());

function submit(overrides: Record<string, unknown> = {}) {
  return POST(
    new Request('http://localhost/api/audience', {
      method: 'POST',
      body: JSON.stringify({
        subject: 'Daily report',
        body: 'Property updates',
        expectedCount: 1,
        confirmed: true,
        ...overrides,
      }),
    }),
  );
}
it('requires audience administration permission before accessing subscribers', async () => {
  mocks.auth.mockResolvedValue({ errorResponse: new Response(null, { status: 403 }) });
  expect((await submit()).status).toBe(403);
  expect(mocks.auth).toHaveBeenCalledWith({ permission: 'settings:manage' });
  expect(mocks.count).not.toHaveBeenCalled();
});
it('requires a human confirmation and a single line subject', async () => {
  expect((await submit({ confirmed: false })).status).toBe(400);
  expect((await submit({ subject: 'News\nBCC: elsewhere' })).status).toBe(400);
  expect(mocks.createMany).not.toHaveBeenCalled();
});
it('does not enqueue when delivery is disabled or the count has changed', async () => {
  mocks.count.mockResolvedValue(2);
  expect((await submit()).status).toBe(409);
  vi.stubEnv('SMTP_URL', '');
  expect((await submit({ expectedCount: 2 })).status).toBe(409);
  expect(mocks.createMany).not.toHaveBeenCalled();
});
it('queues an individual unsubscribe link for consenting active subscribers', async () => {
  mocks.count.mockResolvedValue(1);
  mocks.findMany
    .mockResolvedValueOnce([{ id: 'a', email: 'a@example.org', token: 'qa-only' }])
    .mockResolvedValueOnce([]);
  expect(await (await submit()).json()).toEqual({ count: 1 });
  expect(mocks.findMany.mock.calls[0][0].where).toMatchObject({ status: 'ACTIVE', consentGiven: true });
  expect(mocks.findMany.mock.calls[1][0].where.id.gt).toBe('a');
  expect(mocks.createMany.mock.calls[0][0].data[0].body).toContain('/newsletter?action=unsubscribe#qa-only');
});

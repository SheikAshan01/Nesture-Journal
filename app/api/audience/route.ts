import prisma from '@/lib/db';
import { requireApiAuth } from '@/lib/security/api-helpers';
import { getSiteUrl } from '@/lib/seo/site-url';
import { z } from 'zod';
export async function GET() {
  const auth = await requireApiAuth({ permission: 'settings:manage' });
  if (auth.errorResponse) return auth.errorResponse;
  const [enquiries, mail, active, enquiryCount] = await Promise.all([
    prisma.enquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
    prisma.mailJob.groupBy({ by: ['status'], _count: true }),
    prisma.newsletterSubscriber.count({ where: { status: 'ACTIVE', consentGiven: true } }),
    prisma.enquiry.count(),
  ]);
  return Response.json(
    { enquiries, mail, active, enquiryCount, smtp: !!(process.env.SMTP_URL && process.env.MAIL_FROM) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
export async function POST(req: Request) {
  const auth = await requireApiAuth({ permission: 'settings:manage' });
  if (auth.errorResponse) return auth.errorResponse;
  const parsed = z
    .object({
      subject: z
        .string()
        .trim()
        .min(1)
        .max(150)
        .regex(/^[^\r\n]+$/),
      body: z.string().trim().min(1).max(15000),
      confirmed: z.literal(true),
      expectedCount: z.number().int().positive(),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Check subject and body.' }, { status: 400 });
  if (!process.env.SMTP_URL || !process.env.MAIL_FROM)
    return Response.json({ error: 'Set up email delivery first.' }, { status: 409 });
  const { subject, body } = parsed.data;
  const count = await prisma.$transaction(
    async (tx) => {
      const recipientCount = await tx.newsletterSubscriber.count({
        where: { status: 'ACTIVE', consentGiven: true },
      });
      if (recipientCount !== parsed.data.expectedCount) return null;
      let cursor: string | undefined,
        total = 0;
      for (;;) {
        const users = await tx.newsletterSubscriber.findMany({
          where: { status: 'ACTIVE', consentGiven: true, id: { gt: cursor } },
          orderBy: { id: 'asc' },
          take: 250,
          select: { id: true, email: true, token: true },
        });
        if (!users.length) break;
        await tx.mailJob.createMany({
          data: users.map((u) => ({
            subject,
            recipient: u.email,
            kind: 'CAMPAIGN',
            body: body + '\n\nUnsubscribe at ' + getSiteUrl() + '/newsletter?action=unsubscribe#' + u.token,
          })),
        });
        total += users.length;
        cursor = users[users.length - 1].id;
      }
      return total;
    },
    { timeout: 30000, isolationLevel: 'RepeatableRead' },
  );
  if (count === null)
    return Response.json(
      { error: 'The subscriber list changed. Review the new count before queueing.' },
      { status: 409 },
    );
  return Response.json({ count });
}

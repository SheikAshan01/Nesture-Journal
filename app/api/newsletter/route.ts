import { getSiteUrl } from '@/lib/seo/site-url';
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import prisma from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { escapeCsvCell } from '@/lib/security/sanitize';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const SubscribeSchema = z.object({
  email: z.string().trim().email().max(254),
});

export async function GET(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: 'settings:manage' });
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const format = searchParams.get('format');

    const subscribers = await prisma.newsletterSubscriber.findMany({
      select: { id: true, email: true, status: true, consentGiven: true, createdAt: true },
      take: format === 'csv' ? 5000 : 50,
      skip: Math.max(0, Math.min(100000, Number.parseInt(searchParams.get('offset') || '0') || 0)),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    if (format === 'csv') {
      const csvHeader = 'Email,Status,ConsentGiven,CreatedAt\n';
      const csvRows = subscribers
        .map((s) =>
          [
            escapeCsvCell(s.email),
            escapeCsvCell(s.status),
            escapeCsvCell(s.consentGiven),
            escapeCsvCell(s.createdAt.toISOString()),
          ].join(','),
        )
        .join('\n');

      return new NextResponse(csvHeader + csvRows, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="subscribers.csv"',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, no-store',
        },
      });
    }

    return NextResponse.json(
      { subscribers, total: await prisma.newsletterSubscriber.count() },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    console.error('Newsletter get error:', error);
    return safeServerError('Failed to retrieve subscribers');
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`newsletter:${ip}`, 10, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many subscription attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = SubscribeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    const cleanEmail = parsed.data.email.toLowerCase();
    await prisma.$transaction(async (tx) => {
      const token = crypto.randomBytes(32).toString('hex');
      const data = {
        token,
        consentGiven: false,
        status: 'PENDING',
        confirmUntil: new Date(Date.now() + 86400000),
      };
      const existing = await tx.newsletterSubscriber.findUnique({ where: { email: cleanEmail } });
      if (
        existing?.status === 'ACTIVE' ||
        (existing?.confirmUntil && +existing.confirmUntil > Date.now() + 86100000)
      )
        return;
      await tx.newsletterSubscriber.upsert({
        where: { email: cleanEmail },
        create: { email: cleanEmail, ...data },
        update: data,
      });
      await tx.mailJob.create({
        data: {
          recipient: cleanEmail,
          subject: 'Confirm Nesture Journal subscription',
          kind: 'CONFIRM',
          body:
            'Confirm your subscription within 24 hours. Ignore this email if you did not request it.\n' +
            getSiteUrl() +
            '/newsletter?action=confirm#' +
            token,
        },
      });
    });
    return NextResponse.json({ success: true, message: 'Check your email to confirm.' });
  } catch {
    return safeServerError('Unable to process subscription');
  }
}

export async function PATCH(req: NextRequest) {
  const parsed = z
    .object({ action: z.enum(['confirm', 'unsubscribe']), token: z.string().min(24).max(160) })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid link' }, { status: 400 });
  const { action, token } = parsed.data;
  const confirm = action === 'confirm';
  const changed = await prisma.$transaction(async (tx) => {
    const user = await tx.newsletterSubscriber.findUnique({ where: { token } });
    if (!user) return false;
    const next = crypto.randomBytes(32).toString('hex');
    const updated = await tx.newsletterSubscriber.updateMany({
      where: {
        token,
        status: confirm ? 'PENDING' : 'ACTIVE',
        ...(confirm ? { confirmUntil: { gt: new Date() } } : {}),
      },
      data: {
        status: confirm ? 'ACTIVE' : 'UNSUBSCRIBED',
        consentGiven: confirm,
        confirmUntil: null,
        token: next,
      },
    });
    if (updated.count && confirm)
      await tx.mailJob.create({
        data: {
          recipient: user.email,
          subject: 'Welcome to Nesture Journal',
          kind: 'WELCOME',
          body:
            'Thank you for subscribing.\nUnsubscribe at ' +
            getSiteUrl() +
            '/newsletter?action=unsubscribe#' +
            next,
        },
      });
    return !!updated.count;
  });
  return NextResponse.json(
    {
      message: changed
        ? confirm
          ? 'Subscription confirmed.'
          : 'You have unsubscribed.'
        : 'Invalid or expired link.',
    },
    { status: changed ? 200 : 400 },
  );
}

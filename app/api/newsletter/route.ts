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
      orderBy: { createdAt: 'desc' },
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
          ].join(',')
        )
        .join('\n');

      return new NextResponse(csvHeader + csvRows, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="subscribers.csv"',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    return NextResponse.json({ subscribers, total: subscribers.length });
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
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = SubscribeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const cleanEmail = parsed.data.email.toLowerCase();
    const existing = await prisma.newsletterSubscriber.findUnique({
      where: { email: cleanEmail },
    });

    if (existing) {
      if (existing.status === 'UNSUBSCRIBED') {
        await prisma.newsletterSubscriber.update({
          where: { email: cleanEmail },
          data: { status: 'ACTIVE' },
        });
        return NextResponse.json({
          success: true,
          message: 'Welcome back! Your newsletter subscription has been reactivated.',
        });
      }
      return NextResponse.json({
        success: true,
        message: 'You are already subscribed to Nesture Journal updates.',
      });
    }

    const token = crypto.randomBytes(24).toString('hex');
    await prisma.newsletterSubscriber.create({
      data: {
        email: cleanEmail,
        token,
        status: 'ACTIVE',
        consentGiven: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Thank you for subscribing to Nesture Journal market insights!',
    });
  } catch (error) {
    console.error('Newsletter subscribe error:', error);
    return safeServerError('Failed to process subscription');
  }
}

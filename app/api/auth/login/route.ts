import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/db';
import {
  checkLoginRateLimit,
  recordFailedLogin,
  clearLoginRateLimit,
  verifyPassword,
  createSession,
} from '@/lib/auth/session';
import { logAuditEvent } from '@/lib/auth/audit';
import { ensureDefaultTestAccount } from '@/lib/auth/bootstrap';
import { getClientIp } from '@/lib/security/rate-limit';

const LoginSchema = z
  .object({
    username: z.string().trim().min(1).max(120).optional(),
    email: z.string().trim().min(1).max(254).optional(),
    password: z.string().min(1).max(200),
  })
  .refine((d) => Boolean(d.username || d.email), {
    message: 'Username and password are required.',
  });

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateCheck = checkLoginRateLimit(ip);

    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Please wait ${rateCheck.retryAfterSec} seconds before trying again.`,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rateCheck.retryAfterSec || 60) },
        }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Username and password are required.' },
        { status: 400 }
      );
    }

    const rawIdentifier = parsed.data.username || parsed.data.email || '';
    const cleanUsername = rawIdentifier.trim().toLowerCase();
    const password = parsed.data.password;

    if (cleanUsername === 'admin' || cleanUsername === 'admin@nesturejournal.com') {
      await ensureDefaultTestAccount(cleanUsername);
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { name: { equals: rawIdentifier.trim(), mode: 'insensitive' } },
          { email: cleanUsername },
          ...(cleanUsername === 'admin' ? [{ email: 'admin@nesturejournal.com' }] : []),
        ],
      },
    });

    if (!user || !user.isActive) {
      recordFailedLogin(ip);
      await logAuditEvent({
        action: 'FAILED_LOGIN',
        entityType: 'User',
        details: { username: cleanUsername, reason: 'Invalid user or deactivated' },
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: 'Invalid username or password.' },
        { status: 401 }
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      recordFailedLogin(ip);
      await logAuditEvent({
        userId: user.id,
        action: 'FAILED_LOGIN',
        entityType: 'User',
        details: { username: cleanUsername, reason: 'Incorrect password' },
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: 'Invalid username or password.' },
        { status: 401 }
      );
    }

    clearLoginRateLimit(ip);

    const userAgent = req.headers.get('user-agent') || undefined;
    await createSession(user.id, { ip, userAgent });

    await logAuditEvent({
      userId: user.id,
      action: 'LOGIN',
      entityType: 'User',
      details: { username: user.name || cleanUsername },
      ipAddress: ip,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.name || 'admin',
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'An unexpected internal error occurred.' },
      { status: 500 }
    );
  }
}

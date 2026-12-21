import { TOTP } from 'otpauth';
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
import { getClientIp } from '@/lib/security/rate-limit';

const LoginSchema = z
  .object({
    username: z.string().trim().min(1).max(120).optional(),
    email: z.string().trim().min(1).max(254).optional(),
    code: z.string().trim().max(6).optional(),
    password: z.string().min(1).max(200),
  })
  .refine((d) => Boolean(d.username || d.email), {
    message: 'Username and password are required.',
  });

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateCheck = checkLoginRateLimit(ip);

    const failures = await prisma.auditLog.count({
      where: { action: 'FAILED_LOGIN', ipAddress: ip, createdAt: { gt: new Date(Date.now() - 900000) } },
    });
    if (!rateCheck.allowed || failures >= 10) {
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Please wait ${rateCheck.retryAfterSec || 60} seconds before trying again.`,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rateCheck.retryAfterSec || 60) },
        },
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Username and password are required.' }, { status: 400 });
    }

    const rawIdentifier = parsed.data.username || parsed.data.email || '';
    const cleanUsername = rawIdentifier.trim().toLowerCase();
    const password = parsed.data.password;

    const email = cleanUsername === 'admin' ? 'admin@nesturejournal.com' : cleanUsername;
    const candidates = await prisma.user.findMany({
      where: email.includes('@') ? {email:{equals:email,mode:'insensitive'}} :
        {name:{equals:rawIdentifier.trim(),mode:'insensitive'}},
      take:2,
    });
    const user = candidates.length === 1 ? candidates[0] : null;

    if (!user || !user.isActive) {
      recordFailedLogin(ip);
      await logAuditEvent({
        action: 'FAILED_LOGIN',
        entityType: 'User',
        details: { username: cleanUsername, reason: 'Invalid user or deactivated' },
        ipAddress: ip,
      });
      return NextResponse.json({ error: 'Invalid username or password.' }, { status: 401 });
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    const secret = process.env.ADMIN_TOTP_SECRET;
    let mfaValid = !secret;
    if (isValid && secret && /^\d{6}$/.test(parsed.data.code || '')) {
      const now = Date.now();
      const delta = new TOTP({ secret }).validate({ token: parsed.data.code!, timestamp: now, window: 1 });
      if (delta !== null) {
        const step = Math.floor(now / 30000) + delta;
        const used = await prisma.auditLog.createMany({
          data: [
            { id: 'otp-' + user.id + '-' + step, userId: user.id, action: 'MFA_USED', entityType: 'User' },
          ],
          skipDuplicates: true,
        });
        mfaValid = used.count === 1;
      }
    }
    if (!isValid || !mfaValid) {
      recordFailedLogin(ip);
      await logAuditEvent({
        userId: user.id,
        action: 'FAILED_LOGIN',
        entityType: 'User',
        details: { username: cleanUsername, reason: 'Invalid sign-in credentials' },
        ipAddress: ip,
      });
      return NextResponse.json({ error: 'Invalid username or password.' }, { status: 401 });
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
    return NextResponse.json({ error: 'An unexpected internal error occurred.' }, { status: 500 });
  }
}

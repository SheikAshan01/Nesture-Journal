import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';

const digest = (token: string) => crypto.createHash('sha256').update(token).digest('hex');
const SESSION_COOKIE_NAME = 'nj_session_token';
const SESSION_EXPIRY_DAYS = 7;

// In-memory rate limiting map for login attempts: ip -> { count, firstAttempt }
const loginAttempts = new Map<string, { count: number; firstAttempt: number }>();
const MAX_LOGIN_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_TRACKED_IPS = 10000;

function normalizeIp(ip: string): string {
  const first = (ip || '127.0.0.1').split(',')[0]?.trim();
  return (first || '127.0.0.1').slice(0, 64);
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; remainingAttempts: number; retryAfterSec?: number } {
  const cleanIp = normalizeIp(ip);
  const now = Date.now();
  const entry = loginAttempts.get(cleanIp);

  if (!entry) {
    return { allowed: true, remainingAttempts: MAX_LOGIN_ATTEMPTS };
  }

  if (now - entry.firstAttempt > RATE_LIMIT_WINDOW_MS) {
    loginAttempts.delete(cleanIp);
    return { allowed: true, remainingAttempts: MAX_LOGIN_ATTEMPTS };
  }

  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    const retryAfterSec = Math.ceil((entry.firstAttempt + RATE_LIMIT_WINDOW_MS - now) / 1000);
    return { allowed: false, remainingAttempts: 0, retryAfterSec };
  }

  return { allowed: true, remainingAttempts: MAX_LOGIN_ATTEMPTS - entry.count };
}

export function recordFailedLogin(ip: string) {
  const cleanIp = normalizeIp(ip);
  const now = Date.now();

  if (loginAttempts.size > MAX_TRACKED_IPS) {
    for (const [key, val] of loginAttempts.entries()) {
      if (now - val.firstAttempt > RATE_LIMIT_WINDOW_MS) {
        loginAttempts.delete(key);
      }
    }
  }

  const entry = loginAttempts.get(cleanIp);
  if (!entry || now - entry.firstAttempt > RATE_LIMIT_WINDOW_MS) {
    loginAttempts.set(cleanIp, { count: 1, firstAttempt: now });
  } else {
    entry.count += 1;
  }
}

export function clearLoginRateLimit(ip: string) {
  loginAttempts.delete(normalizeIp(ip));
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function createSession(userId: string, reqHeaders?: { ip?: string; userAgent?: string }) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS);

  const session = await prisma.session.create({
    data: {
      userId,
      token: digest(token),
      expiresAt,
      ipAddress: reqHeaders?.ip || null,
      userAgent: reqHeaders?.userAgent || null,
    },
    include: {
      user: {
        include: {
          role: {
            include: {
              permissions: {
                include: { permission: true },
              },
            },
          },
        },
      },
    },
  });

  // Set HTTP-only cookie (only mark secure on HTTPS / Vercel so local http://localhost:3000 works)
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.VERCEL === '1' || process.env.HTTPS === 'true',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });

  return session;
}

export async function getCurrentUser() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token || !/^[a-f0-9]{64}$/i.test(token)) return null;

    const session = await prisma.session.findUnique({
      where: { token: digest(token) },
      include: {
        user: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
            author: true,
          },
        },
      },
    });

    if (!session) return null;

    if (new Date() > session.expiresAt) {
      // Session expired
      await prisma.session.delete({ where: { token: digest(token) } }).catch(() => {});
      return null;
    }

    if (!session.user.isActive) {
      return null;
    }

    return session.user;
  } catch (error) {
    console.error('Error fetching current user:', error);
    return null;
  }
}

export async function destroySession() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      await prisma.session.deleteMany({ where: { token: digest(token) } }).catch(() => {});
      cookieStore.delete(SESSION_COOKIE_NAME);
    }
  } catch (error) {
    console.error('Error destroying session:', error);
  }
}

export async function revokeOtherUserSessions(userId: string) {
  try {
    const cookieStore = await cookies();
    const currentToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    await prisma.session.deleteMany({
      where: {
        userId,
        ...(currentToken ? { token: { not: digest(currentToken) } } : {}),
      },
    });
  } catch (error) {
    console.error('Error revoking other sessions:', error);
  }
}

export function hasPermission(user: any, _permissionName?: string): boolean {
  if (!user) return false;
  return user.isActive !== false;
}

export function hasAnyRole(user: any, _roleNames?: string[]): boolean {
  if (!user) return false;
  return user.isActive !== false;
}

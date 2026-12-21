import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getCurrentUser,
  verifyPassword,
  hashPassword,
  revokeOtherUserSessions,
} from '@/lib/auth/session';
import prisma from '@/lib/db';
import { getClientIp } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const PasswordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(12).refine(value=>Buffer.byteLength(value)<=72),
  confirmPassword: z.string().min(12).refine(value=>Buffer.byteLength(value)<=72),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = PasswordChangeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Current password and a valid new password (12+ characters, at most 72 bytes) are required.' },
        { status: 400 }
      );
    }

    const { currentPassword, newPassword, confirmPassword } = parsed.data;

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: 'New password and confirmation do not match.' },
        { status: 400 }
      );
    }

    const isCurrentValid = await verifyPassword(currentPassword, user.passwordHash);
    if (!isCurrentValid) {
      return NextResponse.json(
        { error: 'Incorrect current password. Please try again.' },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    });

    await revokeOtherUserSessions(user.id);

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'PASSWORD_CHANGE',
        entityType: 'USER',
        entityId: user.id,
        details: 'Password successfully changed via Security Settings.',
        ipAddress: getClientIp(req),
      },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: 'Your password has been changed securely.',
    });
  } catch (err) {
    console.error('Password change error:', err);
    return NextResponse.json({ error: 'Failed to change password.' }, { status: 500 });
  }
}

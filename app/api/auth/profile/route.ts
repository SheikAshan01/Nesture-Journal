import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import prisma from '@/lib/db';
import { validateExternalHttpUrl } from '@/lib/security/ssrf';
import { sanitizePlainText } from '@/lib/security/sanitize';
import { getClientIp } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const ProfileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254).optional(),
  avatar: z.string().trim().max(2048).nullable().optional(),
  roleTitle: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(1000).optional(),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.name || 'admin',
        name: user.name,
        email: user.email,
        avatar: user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&h=160&q=80',
        author: user.author,
      },
    });
  } catch (err) {
    console.error('Error in profile GET:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = ProfileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid name is required.' }, { status: 400 });
    }

    const cleanName = sanitizePlainText(parsed.data.name, 120);
    const cleanEmail = (parsed.data.email || user.email).toLowerCase();
    let cleanAvatar: string | null = null;

    if (parsed.data.avatar) {
      const check = validateExternalHttpUrl(parsed.data.avatar, { allowRelativePath: true });
      if (!check.valid) {
        return NextResponse.json({ error: `Invalid avatar URL: ${check.reason}` }, { status: 400 });
      }
      cleanAvatar = check.url!;
    }

    if (cleanEmail !== user.email) {
      const existing = await prisma.user.findUnique({ where: { email: cleanEmail }, select: { id: true } });
      if (existing && existing.id !== user.id) {
        return NextResponse.json({ error: 'Email address already in use by another user.' }, { status: 400 });
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: cleanName,
        email: cleanEmail,
        avatar: cleanAvatar,
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
      },
    });

    if (user.author) {
      await prisma.author.update({
        where: { id: user.author.id },
        data: {
          name: cleanName,
          avatar: cleanAvatar || user.author.avatar,
          roleTitle: parsed.data.roleTitle ? sanitizePlainText(parsed.data.roleTitle, 120) : user.author.roleTitle,
          bio: parsed.data.bio ? sanitizePlainText(parsed.data.bio, 1000) : user.author.bio,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'PROFILE_UPDATE',
        entityType: 'USER',
        entityId: user.id,
        details: JSON.stringify({ name: cleanName, email: cleanEmail, hasAvatar: !!cleanAvatar }),
        ipAddress: getClientIp(req),
      },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: 'Profile details and avatar updated successfully.',
      user: {
        id: updatedUser.id,
        username: updatedUser.name || 'admin',
        name: updatedUser.name,
        email: updatedUser.email,
        avatar: updatedUser.avatar,
      },
    });
  } catch (err) {
    console.error('Error in profile PUT:', err);
    return NextResponse.json({ error: 'Failed to update profile.' }, { status: 500 });
  }
}

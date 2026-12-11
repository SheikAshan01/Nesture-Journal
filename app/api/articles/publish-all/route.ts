import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/auth/audit';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { getClientIp } from '@/lib/security/rate-limit';

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: 'article:publish' });
    if (auth.errorResponse) return auth.errorResponse;

    let categorySlug = '';
    try {
      const body = await req.json();
      categorySlug = typeof body?.categorySlug === 'string' ? body.categorySlug.trim().slice(0, 120) : '';
    } catch {}

    const where: any = {
      isDeleted: false,
      status: { not: 'PUBLISHED' },
    };

    if (categorySlug) {
      where.category = { slug: categorySlug };
    }

    const now = new Date();
    const result = await prisma.article.updateMany({
      where,
      data: {
        status: 'PUBLISHED',
        editorialReadiness: 'PUBLISHED',
        publicationDate: now,
      },
    });

    await logAuditEvent({
      userId: auth.user.id,
      action: 'ARTICLE_PUBLISH_ALL',
      entityType: 'Article',
      entityId: 'BULK',
      details: { count: result.count, categorySlug: categorySlug || 'ALL' },
      ipAddress: getClientIp(req),
    });

    try {
      revalidatePath('/', 'layout');
      revalidatePath('/articles');
    } catch (e) {
      console.warn('Revalidation notice:', e);
    }

    return NextResponse.json({
      success: true,
      count: result.count,
      message: `${result.count} unpublished article(s) published live.`,
    });
  } catch (error) {
    console.error('Publish all error:', error);
    return safeServerError('Failed to publish all articles');
  }
}

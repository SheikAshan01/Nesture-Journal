import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { logAuditEvent } from '@/lib/auth/audit';
import { getClientIp } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const TrashActionSchema = z.object({
  articleId: z.string().trim().min(1).max(100),
  action: z.enum(['restore', 'soft_delete']),
});

export async function GET() {
  try {
    const auth = await requireApiAuth({ permission: ['article:edit', 'article:delete'] });
    if (auth.errorResponse) return auth.errorResponse;

    const deletedArticles = await prisma.article.findMany({
      where: { isDeleted: true },
      include: {
        category: true,
        author: true,
      },
      orderBy: { updatedDate: 'desc' },
    });

    return NextResponse.json({ articles: deletedArticles });
  } catch (error) {
    console.error('Error fetching trashed articles:', error);
    return safeServerError('Failed to fetch trashed articles.');
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: 'article:delete' });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json().catch(() => null);
    const parsed = TrashActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid articleId and action are required.' }, { status: 400 });
    }

    const { articleId, action } = parsed.data;

    if (action === 'restore') {
      const restored = await prisma.article.update({
        where: { id: articleId },
        data: { isDeleted: false, status:'DRAFT', editorialReadiness:'NEEDS_EDITORIAL_REVIEW', publicationDate:null },
      });
      await logAuditEvent({
        userId: auth.user.id,
        action: 'ARTICLE_RESTORE',
        entityType: 'Article',
        entityId: articleId,
        ipAddress: getClientIp(request),
      });
      return NextResponse.json({ success: true, article: restored });
    }

    const trashed = await prisma.article.update({
      where: { id: articleId },
      data: { isDeleted: true, status:'DRAFT', editorialReadiness:'NEEDS_EDITORIAL_REVIEW', publicationDate:null },
    });
    await logAuditEvent({
      userId: auth.user.id,
      action: 'ARTICLE_SOFT_DELETE',
      entityType: 'Article',
      entityId: articleId,
      ipAddress: getClientIp(request),
    });
    return NextResponse.json({ success: true, article: trashed });
  } catch (error) {
    console.error('Error in article trash action:', error);
    return safeServerError('Operation failed.');
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: 'article:delete' });
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const articleId = searchParams.get('id');
    const emptyAll = searchParams.get('emptyAll');

    if (emptyAll === 'true') {
      const result = await prisma.article.deleteMany({
        where: { isDeleted: true },
      });
      await logAuditEvent({
        userId: auth.user.id,
        action: 'ARTICLE_TRASH_PURGE_ALL',
        entityType: 'Article',
        entityId: 'TRASH',
        details: { deletedCount: result.count },
        ipAddress: getClientIp(request),
      });
      return NextResponse.json({ success: true, message: 'All deleted articles permanently purged.' });
    }

    if (!articleId) {
      return NextResponse.json({ error: 'Article ID required.' }, { status: 400 });
    }

    await prisma.article.delete({
      where: { id: articleId, isDeleted:true },
    });
    await logAuditEvent({
      userId: auth.user.id,
      action: 'ARTICLE_PERMANENT_DELETE',
      entityType: 'Article',
      entityId: articleId,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ success: true, message: 'Article permanently deleted.' });
  } catch (error) {
    console.error('Error permanently deleting article:', error);
    return safeServerError('Permanent deletion failed.');
  }
}

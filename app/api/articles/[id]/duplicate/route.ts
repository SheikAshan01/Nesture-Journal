import {checkSavedDraft} from '@/lib/draft-checks';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/auth/audit';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { sanitizeEditorialHtml } from '@/lib/security/sanitize';
import { getClientIp } from '@/lib/security/rate-limit';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiAuth({ permission: 'article:create' });
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const source = await prisma.article.findUnique({
      where: { id },
      include: { tags: true },
    });

    if (!source) {
      return NextResponse.json({ error: 'Source article not found' }, { status: 404 });
    }

    const newTitle = `${source.title} (Copy)`;
    const newSlug = `${source.slug}-copy-${Date.now().toString().slice(-4)}`;

    const duplicate = await prisma.article.create({
      data: {
        title: newTitle,
        slug: newSlug,
        shortDescription: source.shortDescription,
        content: sanitizeEditorialHtml(source.content),
        featuredImage: source.featuredImage,
        imageAlt: source.imageAlt,
        categoryId: source.categoryId,
        subcategoryId: source.subcategoryId,
        authorId: source.authorId,
        status: 'DRAFT',
        readingTime: source.readingTime,
        seoTitle: newTitle,
        seoDescription: source.seoDescription,
        isFeatured: false,
        isTrending: false,
        isBreaking: false,
      },
    });

    for (const at of source.tags) {
      await prisma.articleTag.create({
        data: {
          articleId: duplicate.id,
          tagId: at.tagId,
        },
      }).catch(() => {});
    }

    await checkSavedDraft(duplicate);
    await logAuditEvent({
      userId: auth.user.id,
      action: 'ARTICLE_DUPLICATE',
      entityType: 'Article',
      entityId: duplicate.id,
      details: { originalId: id, newSlug },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ success: true, article: duplicate });
  } catch (error) {
    console.error('Duplicate article error:', error);
    return safeServerError('Failed to duplicate article');
  }
}

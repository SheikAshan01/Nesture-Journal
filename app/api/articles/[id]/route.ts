import {publicationTime} from '@/lib/editorial';
import { guardPublication, PublicationHold } from '@/lib/draft-checks';
import {checkSavedDraft} from '@/lib/draft-checks';
import {validEditorialInput} from '@/lib/editorial';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import prisma from '@/lib/db';
import { getCurrentUser, hasPermission } from '@/lib/auth/session';
import { calculateReadingTime } from '@/lib/content-engine/rule-engine';
import { logAuditEvent } from '@/lib/auth/audit';
import { sanitizeEditorialHtml } from '@/lib/security/sanitize';
import { validateExternalHttpUrl } from '@/lib/security/ssrf';
import { safeServerError } from '@/lib/security/api-helpers';
import { getClientIp } from '@/lib/security/rate-limit';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const article = await prisma.article.findFirst({
      where: {
        OR: [{ id }, { slug: id }],
      },
      include: {
        category: true,
        subcategory: true,
        author: true,
        tags: { include: { tag: true } },
        images: true,
        scheduledPost: true,
      },
    });

    if (!article) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    if (article.isDeleted || article.status !== 'PUBLISHED') {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    return NextResponse.json({ article },{headers:{'Cache-Control':'private, no-store'}});
  } catch (error) {
    console.error('Fetch article by id error:', error);
    return safeServerError('Failed to retrieve article');
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasPermission(user, 'article:edit')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    if (body.sourceUrl) {
      const srcCheck = validateExternalHttpUrl(String(body.sourceUrl));
      if (!srcCheck.valid) {
        return NextResponse.json({ error: `Invalid sourceUrl: ${srcCheck.reason}` }, { status: 400 });
      }
    }
    if (body.featuredImage) {
      const imgCheck = validateExternalHttpUrl(String(body.featuredImage), { allowRelativePath: true });
      if (!imgCheck.valid) {
        return NextResponse.json({ error: `Invalid featuredImage URL: ${imgCheck.reason}` }, { status: 400 });
      }
    }
    if (body.canonicalUrl) {
      const canonCheck = validateExternalHttpUrl(String(body.canonicalUrl), { allowRelativePath: true });
      if (!canonCheck.valid) {
        return NextResponse.json({ error: `Invalid canonicalUrl: ${canonCheck.reason}` }, { status: 400 });
      }
    }

    const existing = await prisma.article.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    if (!validEditorialInput(body.status,body.originalLanguage,body.scheduledFor) ||
        (['PUBLISHED','SCHEDULED'].includes(body.status) && (existing.isDeleted || existing.relevanceStatus === 'IRRELEVANT')))
      return NextResponse.json({error:'Check eligibility, language and future publish time'},{status:400});
    const schedule = body.status==='SCHEDULED' ? {scheduledFor:new Date(body.scheduledFor),status:'PENDING'} : null;
    const sanitizedContent =
      body.content !== undefined ? sanitizeEditorialHtml(String(body.content)) : existing.content;
    const readingTime = body.content !== undefined ? calculateReadingTime(sanitizedContent) : existing.readingTime;

    const publishing=(body.status || existing.status)==='PUBLISHED';
    const publicationDate=publishing ? publicationTime(body.publicationDate,existing.publicationDate) : null;
    if(publishing && !publicationDate)return NextResponse.json({error:'Choose a valid publication date or schedule for later.'},{status:400});
    if(body.expectedVersion && new Date(body.expectedVersion).getTime()!==existing.updatedDate.getTime())
      return NextResponse.json({error:'This article changed since you opened it. Reload before saving.'},{status:409});
    const updated = await prisma.$transaction(async (tx) => {
      const revision = JSON.stringify({title:existing.title,content:existing.content,shortDescription:existing.shortDescription,originalLanguage:existing.originalLanguage});
      if (body.title !== existing.title || body.content !== existing.content || body.shortDescription !== existing.shortDescription || body.originalLanguage !== existing.originalLanguage) {
        await tx.$executeRaw`INSERT INTO "ArticleRevision" (id,"articleId",snapshot) VALUES (${crypto.randomUUID()},${id},${revision}::jsonb)`;
      }
      const saved = await tx.article.update({
        where: { id, updatedDate: existing.updatedDate },
        data: {
          title: body.title !== undefined ? body.title : existing.title,
          slug: body.slug !== undefined && body.slug !== existing.slug ? body.slug : existing.slug,
          shortDescription: body.shortDescription !== undefined ? body.shortDescription : existing.shortDescription,
          content: sanitizedContent,
          featuredImage: body.featuredImage !== undefined ? body.featuredImage : existing.featuredImage,
          imageAlt: body.imageAlt !== undefined ? body.imageAlt : existing.imageAlt,
          imageAttribution: body.imageAttribution !== undefined ? body.imageAttribution : existing.imageAttribution,
          imageRightsStatus: body.imageRightsStatus !== undefined ? body.imageRightsStatus : existing.imageRightsStatus,
          imageStatus:
            body.imageStatus !== undefined
              ? body.imageStatus
              : body.featuredImage !== undefined
              ? body.featuredImage
                ? 'APPROVED_ORIGINAL'
                : 'PLACEHOLDER'
              : existing.imageStatus,
          categoryId: body.categoryId || existing.categoryId,
          subcategoryId: body.subcategoryId !== undefined ? body.subcategoryId : existing.subcategoryId,
          countryCode:
            body.countryCode !== undefined
              ? (body.countryCode || 'IN').toString().trim().toUpperCase()
              : existing.countryCode,
          continent:
            body.continent !== undefined
              ? body.continent
              : body.countryCode !== undefined
              ? (body.countryCode || 'IN').toString().trim().toUpperCase() === 'IN'
                ? 'Asia'
                : existing.continent || 'Global'
              : existing.continent,
          stateName: body.stateName !== undefined ? (body.stateName ? body.stateName.toString().trim() : null) : existing.stateName,
          districtName: body.districtName !== undefined ? (body.districtName ? body.districtName.toString().trim() : null) : existing.districtName,
          editorialReadiness: body.status==='PUBLISHED' ? 'PUBLISHED' : 'NEEDS_EDITORIAL_REVIEW',
          originalLanguage:body.originalLanguage,
          scheduledPost:schedule ? {upsert:{create:schedule,update:schedule}} : body.status && existing.status==='SCHEDULED' ? {delete:true} : undefined,
          status: body.status || existing.status,
          readingTime,
          publicationDate,
          isFeatured: body.isFeatured !== undefined ? Boolean(body.isFeatured) : existing.isFeatured,
          isTrending: body.isTrending !== undefined ? Boolean(body.isTrending) : existing.isTrending,
          isBreaking: body.isBreaking !== undefined ? Boolean(body.isBreaking) : existing.isBreaking,
          seoTitle: body.seoTitle !== undefined ? body.seoTitle : existing.seoTitle,
          seoDescription: body.seoDescription !== undefined ? body.seoDescription : existing.seoDescription,
          canonicalUrl: body.canonicalUrl !== undefined ? body.canonicalUrl : existing.canonicalUrl,
          sourceAttribution: body.sourceAttribution !== undefined ? body.sourceAttribution : existing.sourceAttribution,
          sourceName: body.sourceName !== undefined ? body.sourceName : existing.sourceName,
          sourceUrl: body.sourceUrl !== undefined ? body.sourceUrl : existing.sourceUrl,
        },
        include: { category: true },
      });
      await guardPublication(tx, saved, existing);
      return saved;
    });

    if (Array.isArray(body.tagIds)) {
      // Refresh tags
      await prisma.articleTag.deleteMany({ where: { articleId: id } });
      for (const tagId of body.tagIds) {
        await prisma.articleTag.create({
          data: { articleId: id, tagId },
        }).catch(() => {});
      }
    }

    await checkSavedDraft(updated);
    await logAuditEvent({
      userId: user.id,
      action: 'ARTICLE_UPDATE',
      entityType: 'Article',
      entityId: id,
      details: { title: updated.title, status: updated.status },
      ipAddress: getClientIp(req),
    });

    try {
      revalidatePath('/', 'layout');
      revalidatePath('/articles');
      if (updated.slug) {
        revalidatePath(`/articles/${updated.slug}`);
      }
    } catch (e) {
      console.warn('Revalidation notice:', e);
    }

    return NextResponse.json({ success: true, article: updated });
  } catch (error) {
    if (error instanceof PublicationHold) return NextResponse.json({error:error.message},{status:422});
    if ((error as {code?:string})?.code === 'P2025') return NextResponse.json({error:'Article changed. Reload before saving.'},{status:409});
    console.error('Update article error:', error);
    return safeServerError('Failed to update article');
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasPermission(user, 'article:delete')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const existing = await prisma.article.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    await prisma.article.update({where:{id}, data:{isDeleted:true,status:'DRAFT',publicationDate:null,editorialReadiness:'NEEDS_EDITORIAL_REVIEW'}});

    await logAuditEvent({
      userId: user.id,
      action: 'ARTICLE_DELETE',
      entityType: 'Article',
      entityId: id,
      details: { title: existing.title, slug: existing.slug },
    });

    try {
      revalidatePath('/', 'layout');
      revalidatePath('/articles');
    } catch (e) {
      console.warn('Revalidation notice:', e);
    }

    return NextResponse.json({ success: true, message: 'Article deleted successfully.' });
  } catch (error: any) {
    console.error('Delete article error:', error);
    return NextResponse.json({ error: 'Failed to delete article' }, { status: 500 });
  }
}

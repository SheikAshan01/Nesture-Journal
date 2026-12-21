import { guardPublication, PublicationHold } from '@/lib/draft-checks';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/auth/audit';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { getClientIp } from '@/lib/security/rate-limit';

const PublishToggleSchema = z.object({
  action: z.enum(['PUBLISH', 'UNPUBLISH', 'ARCHIVE']),
  countryCode: z.string().max(10).optional(),
  stateName: z.string().max(120).nullable().optional(),
  districtName: z.string().max(120).nullable().optional(),
  continent: z.string().max(60).nullable().optional(),
  categoryId: z.string().max(100).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiAuth({ permission: 'article:publish' });
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = PublishToggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid publish action payload' }, { status: 400 });
    }

    const { action, countryCode, stateName, districtName, continent, categoryId } = parsed.data;

    const existing = await prisma.article.findUnique({ where: { id } });
    if (!existing || existing.isDeleted) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    if (action === 'PUBLISH' && existing.relevanceStatus === 'IRRELEVANT') {
      return NextResponse.json(
        { error: 'Cannot publish an article marked IRRELEVANT to Real Estate.' },
        { status: 400 }
      );
    }

    let newStatus = 'PUBLISHED';
    let publicationDate: Date | null = existing.publicationDate || new Date();
    let editorialReadiness = 'PUBLISHED';

    if (action === 'UNPUBLISH') {
      newStatus = 'DRAFT';
      publicationDate = null;
      editorialReadiness = 'READY_FOR_REVIEW';
    } else if (action === 'ARCHIVE') {
      newStatus = 'ARCHIVED';
      editorialReadiness = 'REJECTED';
    }

    const nextCountry =
      countryCode !== undefined
        ? (countryCode || 'IN').toString().trim().toUpperCase()
        : (existing.countryCode || 'IN').toUpperCase();
    const nextState =
      stateName !== undefined
        ? stateName
          ? stateName.toString().trim()
          : null
        : existing.stateName || (nextCountry === 'IN' ? 'All India (National)' : 'National');
    const nextDistrict =
      districtName !== undefined
        ? districtName
          ? districtName.toString().trim()
          : null
        : existing.districtName || nextState;
    const nextContinent =
      continent !== undefined
        ? continent
        : existing.continent || (nextCountry === 'IN' ? 'Asia' : 'Global');

    const article = await prisma.$transaction(async (tx) => {
      const saved = await tx.article.update({
        where: { id, updatedDate: existing.updatedDate },
        data: {
          status: newStatus,
          scheduledPost: existing.status === 'SCHEDULED' ? {delete:true} : undefined,
          editorialReadiness,
          publicationDate: action === 'UNPUBLISH' ? null : publicationDate,
          countryCode: nextCountry,
          stateName: nextState,
          districtName: nextDistrict,
          continent: nextContinent,
          categoryId: categoryId || existing.categoryId,
        },
        include: {
          category: true,
          author: true,
        },
      });
      await guardPublication(tx, saved, existing);
      return saved;
    });

    await logAuditEvent({
      userId: auth.user.id,
      action: `ARTICLE_${action}`,
      entityType: 'Article',
      entityId: id,
      details: {
        newStatus,
        countryCode: article.countryCode,
        stateName: article.stateName,
        districtName: article.districtName,
      },
      ipAddress: getClientIp(req),
    });

    try {
      revalidatePath('/', 'layout');
      revalidatePath('/articles');
      if (article.category?.slug) {
        revalidatePath(`/category/${article.category.slug}`);
      }
      if (article.slug) {
        revalidatePath(`/articles/${article.slug}`);
      }
    } catch (e) {
      console.warn('Revalidation notice:', e);
    }

    return NextResponse.json({ success: true, article });
  } catch (error) {
    if (error instanceof PublicationHold) return NextResponse.json({error:error.message},{status:422});
    if ((error as {code?:string})?.code === 'P2025') return NextResponse.json({error:'Article changed. Reload before saving.'},{status:409});
    console.error('Publish toggle error:', error);
    return safeServerError('Failed to update publishing status');
  }
}

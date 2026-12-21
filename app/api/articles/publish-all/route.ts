import { checkDrafts } from '@/lib/draft-checks';
import { createHash } from 'node:crypto';
import { z } from 'zod';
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

    const parsed = z
      .object({ categorySlug: z.string().max(150), country:z.string().max(2).optional(),
        state:z.string().max(160).optional(), district:z.string().max(160).optional(),
        query:z.string().max(200).optional(), confirmation: z.string().optional() })
      .strict()
      .safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    const { categorySlug, confirmation } = parsed.data;
    const { country, state, district, query } = parsed.data;
    const where = {
      ...(country ? {countryCode:country.toUpperCase()} : {}),
      ...(state ? {stateName:state} : {}),
      ...(district ? {districtName:district} : {}),
      ...(query ? {AND:[{OR:['title','shortDescription','content'].map(field=>({[field]:{contains:query,mode:'insensitive'}}))}]} : {}),
      isDeleted: false,
      status: { in: ['DRAFT', 'PENDING_APPROVAL'] },
      relevanceStatus: 'RELEVANT',
      processingJobs: { some: { jobType: 'DRAFT_CHECK', status: 'PASSED' } },
      ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    };
    const batch = await prisma.article.findMany({
      where,
      select: { id: true, updatedDate: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
    const latest = await checkDrafts(batch.map((x) => x.id));
    const eligible = batch.filter((x) =>
      latest.some((y) => y.id === x.id && y.passed && +y.updatedDate === +x.updatedDate),
    );
    const fingerprint = createHash('sha256')
      .update(JSON.stringify([categorySlug, country, state, district, query, eligible]))
      .digest('hex');
    if (!confirmation) return NextResponse.json({ count: eligible.length, confirmation: fingerprint });
    if (!eligible.length || fingerprint !== confirmation)
      return NextResponse.json({ error: 'Selection changed. Review again.' }, { status: 409 });
    const result = await prisma.article.updateMany({
      where: { ...where, OR: eligible },
      data: { status: 'PUBLISHED', editorialReadiness: 'PUBLISHED', publicationDate: new Date() },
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

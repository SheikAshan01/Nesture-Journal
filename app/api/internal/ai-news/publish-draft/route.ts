import {checkSavedDraft} from '@/lib/draft-checks';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import prisma from '@/lib/db';
import { calculateReadingTime, isDuplicateTitle } from '@/lib/content-engine/rule-engine';
import { logAuditEvent } from '@/lib/auth/audit';
import { safeServerError, timingSafeEqualStr } from '@/lib/security/api-helpers';
import { sanitizeEditorialHtml } from '@/lib/security/sanitize';
import { validateExternalHttpUrl } from '@/lib/security/ssrf';

export const dynamic = 'force-dynamic';

const PublishDraftSchema = z.object({
  title: z.string().min(8).max(300),
  slug: z.string().min(3).max(320).optional(),
  shortDescription: z.string().min(10).max(1000),
  content: z.string().min(30),
  seoTitle: z.string().max(120).optional(),
  seoDescription: z.string().max(320).optional(),
  categorySlug: z.string().min(2).max(120),
  categoryName: z.string().min(2).max(120),
  tags: z.array(z.string().min(1).max(60)).max(15).optional().default([]),
  featuredImage: z.string().url().nullable().optional(),
  imageAlt: z.string().max(300).nullable().optional(),
  imageSourceUrl: z.string().url().nullable().optional(),
  imageStatus: z.string().max(60).nullable().optional(),
  imageRightsStatus: z.string().max(60).nullable().optional(),
  imageAttribution: z.string().max(300).nullable().optional(),
  sourceName: z.string().min(2).max(200),
  sourceUrl: z.string().url(),
  sourceAttribution: z.string().max(400).optional(),
  originalSourceTitle: z.string().max(400).nullable().optional(),
  originalSourceContent: z.string().nullable().optional(),
  sourceContentStatus: z.string().max(40).optional().default('PARTIAL_SOURCE'),
  sourceExtractedAt: z.string().nullable().optional(),
  originalLanguage: z.string().max(20).optional().default('en'),
  state: z.string().max(120).nullable().optional(),
  district: z.string().max(120).nullable().optional(),
  relevanceStatus: z.string().max(40).optional().default('RELEVANT'),
  editorialReadiness: z.string().max(40).optional().default('NEEDS_EDITORIAL_REVIEW'),
  isAiGenerated: z.boolean().optional().default(false),
  importanceScore: z.number().min(0).max(100).optional(),
  verificationStatus: z.enum(['READY_FOR_DRAFT', 'NEEDS_VERIFICATION']).optional().default('READY_FOR_DRAFT'),
  readingTime: z.number().int().min(1).max(60).optional(),
  countryCode: z.string().max(10).nullable().optional(),
  continent: z.string().max(60).nullable().optional(),
  realEstateCategory: z.string().max(120).nullable().optional(),
  priorityLevel: z.number().int().min(1).max(7).optional().default(5),
});

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 120);
}

export async function POST(req: NextRequest) {
  try {
    const expectedSecret = process.env.INTERNAL_API_SECRET || '';
    const providedSecret = req.headers.get('x-internal-secret') || '';
    if (!timingSafeEqualStr(providedSecret, expectedSecret)) {
      return NextResponse.json({ error: 'Unauthorized internal request.' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = PublishDraftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid AI draft payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // SSRF validation on sourceUrl and optional image URLs
    const sourceUrlCheck = validateExternalHttpUrl(data.sourceUrl);
    if (!sourceUrlCheck.valid) {
      return NextResponse.json({ error: `Invalid sourceUrl: ${sourceUrlCheck.reason}` }, { status: 400 });
    }

    let verifiedFeaturedImage: string | null = null;
    if (data.featuredImage) {
      const imgCheck = validateExternalHttpUrl(data.featuredImage, { allowRelativePath: true });
      if (imgCheck.valid && imgCheck.url) {
        verifiedFeaturedImage = imgCheck.url;
      }
    }

    // 1. Source URL deduplication
    const existingByUrl = await prisma.article.findFirst({
      where: { sourceUrl: data.sourceUrl, isDeleted: false },
      select: { id: true, slug: true, title: true },
    });
    if (existingByUrl) {
      return NextResponse.json({
        success: true,
        duplicate: true,
        reason: 'sourceUrl',
        articleId: existingByUrl.id,
        slug: existingByUrl.slug,
      });
    }

    // 2. Semantic/title similarity deduplication against recent articles
    const recentArticles = await prisma.article.findMany({
      where: { isDeleted: false },
      orderBy: { updatedDate: 'desc' },
      take: 150,
      select: { title: true },
    });
    const dupCheck = isDuplicateTitle(
      data.title,
      recentArticles.map((a) => a.title),
      0.82
    );
    if (dupCheck.isDuplicate) {
      return NextResponse.json({
        success: true,
        duplicate: true,
        reason: 'titleSimilarity',
        matchedTitle: dupCheck.matchedTitle,
        similarity: dupCheck.similarity,
      });
    }

    // 3. Resolve or create Category
    const categorySlug = slugify(data.categorySlug || data.categoryName);
    let category = await prisma.category.findFirst({
      where: {
        OR: [{ slug: categorySlug }, { name: data.categoryName }],
      },
    });
    if (!category) {
      category = await prisma.category.create({
        data: {
          name: data.categoryName,
          slug: categorySlug,
          description: `${data.categoryName} news and intelligence across India.`,
        },
      });
    }

    // 4. Resolve default Editorial Board Author
    let author = await prisma.author.findFirst({
      where: { slug: 'editorial-board' },
    });
    if (!author) {
      author = await prisma.author.findFirst({ orderBy: { createdAt: 'asc' } });
    }
    if (!author) {
      author = await prisma.author.create({
        data: {
          name: 'Nesture Editorial Desk',
          slug: 'editorial-board',
          roleTitle: 'AI-Assisted India Real Estate Desk',
          bio: 'Editorial review desk for verified Indian real estate intelligence.',
        },
      });
    }

    // 5. Ensure unique slug
    let slug = slugify(data.slug || data.title);
    if (!slug) slug = `india-realty-${Date.now()}`;
    const existingSlug = await prisma.article.findUnique({ where: { slug }, select: { id: true } });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString().slice(-6)}`;
    }

    // 6. Preserve validated publisher featuredImage on draft creation (never hide real extracted news images)
    const canAttachImage = Boolean(verifiedFeaturedImage);

    const safeFeaturedImage = canAttachImage ? verifiedFeaturedImage : null;
    const safeImageAlt = canAttachImage
      ? data.imageAlt || `${data.title} — ${data.sourceName}`
      : null;

    const sanitizedContent = sanitizeEditorialHtml(data.content);
    if (!sanitizedContent.trim()) return NextResponse.json({error:'No usable article text'}, {status:422});
    const readingTime = data.readingTime || calculateReadingTime(sanitizedContent);

    // 7. Create strictly as DRAFT (never auto-publish)
    const article = await prisma.article.create({
      data: {
        title: data.title,
        slug,
        shortDescription: data.shortDescription,
        content: sanitizedContent,
        featuredImage: safeFeaturedImage,
        imageAlt: safeImageAlt,
        categoryId: category.id,
        authorId: author.id,
        status: 'DRAFT',
        readingTime,
        seoTitle: data.seoTitle || data.title.slice(0, 68),
        seoDescription: data.seoDescription || data.shortDescription.slice(0, 158),
        sourceName: data.sourceName,
        sourceUrl: data.sourceUrl,
        sourceAttribution:
          data.sourceAttribution ||
          `Source: ${data.sourceName}${data.state ? ` (${data.state})` : ''}`,
        originalSourceTitle: data.originalSourceTitle || null,
        originalSourceContent: data.originalSourceContent || null,
        sourceContentStatus: data.sourceContentStatus || 'PARTIAL_SOURCE',
        sourceExtractedAt: data.sourceExtractedAt ? new Date(data.sourceExtractedAt) : null,
        originalLanguage: data.originalLanguage || 'en',
        stateName: data.state || null,
        districtName: data.district || null,
        relevanceStatus: data.relevanceStatus || 'RELEVANT',
        editorialReadiness: data.editorialReadiness || 'NEEDS_EDITORIAL_REVIEW',
        imageStatus: safeFeaturedImage
          ? 'APPROVED_ORIGINAL'
          : data.imageStatus || (data.imageRightsStatus === 'RIGHTS_REVIEW_REQUIRED' ? 'RIGHTS_REVIEW_REQUIRED' : 'PLACEHOLDER'),
        imageRightsStatus: data.imageRightsStatus || 'IMAGE_UNAVAILABLE',
        imageAttribution: data.imageAttribution || null,
        isAiGenerated: Boolean(data.isAiGenerated),
        isBreaking: (data.importanceScore ?? 0) >= 80,
        isTrending: (data.importanceScore ?? 0) >= 65,
        countryCode: data.countryCode || (data.state || data.district ? 'IN' : null),
        continent: data.continent || (data.state || data.district ? 'Asia' : null),
        realEstateCategory: data.realEstateCategory || data.categoryName || null,
        priorityLevel: data.priorityLevel ?? 5,
      },
    });

    // 8. Record ArticleImage if attached
    if (safeFeaturedImage) {
      let filename = 'external-news-image.jpg';
      try {
        const parsedUrl = new URL(safeFeaturedImage);
        const base = parsedUrl.pathname.split('/').pop();
        if (base && base.length > 2) filename = base.slice(0, 120);
      } catch {
        // keep default filename
      }
      await prisma.articleImage.create({
        data: {
          articleId: article.id,
          url: safeFeaturedImage,
          filename,
          alt: safeImageAlt,
          caption: `Source: ${data.sourceName}`,
          isFeatured: true,
        },
      });
    }

    // 9. Attach tags
    const tagNames = Array.from(
      new Set(
        [
          ...(data.tags || []),
          data.state || '',
          data.district || '',
          data.originalLanguage && data.originalLanguage !== 'en'
            ? `Lang:${data.originalLanguage.toUpperCase()}`
            : '',
        ].filter((t) => t && t.trim().length > 1)
      )
    ).slice(0, 10);

    for (const tagName of tagNames) {
      const tagSlug = slugify(tagName);
      if (!tagSlug) continue;
      const tag = await prisma.tag.upsert({
        where: { slug: tagSlug },
        update: {},
        create: { name: tagName.trim(), slug: tagSlug },
      });
      await prisma.articleTag.upsert({
        where: {
          articleId_tagId: { articleId: article.id, tagId: tag.id },
        },
        update: {},
        create: { articleId: article.id, tagId: tag.id },
      });
    }

    await checkSavedDraft(article);
    await logAuditEvent({
      userId: null,
      action: 'AI_DRAFT_INGESTED',
      entityType: 'Article',
      entityId: article.id,
      details: {
        sourceName: data.sourceName,
        sourceUrl: data.sourceUrl,
        state: data.state,
        district: data.district,
        originalLanguage: data.originalLanguage,
        importanceScore: data.importanceScore,
        verificationStatus: data.verificationStatus,
        imageRightsStatus: data.imageRightsStatus,
      },
    });

    revalidatePath('/admin/articles');

    return NextResponse.json(
      {
        success: true,
        duplicate: false,
        articleId: article.id,
        slug: article.slug,
        status: article.status,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[Internal AI Publish Draft] Error:', error);
    return safeServerError('Failed to ingest AI draft article');
  }
}

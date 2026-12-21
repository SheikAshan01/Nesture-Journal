import {publicationTime} from '@/lib/editorial';
import { guardPublication, PublicationHold } from '@/lib/draft-checks';
import {checkSavedDraft} from '@/lib/draft-checks';
import {validEditorialInput} from '@/lib/editorial';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import prisma from '@/lib/db';
import { getCurrentUser, hasPermission } from '@/lib/auth/session';
import { calculateReadingTime, isDuplicateTitle } from '@/lib/content-engine/rule-engine';
import { logAuditEvent } from '@/lib/auth/audit';
import { sanitizeEditorialHtml } from '@/lib/security/sanitize';
import { validateExternalHttpUrl } from '@/lib/security/ssrf';
import { safeServerError } from '@/lib/security/api-helpers';
import { getClientIp } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const categorySlug = searchParams.get('category');
    const status = searchParams.get('status');
    const isFeatured = searchParams.get('featured');
    const isTrending = searchParams.get('trending');
    const isBreaking = searchParams.get('breaking');
    const query = searchParams.get('q');
    const page = Math.max(1, Math.min(100000,parseInt(searchParams.get('page') || '1', 10)||1));
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '10', 10)||10));
    const skip = (page - 1) * limit;

    const readiness = searchParams.get('readiness');
    const relevance = searchParams.get('relevance');
    const sourceState = searchParams.get('sourceStatus');
    const auditFilter = searchParams.get('auditFilter');
    const countryParam = searchParams.get('country');
    const stateParam = searchParams.get('state');
    const districtParam = searchParams.get('district');
    const sourceParam = searchParams.get('source');

    const where: any = { isDeleted: false };

    if (categorySlug) {
      where.category = { slug: categorySlug };
    }
    if (sourceParam && sourceParam.trim()) {
      where.sourceName = { contains: sourceParam.trim(), mode: 'insensitive' };
    }
    if (countryParam) {
      where.countryCode = countryParam.trim().toUpperCase();
    }
    if (stateParam) {
      where.stateName = stateParam.trim();
    }
    if (districtParam) {
      where.districtName = districtParam.trim();
    }

    const includeIrrelevant = searchParams.get('includeIrrelevant') === 'true' || relevance === 'IRRELEVANT';
    const requestsUnpublished =
      (status && status !== 'PUBLISHED') || Boolean(auditFilter) || includeIrrelevant || Boolean(readiness && readiness !== 'PUBLISHED') || Boolean(sourceState);

    if (requestsUnpublished) {
      const currentUser = await getCurrentUser();
      if (!currentUser) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    if (status) {
      if (status === 'UNPUBLISHED') {
        where.status = { in: ['DRAFT', 'PENDING_APPROVAL', 'SCHEDULED'] };
      } else {
        where.status = status;
      }
    } else {
      // Public default: only expose published articles unless authenticated caller requests otherwise
      const currentUser = await getCurrentUser();
      if (!currentUser) {
        where.status = 'PUBLISHED';
      }
    }
    if (readiness) {
      where.editorialReadiness = readiness;
    }
    if (relevance) {
      where.relevanceStatus = relevance;
    } else if (!includeIrrelevant && status !== 'ARCHIVED') {
      where.relevanceStatus = { not: 'IRRELEVANT' };
    }
    if (sourceState) {
      where.sourceContentStatus = sourceState;
    }
    if (auditFilter === 'MISSING_ATTRIBUTION') {
      where.OR = [{ sourceAttribution: null }, { sourceAttribution: '' }];
    } else if (auditFilter === 'SOURCE_UNAVAILABLE') {
      where.sourceContentStatus = 'SOURCE_UNAVAILABLE';
    } else if (auditFilter === 'EXTRACTION_FAILED') {
      where.sourceContentStatus = 'EXTRACTION_FAILED';
    } else if (auditFilter === 'DRAFT_PENDING_RECOVERY') {
      where.status = 'DRAFT';
      where.sourceContentStatus = { in: ['PARTIAL_SOURCE', 'SOURCE_UNAVAILABLE', 'EXTRACTION_FAILED'] };
    } else if (auditFilter === 'NUMERIC_MISMATCH') {
      where.factCheckStatus = 'NUMERIC_MISMATCH';
    } else if (auditFilter === 'UNSUPPORTED_CLAIM') {
      where.factCheckStatus = { in: ['UNSUPPORTED_CLAIM', 'NEEDS_HUMAN_REVIEW'] };
    } else if (auditFilter === 'IMAGE_RIGHTS_REVIEW') {
      where.OR = [{ imageStatus: 'RIGHTS_REVIEW_REQUIRED' }, { imageRightsStatus: 'RIGHTS_REVIEW_REQUIRED' }];
    }

    if (isFeatured !== null && isFeatured !== undefined) {
      where.isFeatured = isFeatured === 'true';
    }

    if (isTrending !== null && isTrending !== undefined) {
      where.isTrending = isTrending === 'true';
    }

    if (isBreaking !== null && isBreaking !== undefined) {
      where.isBreaking = isBreaking === 'true';
    }

    if (query) {
      where.OR = [
        { title: { contains: query, mode: 'insensitive' } },
        { shortDescription: { contains: query, mode: 'insensitive' } },
        { content: { contains: query, mode: 'insensitive' } },
      ];
    }

    if (where.status === 'PUBLISHED') {
      where.AND = [{OR:[{publicationDate:null},{publicationDate:{lte:new Date()}}]}];
    }
    const includeContent = searchParams.get('includeContent') === '1' || requestsUnpublished;
    const isPublicPublishedList = !requestsUnpublished && where.status === 'PUBLISHED';

    const articleSelect = {
      id: true,
      title: true,
      slug: true,
      shortDescription: true,
      ...(includeContent ? { content: true } : {}),
      featuredImage: true,
      imageAlt: true,
      categoryId: true,
      subcategoryId: true,
      authorId: true,
      status: true,
      publicationDate: true,
      updatedDate: true,
      readingTime: true,
      seoTitle: true,
      seoDescription: true,
      canonicalUrl: true,
      sourceAttribution: true,
      sourceName: true,
      sourceUrl: true,
      originalLanguage: true,
      stateName: true,
      districtName: true,
      relevanceStatus: true,
      editorialReadiness: true,
      imageStatus: true,
      imageRightsStatus: true,
      imageAttribution: true,
      factCheckStatus: true,
      isAiGenerated: true,
      isFeatured: true,
      isTrending: true,
      isBreaking: true,
      isDeleted: true,
      viewCount: true,
      countryCode: true,
      continent: true,
      priorityLevel: true,
      category: { select: { id: true, name: true, slug: true, color: true } },
      subcategory: { select: { id: true, name: true, slug: true } },
      author: { select: { id: true, name: true, slug: true, avatar: true, roleTitle: true } },
      tags: { include: { tag: true } },
    };

    const [articles, total] = await Promise.all([
      prisma.article.findMany({
        where,
        select: articleSelect,
        orderBy: [
          { isBreaking: 'desc' },
          { publicationDate: 'desc' },
          { updatedDate: 'desc' },
        ],
        skip,
        take: limit,
      }),
      prisma.article.count({ where }),
    ]);

    const response = NextResponse.json({
      articles,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
    response.headers.set(
      'Cache-Control',
      isPublicPublishedList
        ? 'public, s-maxage=30, stale-while-revalidate=120'
        : 'no-store, no-cache, must-revalidate, max-age=0'
    );
    return response;
  } catch (error) {
    console.error('Articles fetch error:', error);
    return NextResponse.json(
      {
        articles: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
        error: 'Failed to retrieve articles',
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasPermission(user, 'article:create')) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });
    }

    const body = await req.json();
    const {
      title,
      slug: customSlug,
      shortDescription,
      content,
      featuredImage,
      imageAlt,
      categoryId,
      subcategoryId,
      tagIds,
      status = 'DRAFT',
      isFeatured = false,
      isTrending = false,
      isBreaking = false,
      scheduledFor,
      seoTitle,
      seoDescription,
      canonicalUrl,
      sourceAttribution,
      sourceName,
      sourceUrl,
      countryCode,
      stateName,
      districtName,
      continent,
      realEstateCategory,
    } = body;

    if(!validEditorialInput(status,body.originalLanguage,scheduledFor))
      return NextResponse.json({error:'Check status, language and future publish time'},{status:400});
    if (!title || !shortDescription || !content || !categoryId) {
      return NextResponse.json(
        { error: 'Title, short description, content, and category are required.' },
        { status: 400 }
      );
    }

    if (sourceUrl) {
      const srcCheck = validateExternalHttpUrl(String(sourceUrl));
      if (!srcCheck.valid) {
        return NextResponse.json({ error: `Invalid sourceUrl: ${srcCheck.reason}` }, { status: 400 });
      }
    }
    if (featuredImage) {
      const imgCheck = validateExternalHttpUrl(String(featuredImage), { allowRelativePath: true });
      if (!imgCheck.valid) {
        return NextResponse.json({ error: `Invalid featuredImage URL: ${imgCheck.reason}` }, { status: 400 });
      }
    }
    if (canonicalUrl) {
      const canonCheck = validateExternalHttpUrl(String(canonicalUrl), { allowRelativePath: true });
      if (!canonCheck.valid) {
        return NextResponse.json({ error: `Invalid canonicalUrl: ${canonCheck.reason}` }, { status: 400 });
      }
    }

    const sanitizedContent = sanitizeEditorialHtml(String(content));

    // Check duplicate title against existing published/draft articles
    const exact = await prisma.article.findFirst({where:{title:{equals:title,mode:'insensitive'},isDeleted:false},select:{id:true}});
    if(exact) return NextResponse.json({error:'Duplicate title'},{status:409});
    const existingArticles = await prisma.article.findMany({
      select: { title: true },
      where:{isDeleted:false}, orderBy:{updatedDate:'desc'}, take: 200,
    });
    const dupCheck = isDuplicateTitle(title, existingArticles.map((a) => a.title));
    if (dupCheck.isDuplicate && dupCheck.similarity >= 0.95) {
      return NextResponse.json(
        {
          error: `An article with an identical or near-duplicate title already exists: "${dupCheck.matchedTitle}".`,
        },
        { status: 409 }
      );
    }

    // Auto-generate clean slug if not specified
    let slug = customSlug
      ? customSlug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
      : title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    // Ensure slug uniqueness
    if (!customSlug && /[\u0900-\u097F\u0B80-\u0BFF]/.test(title)) slug = 'story-' + crypto.randomUUID();
    if (!slug) slug = 'story-' + crypto.randomUUID();
    const slugExists = await prisma.article.findUnique({ where: { slug } });
    if (slugExists) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    // Assign Author profile
    let authorId = user.author?.id;
    if (!authorId) {
      const defaultAuthor = await prisma.author.findFirst({
        where: { slug: 'editorial-board' },
      });
      authorId = defaultAuthor?.id || '';
    }

    const readingTime = calculateReadingTime(sanitizedContent);

    const publicationDate=status==='PUBLISHED'?publicationTime(body.publicationDate):null;
    if(status==='PUBLISHED' && !publicationDate)return NextResponse.json({error:'Choose a valid publication date or schedule for later.'},{status:400});

    const normalizedCountry = (countryCode || 'IN').toString().trim().toUpperCase();
    const normalizedState = stateName ? stateName.toString().trim() : null;
    const normalizedDistrict = districtName ? districtName.toString().trim() : null;
    const normalizedContinent =
      continent?.toString().trim() || (normalizedCountry === 'IN' ? 'Asia' : 'Global');

    const article = await prisma.$transaction(async (tx) => {
      const saved = await tx.article.create({
        data: {
          title,
          slug,
          shortDescription,
          content: sanitizedContent,
          featuredImage: featuredImage || null,
          imageAlt: imageAlt || null,
          categoryId,
          subcategoryId: subcategoryId || null,
          authorId,
          originalLanguage:body.originalLanguage,
          scheduledPost:status==='SCHEDULED'?{create:{scheduledFor:new Date(scheduledFor)}}:undefined,
          status,
          editorialReadiness: status === 'PUBLISHED' ? 'PUBLISHED' : 'NEEDS_EDITORIAL_REVIEW',
          readingTime,
          publicationDate,
          isFeatured: Boolean(isFeatured),
          isTrending: Boolean(isTrending),
          isBreaking: Boolean(isBreaking),
          seoTitle: seoTitle || title,
          seoDescription: seoDescription || shortDescription,
          canonicalUrl: canonicalUrl || null,
          sourceAttribution: sourceAttribution || null,
          sourceName: sourceName || null,
          sourceUrl: sourceUrl || null,
          countryCode: normalizedCountry,
          stateName: normalizedState,
          districtName: normalizedDistrict,
          continent: normalizedContinent,
          realEstateCategory: realEstateCategory || null,
        },
      });
      await guardPublication(tx, saved);
      return saved;
    });

    // Attach tags if provided
    if (Array.isArray(tagIds) && tagIds.length > 0) {
      for (const tagId of tagIds) {
        await prisma.articleTag.create({
          data: {
            articleId: article.id,
            tagId,
          },
        }).catch(() => {});
      }
    }

    await checkSavedDraft(article);
    await logAuditEvent({
      userId: user.id,
      action: 'ARTICLE_CREATE',
      entityType: 'Article',
      entityId: article.id,
      details: { title, slug, status },
      ipAddress: getClientIp(req),
    });

    try {
      revalidatePath('/', 'layout');
      revalidatePath('/articles');
      if (article.slug) {
        revalidatePath(`/articles/${article.slug}`);
      }
    } catch (e) {
      console.warn('Revalidation notice:', e);
    }

    return NextResponse.json({ success: true, article }, { status: 201 });
  } catch (error) {
    if (error instanceof PublicationHold) return NextResponse.json({error:error.message},{status:422});
    if ((error as {code?:string})?.code === 'P2025') return NextResponse.json({error:'Article changed. Reload before saving.'},{status:409});
    console.error('Article creation error:', error);
    return safeServerError('Failed to create article');
  }
}

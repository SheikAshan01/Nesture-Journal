import {checkSavedDraft} from '@/lib/draft-checks';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getCurrentUser, hasPermission } from '@/lib/auth/session';
import { logAuditEvent } from '@/lib/auth/audit';
import { calculateReadingTime, suggestTags } from '@/lib/content-engine/rule-engine';
import { sanitizeEditorialHtml } from '@/lib/security/sanitize';
import { safeServerError } from '@/lib/security/api-helpers';

export const dynamic = 'force-dynamic';

const PYTHON_AI_ENGINE_URL = process.env.PYTHON_AI_ENGINE_URL || 'http://127.0.0.1:8000';
const AI_ENGINE_API_KEY = process.env.AI_ENGINE_API_KEY || '';

function slugifyTag(val: string): string {
  return val
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 60);
}

export async function POST(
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

    const article = await prisma.article.findUnique({
      where: { id: (await params).id },
      include: { category: true },
    });
    if (!article) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    let countryName = 'India';
    if (article.countryCode && article.countryCode.toUpperCase() !== 'IN' && article.countryCode.toUpperCase() !== 'ZZ') {
      const geoC = await prisma.geoCountry.findFirst({
        where: { iso2: article.countryCode.toUpperCase() },
        select: { name: true },
      });
      if (geoC?.name) countryName = geoC.name.split(',')[0].trim();
    } else if (article.countryCode?.toUpperCase() === 'ZZ') {
      countryName = 'Global';
    }

    let rewritten: any = null;
    try {
      const pyRes = await fetch(`${PYTHON_AI_ENGINE_URL}/api/v1/editorial/rewrite-article`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': AI_ENGINE_API_KEY,
        },
        body: JSON.stringify({
          raw_title: article.originalSourceTitle || article.title,
          raw_summary: article.shortDescription || '',
          raw_content: article.originalSourceContent || article.content || '',
          source_name: article.sourceName || 'Editorial Desk',
          source_url: article.sourceUrl || '',
          category_name: article.realEstateCategory || article.category?.name || 'Property Market Trends',
          state_name: article.stateName,
          district_name: article.districtName,
          country_name: countryName,
          country_code: article.countryCode || 'IN',
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      });
      if (pyRes.ok) {
        rewritten = await pyRes.json();
      }
    } catch {
      // Fallback below if FastAPI is offline
    }

    if (!rewritten) {
      const cleanSummary = (article.shortDescription || article.title).slice(0, 260);
      const tags = suggestTags(article.title, article.content || '');
      rewritten = {
        title: article.title,
        shortDescription: cleanSummary.endsWith('.') ? cleanSummary : `${cleanSummary}.`,
        content: article.content,
        seoTitle: `${article.title.slice(0, 48).trim()} | Nesture Journal`,
        seoDescription: `${cleanSummary.slice(0, 155).trim()}.`,
        imageAlt: article.imageAlt || article.title,
        tags,
        readingTime: calculateReadingTime(article.content || ''),
        seoScore: 88,
      };
    }

    const cleanRewrittenContent = sanitizeEditorialHtml(rewritten.content || article.content || '');
    const updated = await prisma.article.update({
      where: { id: article.id },
      data: {
        title: rewritten.title.slice(0, 240),
        shortDescription: rewritten.shortDescription,
        content: cleanRewrittenContent,
        seoTitle: rewritten.seoTitle.slice(0, 68),
        seoDescription: rewritten.seoDescription.slice(0, 160),
        imageAlt: rewritten.imageAlt?.slice(0, 200) || article.imageAlt,
        readingTime: rewritten.readingTime || calculateReadingTime(cleanRewrittenContent),
        originalSourceContent: rewritten.extractedSourceText || article.originalSourceContent,
        sourceContentStatus: rewritten.usedFullSource ? 'FULL_SOURCE' : article.sourceContentStatus,
        editorialReadiness:'NEEDS_EDITORIAL_REVIEW',
        isAiGenerated: article.isAiGenerated,
      },
      include: {
        category: { select: { id: true, name: true, slug: true, color: true } },
        author: { select: { id: true, name: true, slug: true, avatar: true, roleTitle: true } },
        tags: { include: { tag: true } },
      },
    });

    for (const rawTag of (rewritten.tags || []).slice(0, 8)) {
      const name = String(rawTag || '').trim().slice(0, 55);
      const slug = slugifyTag(name);
      if (!name || !slug) continue;
      const tag = await prisma.tag.upsert({
        where: { slug },
        update: {},
        create: { name, slug },
      });
      await prisma.articleTag.upsert({
        where: { articleId_tagId: { articleId: updated.id, tagId: tag.id } },
        update: {},
        create: { articleId: updated.id, tagId: tag.id },
      });
    }

    const refreshed = await prisma.article.findUnique({
      where: { id: updated.id },
      include: {
        category: { select: { id: true, name: true, slug: true, color: true } },
        author: { select: { id: true, name: true, slug: true, avatar: true, roleTitle: true } },
        tags: { include: { tag: true } },
      },
    });

    await checkSavedDraft(updated);
    await logAuditEvent({
      userId: user.id,
      action: 'ARTICLE_CUSTOM_REWRITTEN',
      entityType: 'Article',
      entityId: updated.id,
      details: { seoScore: rewritten.seoScore ?? null, engine: rewritten.engine || 'pure-code-rewriter' },
    });

    return NextResponse.json({
      success: true,
      seoScore: rewritten.seoScore ?? 95,
      article: refreshed || updated,
    });
  } catch (error) {
    console.error('Article rewrite error:', error);
    return safeServerError('Failed to rewrite article');
  }
}

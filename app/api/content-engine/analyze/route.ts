import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  extractKeywords,
  recommendCategory,
  suggestTags,
  auditArticleQuality,
  isDuplicateTitle,
} from '@/lib/content-engine/rule-engine';
import prisma from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';

const AnalyzeSchema = z.object({
  title: z.string().max(400).optional().default(''),
  shortDescription: z.string().max(1500).optional().default(''),
  content: z.string().max(100000).optional().default(''),
  featuredImage: z.string().max(2048).nullable().optional(),
  imageAlt: z.string().max(400).nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: ['article:create', 'article:edit'] });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => null);
    const parsed = AnalyzeSchema.safeParse(body || {});
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid content analysis payload' }, { status: 400 });
    }

    const { title, shortDescription, content, featuredImage, imageAlt } = parsed.data;

    const keywords = extractKeywords(`${title} ${content}`, 8);
    const categoryRec = recommendCategory(title, content);
    const suggestedTags = suggestTags(title, content);
    const qualityAudit = auditArticleQuality({
      title,
      shortDescription,
      content,
      featuredImage: featuredImage || undefined,
      imageAlt: imageAlt || undefined,
    });

    const existingArticles = await prisma.article.findMany({
      where: { isDeleted: false },
      select: { title: true },
      take: 100,
    });
    const dupCheck = isDuplicateTitle(title, existingArticles.map((a) => a.title));

    return NextResponse.json({
      success: true,
      analysis: {
        keywords,
        categoryRecommendation: categoryRec,
        suggestedTags,
        qualityAudit,
        duplicateWarning: dupCheck.isDuplicate ? dupCheck : null,
      },
    });
  } catch (error) {
    console.error('Content analysis error:', error);
    return safeServerError('Content analysis failed');
  }
}

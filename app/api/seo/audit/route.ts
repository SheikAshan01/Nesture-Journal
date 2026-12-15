import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';

export const dynamic = 'force-dynamic';

type IssueCode =
  | 'TITLE_LENGTH'
  | 'MISSING_META_DESC'
  | 'MISSING_IMAGE_ALT'
  | 'THIN_CONTENT'
  | 'CATEGORY_META_DESC';

interface AuditIssue {
  id: string;
  entityType: 'article' | 'category';
  issueCode: IssueCode;
  fieldLabel: string;
  editAnchor: string;
  type: 'ERROR' | 'WARNING';
  target: string;
  message: string;
  currentValue: string;
  aiSuggestion: string;
}

function stripHtmlText(html: string): string {
  return (html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function smartTrim(text: string, maxLen: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced).trim();
}

function suggestSeoTitle(title: string, stateName?: string | null, districtName?: string | null): string {
  const clean = (title || '').replace(/\s+/g, ' ').trim();
  if (clean.length >= 20 && clean.length <= 72) return clean;
  if (clean.length > 72) {
    return smartTrim(clean, 68);
  }
  const loc = [districtName, stateName].filter(Boolean).join(', ');
  const suffix = loc ? ` — ${loc} Real Estate Update` : ' — Real Estate & Infrastructure News';
  return smartTrim(`${clean}${suffix}`, 68);
}

function suggestMetaDescription(
  title: string,
  shortDescription?: string | null,
  content?: string | null,
  stateName?: string | null,
  districtName?: string | null
): string {
  const base = stripHtmlText(shortDescription || '') || stripHtmlText(content || '');
  const loc = [districtName, stateName].filter(Boolean).join(', ');
  if (base.length >= 90) {
    return smartTrim(base, 155);
  }
  const lead = base ? `${base.replace(/\.$/, '')}.` : `${title.replace(/\.$/, '')}.`;
  const context = loc
    ? ` Read verified real estate, urban development, and policy updates for ${loc} on Nesture Journal.`
    : ' Read verified real estate, infrastructure, and property market insights on Nesture Journal.';
  return smartTrim(`${lead}${context}`, 155);
}

function suggestImageAlt(title: string, districtName?: string | null, stateName?: string | null): string {
  const loc = [districtName, stateName].filter(Boolean).join(', ');
  const suffix = loc ? ` (${loc} property & infrastructure update)` : ' — Nesture Journal editorial visual';
  return smartTrim(`${title}${suffix}`, 115);
}

function suggestExpandedContent(
  title: string,
  shortDescription?: string | null,
  content?: string | null,
  stateName?: string | null,
  districtName?: string | null
): string {
  const existing = (content || '').trim();
  const loc = [districtName, stateName].filter(Boolean).join(', ') || 'key regional markets';
  const summaryNote = stripHtmlText(shortDescription || '') || title;
  const addition = `
<h2>Regional Market Context &amp; Takeaways</h2>
<p>${summaryNote.replace(/\.$/, '')}. Across ${loc}, sustained infrastructure investment, transit connectivity, and regulatory clarity continue to shape residential and commercial real estate demand.</p>
<h3>Why This Matters for Stakeholders</h3>
<p>Homebuyers, institutional developers, and urban planners tracking ${loc} closely monitor project approvals, civic upgrades, and pricing transparency to evaluate long-term livability and investment resilience. Nesture Journal's editorial desk continues to verify official filings and municipal announcements as new milestones unfold.</p>`.trim();

  return existing ? `${existing}\n\n${addition}` : `<p>${summaryNote}</p>\n\n${addition}`;
}

function suggestCategoryDescription(name: string): string {
  return smartTrim(
    `Latest verified ${name} real estate news, project launches, regulatory updates, market trends, and regional insights across India and global property hubs.`,
    150
  );
}

export async function GET() {
  try {
    const auth = await requireApiAuth({ permission: ['seo:manage', 'article:edit'] });
    if (auth.errorResponse) return auth.errorResponse;

    const [articles, categories, seoSettings] = await Promise.all([
      prisma.article.findMany({
        where: { isDeleted: false },
        select: {
          id: true,
          title: true,
          slug: true,
          seoTitle: true,
          seoDescription: true,
          shortDescription: true,
          featuredImage: true,
          imageAlt: true,
          content: true,
          status: true,
          stateName: true,
          districtName: true,
        },
      }),
      prisma.category.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
          seoTitle: true,
          seoDescription: true,
          description: true,
        },
      }),
      prisma.sEOSettings.findFirst(),
    ]);

    const issues: AuditIssue[] = [];

    for (const art of articles) {
      const effectiveTitle = art.seoTitle || art.title || '';
      const titleLen = effectiveTitle.length;
      if (titleLen < 20 || titleLen > 80) {
        issues.push({
          id: art.id,
          entityType: 'article',
          issueCode: 'TITLE_LENGTH',
          fieldLabel: 'SEO Title',
          editAnchor: '#seo-section',
          type: 'WARNING',
          target: art.title,
          message: `SEO Title length (${titleLen} chars) should be between 20 and 80 characters for best Google display.`,
          currentValue: effectiveTitle,
          aiSuggestion: suggestSeoTitle(art.title, art.stateName, art.districtName),
        });
      }

      const effectiveDesc = (art.seoDescription || art.shortDescription || '').trim();
      if (effectiveDesc.length < 50) {
        issues.push({
          id: art.id,
          entityType: 'article',
          issueCode: 'MISSING_META_DESC',
          fieldLabel: 'Meta Description',
          editAnchor: '#seo-section',
          type: 'ERROR',
          target: art.title,
          message: `Meta description is ${effectiveDesc.length === 0 ? 'missing' : `too short (${effectiveDesc.length} chars; recommended 110–155 chars)`}.`,
          currentValue: effectiveDesc || '(Empty)',
          aiSuggestion: suggestMetaDescription(
            art.title,
            art.shortDescription,
            art.content,
            art.stateName,
            art.districtName
          ),
        });
      }

      if (art.featuredImage && (!art.imageAlt || art.imageAlt.trim().length < 5)) {
        issues.push({
          id: art.id,
          entityType: 'article',
          issueCode: 'MISSING_IMAGE_ALT',
          fieldLabel: 'Featured Image Alt Text',
          editAnchor: '#cover-image-section',
          type: 'WARNING',
          target: art.title,
          message: 'Cover image needs descriptive alt text for Google Image Search and accessibility.',
          currentValue: art.imageAlt?.trim() || '(Empty)',
          aiSuggestion: suggestImageAlt(art.title, art.districtName, art.stateName),
        });
      }

      const plainWords = stripHtmlText(art.content).split(/\s+/).filter(Boolean).length;
      if (plainWords < 200) {
        issues.push({
          id: art.id,
          entityType: 'article',
          issueCode: 'THIN_CONTENT',
          fieldLabel: 'Story Content Depth',
          editAnchor: '#story-content-section',
          type: 'WARNING',
          target: art.title,
          message: `Story has only ${plainWords} words (recommended 200+ words for stronger search ranking).`,
          currentValue: `${plainWords} words`,
          aiSuggestion: suggestExpandedContent(
            art.title,
            art.shortDescription,
            art.content,
            art.stateName,
            art.districtName
          ),
        });
      }
    }

    for (const cat of categories) {
      const catDesc = (cat.seoDescription || cat.description || '').trim();
      if (!catDesc) {
        issues.push({
          id: cat.id,
          entityType: 'category',
          issueCode: 'CATEGORY_META_DESC',
          fieldLabel: 'Category Meta Description',
          editAnchor: '',
          type: 'WARNING',
          target: `Category: ${cat.name}`,
          message: 'Category page lacks a dedicated SEO meta description.',
          currentValue: '(Empty)',
          aiSuggestion: suggestCategoryDescription(cat.name),
        });
      }
    }

    const totalAudited = articles.length + categories.length;
    const indexableCount = articles.filter((a) => a.status === 'PUBLISHED').length;
    const draftAudited = articles.filter((a) => a.status === 'DRAFT').length;
    const issueEntityIds = new Set(issues.map((i) => i.id));
    const passedCount = Math.max(0, totalAudited - issueEntityIds.size);
    const penalty = issues.reduce((acc, iss) => acc + (iss.type === 'ERROR' ? 10 : 4), 0);
    const healthScore = Math.max(0, Math.min(100, Math.round(100 - (penalty / (totalAudited || 1)) * 5)));

    return NextResponse.json({
      healthScore,
      totalAudited,
      passedCount,
      indexableCount,
      draftAudited,
      totalIssues: issues.length,
      errorsCount: issues.filter((i) => i.type === 'ERROR').length,
      warningsCount: issues.filter((i) => i.type === 'WARNING').length,
      issues: issues.slice(0, 120),
      globalSettings: seoSettings,
    });
  } catch (error) {
    console.error('SEO audit error:', error);
    return safeServerError('Failed to run SEO audit');
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: ['seo:manage', 'article:edit'] });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json().catch(() => ({}));
    const mode = body?.mode === 'all' ? 'all' : 'single';
    const targetId = typeof body?.id === 'string' ? body.id : '';
    const issueCode = typeof body?.issueCode === 'string' ? (body.issueCode as IssueCode) : null;
    const customValue = typeof body?.customValue === 'string' ? body.customValue.trim() : '';

    let fixedCount = 0;

    if (mode === 'single') {
      if (!targetId || !issueCode) {
        return NextResponse.json({ error: 'id and issueCode are required' }, { status: 400 });
      }

      if (issueCode === 'CATEGORY_META_DESC') {
        const cat = await prisma.category.findUnique({ where: { id: targetId } });
        if (!cat) return NextResponse.json({ error: 'Category not found' }, { status: 404 });
        const nextDesc = customValue || suggestCategoryDescription(cat.name);
        await prisma.category.update({
          where: { id: cat.id },
          data: { seoDescription: nextDesc, description: cat.description || nextDesc },
        });
        fixedCount = 1;
      } else {
        const art = await prisma.article.findUnique({ where: { id: targetId } });
        if (!art) return NextResponse.json({ error: 'Article not found' }, { status: 404 });

        const updateData: Record<string, any> = {};
        if (issueCode === 'TITLE_LENGTH') {
          updateData.seoTitle = customValue || suggestSeoTitle(art.title, art.stateName, art.districtName);
        } else if (issueCode === 'MISSING_META_DESC') {
          const nextDesc =
            customValue ||
            suggestMetaDescription(art.title, art.shortDescription, art.content, art.stateName, art.districtName);
          updateData.seoDescription = nextDesc;
          if (!art.shortDescription || art.shortDescription.trim().length < 50) {
            updateData.shortDescription = nextDesc;
          }
        } else if (issueCode === 'MISSING_IMAGE_ALT') {
          updateData.imageAlt = customValue || suggestImageAlt(art.title, art.districtName, art.stateName);
        } else if (issueCode === 'THIN_CONTENT') {
          updateData.content =
            customValue ||
            suggestExpandedContent(art.title, art.shortDescription, art.content, art.stateName, art.districtName);
        }

        if (Object.keys(updateData).length > 0) {
          await prisma.article.update({ where: { id: art.id }, data: updateData });
          fixedCount = 1;
        }
      }

      return NextResponse.json({
        success: true,
        fixedCount,
        message: 'SEO issue analyzed and auto-fixed cleanly.',
      });
    }

    // Bulk Auto-Fix All
    const [articles, categories] = await Promise.all([
      prisma.article.findMany({ where: { isDeleted: false } }),
      prisma.category.findMany(),
    ]);

    for (const art of articles) {
      const updateData: Record<string, any> = {};
      const titleLen = (art.seoTitle || art.title || '').length;
      if (titleLen < 20 || titleLen > 80) {
        updateData.seoTitle = suggestSeoTitle(art.title, art.stateName, art.districtName);
      }

      const descLen = (art.seoDescription || art.shortDescription || '').trim().length;
      if (descLen < 50) {
        const nextDesc = suggestMetaDescription(
          art.title,
          art.shortDescription,
          art.content,
          art.stateName,
          art.districtName
        );
        updateData.seoDescription = nextDesc;
        if (!art.shortDescription || art.shortDescription.trim().length < 50) {
          updateData.shortDescription = nextDesc;
        }
      }

      if (art.featuredImage && (!art.imageAlt || art.imageAlt.trim().length < 5)) {
        updateData.imageAlt = suggestImageAlt(art.title, art.districtName, art.stateName);
      }

      const plainWords = stripHtmlText(art.content).split(/\s+/).filter(Boolean).length;
      if (plainWords < 200) {
        updateData.content = suggestExpandedContent(
          art.title,
          art.shortDescription,
          art.content,
          art.stateName,
          art.districtName
        );
      }

      if (Object.keys(updateData).length > 0) {
        await prisma.article.update({ where: { id: art.id }, data: updateData });
        fixedCount += 1;
      }
    }

    for (const cat of categories) {
      if (!cat.seoDescription && !cat.description) {
        const nextDesc = suggestCategoryDescription(cat.name);
        await prisma.category.update({
          where: { id: cat.id },
          data: { seoDescription: nextDesc, description: nextDesc },
        });
        fixedCount += 1;
      }
    }

    return NextResponse.json({
      success: true,
      fixedCount,
      message: `Auto-fixed SEO issues across ${fixedCount} item(s).`,
    });
  } catch (error) {
    console.error('SEO auto-fix error:', error);
    return safeServerError('Failed to auto-fix SEO issues');
  }
}

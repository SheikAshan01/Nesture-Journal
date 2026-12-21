import type { Prisma } from '@prisma/client';
import prisma from '@/lib/db';
import { evidence, phrases, overlap, passesDraftChecks } from './local-review';

const pending = { status: { in: ['DRAFT', 'PENDING_APPROVAL'] }, isDeleted: false };

// Background scans include direct imports and retry a check if a write failed or the draft changed.
export async function checkPendingDrafts() {
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT a.id FROM "Article" a
    WHERE a.status IN ('DRAFT','PENDING_APPROVAL') AND NOT a."isDeleted"
    AND NOT EXISTS (
      SELECT 1 FROM "ContentProcessingJob" j WHERE j."articleId"=a.id
      AND j."jobType"='DRAFT_CHECK' AND j."createdAt">=a."updatedDate"
    )
    ORDER BY a."updatedDate" DESC, a.id LIMIT 25`;
  return checkDrafts(rows.map((row) => row.id));
}

export async function checkSavedDraft(article: { id: string; status: string }) {
  if (!pending.status.in.includes(article.status)) return;
  try {
    await checkDrafts([article.id]);
  } catch {
    console.warn('Draft check deferred to scheduled job', article.id);
  }
}

export async function checkDrafts(ids: string[]) {
  if (!ids.length) return [];
  const rows = await assess(prisma, ids, false);
  const saved: typeof rows = [];
  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      // A concurrent edit invalidates this result. Lock before recording completion.
      const match = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Article" WHERE id=${row.id}
        AND "updatedDate"=(${row.updatedDate}::timestamptz AT TIME ZONE 'UTC')
        AND status IN ('DRAFT','PENDING_APPROVAL') AND NOT "isDeleted" FOR UPDATE`;
      if (!match.length) continue;
      const data = {
        status: row.passed ? 'PASSED' : 'HELD',
        result: JSON.stringify(row.report),
        createdAt: new Date(),
      };
      const id = 'draft-check:' + row.id;
      await tx.contentProcessingJob.upsert({
        where: { id },
        create: { id, articleId: row.id, jobType: 'DRAFT_CHECK', ...data },
        update: data,
      });
      saved.push(row);
    }
  });
  return saved;
}

export async function monitorServices() {
  const now = new Date(),
    day = new Date(now.toISOString().slice(0, 10)),
    month = new Date(day);
  month.setUTCDate(1);
  const spend = (gte: Date) =>
    prisma.aIUsageLedger.aggregate({ where: { createdAt: { gte } }, _sum: { estimatedCostUsd: true } });
  const [broken, budget, daily, monthly, python] = await Promise.all([
    prisma.sourceHealth.findMany({
      where: {
        OR: [
          { consecutiveFailures: { gt: 0 } },
          { status: { in: ['UNAVAILABLE', 'INVALID_FEED', 'ROBOTS_BLOCKED'] } },
        ],
      },
      select: {
        source: { select: { name: true } },
        status: true,
        lastHttpStatus: true,
        consecutiveFailures: true,
      },
      orderBy: { consecutiveFailures: 'desc' },
      take: 20,
    }),
    prisma.aIBudgetConfig.findUnique({ where: { id: 'default' } }),
    spend(day),
    spend(month),
    fetch((process.env.PYTHON_AI_ENGINE_URL || 'http://127.0.0.1:8000') + '/health', {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    })
      .then(async (r) => r.ok && (await r.json()).db === 'ok')
      .catch(() => false),
  ]);
  const usage = [
    { name: 'Today', spent: daily._sum.estimatedCostUsd || 0, limit: budget?.dailyBudgetUsd },
    { name: 'Month', spent: monthly._sum.estimatedCostUsd || 0, limit: budget?.monthlyBudgetUsd },
  ];

  const alerts = usage.filter(
    (x) => x.limit != null && x.spent >= (x.limit * (budget?.budgetSafetyPercent ?? 80)) / 100,
  );
  return { python, brokenSources: broken.length, budgetAlerts: alerts };
}

async function assess(db: Prisma.TransactionClient, ids: string[], publishing: boolean) {
  const items = await db.article.findMany({
    where: { ...(publishing ? { isDeleted:false } : pending), id: { in: ids } },
    select: {
      id: true,
      title: true,
      sourceName: true,
      sourceUrl: true,
      originalLanguage: true,
      originalSourceContent: true,
      originalSourceTitle: true,
      isAiGenerated: true,
      content: true,
      updatedDate: true,
      editorialReadiness: true,
      relevanceStatus: true,
      factCheckStatus: true,
      sourceContentStatus: true,
      imageStatus: true,
      imageRightsStatus: true,
    },
  });
  if (!items.length) return [];
  const others = await db.$queryRaw<Array<{ id: string; title: string; content: string }>>`
    SELECT id,title,left(content,16000) AS content FROM "Article"
    WHERE NOT "isDeleted" AND status!='ARCHIVED' ORDER BY "updatedDate" DESC,id LIMIT 200`;
  const [sources, costs] = await Promise.all([
    db.newsSource.findMany({
      where: { name: { in: items.map((x) => x.sourceName || '') } },
      include: { health: true },
    }),
    db.aIUsageLedger.groupBy({
      by: ['articleId'],
      where: { articleId: { in: items.map((x) => x.id) } },
      _sum: { estimatedCostUsd: true },
    }),
  ]);
  const pool = others.map((x) => ({ ...x, grams: phrases(x.content) }));
  const rows = items.map(({ content, originalSourceContent, ...x }) => {
    const src = sources.find((s) => s.name === x.sourceName);
    const score = src
      ? Math.max(0, Math.round(src.credibilityScore * 100) - 10 * (src.health?.consecutiveFailures || 0))
      : null;
    const grams = phrases(content);
    let duplicate = 0,
      match = '';
    for (const candidate of pool) {
      if (candidate.id === x.id) continue;
      const value = overlap(grams, candidate.grams);
      if (value > duplicate) {
        duplicate = value;
        match = candidate.title;
      }
    }
    const details = evidence(content, originalSourceContent, x.originalLanguage);
    const original = !x.isAiGenerated && !x.originalSourceTitle && !originalSourceContent && !x.sourceUrl && !x.sourceName;
    const passed = passesDraftChecks({
      manualOriginal: original,
      ...x,
      content,
      source: originalSourceContent,
      duplicate,
      score,
      health: src?.health?.status,
      ...details,
    });
    return {
      id: x.id,
      updatedDate: x.updatedDate,
      passed,
      report: {
        ...details,
        factCheckStatus: x.factCheckStatus,
        health: src?.health?.status,
        originality: 100 - duplicate,
        duplicate,
        match,
        score,
        cost: costs.find((c) => c.articleId === x.id)?._sum.estimatedCostUsd || 0,
      },
    };
  });

  return rows;
}

export class PublicationHold extends Error {
  constructor() {
    super('Publication blocked. Check the article text, source figures, language, duplicate content and image rights. Save as draft to keep edits.');
  }
}

// Run inside the write transaction so a failed check cannot expose an article.
export async function guardPublication(tx: Prisma.TransactionClient, article: {id:string; status:string}, previous?: {editorialReadiness:string; status:string}) {
  if (!['PUBLISHED','SCHEDULED'].includes(article.status)) return;
  if (previous && (previous.status === 'ARCHIVED' || ['PROCESSING','REJECTED','NEEDS_SOURCE'].includes(previous.editorialReadiness))) throw new PublicationHold();
  const [check] = await assess(tx,[article.id],true);
  if (!check?.passed) throw new PublicationHold();
}

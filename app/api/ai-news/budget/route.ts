import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';

export const dynamic = 'force-dynamic';

const BudgetUpdateSchema = z.object({
  aiEnabled: z.boolean().optional(),
  dailyBudgetUsd: z.union([z.number(), z.string()]).optional(),
  monthlyBudgetUsd: z.union([z.number(), z.string()]).optional(),
  maxCallsPerArticle: z.union([z.number(), z.string()]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: ['settings:manage', 'settings.edit'] });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => null);
    const parsed = BudgetUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid budget configuration payload' }, { status: 400 });
    }

    const { aiEnabled } = parsed.data;
    const rawDaily = parsed.data.dailyBudgetUsd;
    const rawMonthly = parsed.data.monthlyBudgetUsd;
    const rawMaxCalls = parsed.data.maxCallsPerArticle;

    const dailyBudgetUsd =
      rawDaily !== undefined && rawDaily !== '' && Number.isFinite(Number(rawDaily))
        ? Math.min(10000, Math.max(0, Number(rawDaily)))
        : undefined;
    const monthlyBudgetUsd =
      rawMonthly !== undefined && rawMonthly !== '' && Number.isFinite(Number(rawMonthly))
        ? Math.min(100000, Math.max(0, Number(rawMonthly)))
        : undefined;
    const maxCallsPerArticle =
      rawMaxCalls !== undefined && Number.isFinite(Number(rawMaxCalls))
        ? Math.min(5, Math.max(1, Math.round(Number(rawMaxCalls))))
        : undefined;

    const updated = await prisma.aIBudgetConfig.upsert({
      where: { id: 'default' },
      update: {
        ...(aiEnabled !== undefined ? { aiEnabled } : {}),
        ...(dailyBudgetUsd !== undefined ? { dailyBudgetUsd } : {}),
        ...(monthlyBudgetUsd !== undefined ? { monthlyBudgetUsd } : {}),
        ...(maxCallsPerArticle !== undefined ? { maxCallsPerArticle } : {}),
        updatedBy: auth.user.email,
      },
      create: {
        id: 'default',
        aiEnabled: aiEnabled ?? true,
        dailyBudgetUsd: dailyBudgetUsd ?? 2.0,
        monthlyBudgetUsd: monthlyBudgetUsd ?? 25.0,
        maxCallsPerArticle: maxCallsPerArticle ?? 2,
        updatedBy: auth.user.email,
      },
    });

    return NextResponse.json({ success: true, config: updated });
  } catch (error) {
    console.error('AI budget update error:', error);
    return safeServerError('Failed to update AI budget config');
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/auth/audit';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { sanitizePlainText } from '@/lib/security/sanitize';
import { getClientIp } from '@/lib/security/rate-limit';

const UpdateCategorySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  seoTitle: z.string().trim().max(160).nullable().optional(),
  seoDescription: z.string().trim().max(320).nullable().optional(),
});

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiAuth({ permission: 'category:manage' });
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = UpdateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid category update payload' }, { status: 400 });
    }

    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    const updated = await prisma.category.update({
      where: { id },
      data: {
        name: parsed.data.name !== undefined ? sanitizePlainText(parsed.data.name, 80) : existing.name,
        color: parsed.data.color !== undefined ? parsed.data.color : existing.color,
        description:
          parsed.data.description !== undefined
            ? parsed.data.description
              ? sanitizePlainText(parsed.data.description, 500)
              : null
            : existing.description,
        seoTitle:
          parsed.data.seoTitle !== undefined
            ? parsed.data.seoTitle
              ? sanitizePlainText(parsed.data.seoTitle, 160)
              : null
            : existing.seoTitle,
        seoDescription:
          parsed.data.seoDescription !== undefined
            ? parsed.data.seoDescription
              ? sanitizePlainText(parsed.data.seoDescription, 320)
              : null
            : existing.seoDescription,
      },
    });

    await logAuditEvent({
      userId: auth.user.id,
      action: 'CATEGORY_UPDATE',
      entityType: 'Category',
      entityId: id,
      details: { name: updated.name },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ success: true, category: updated });
  } catch (error) {
    console.error('Update category error:', error);
    return safeServerError('Failed to update category');
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiAuth({ permission: 'category:manage' });
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const existing = await prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { articles: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    if (existing._count.articles > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete category "${existing.name}". It is assigned to ${existing._count.articles} articles. Please reassign or delete those articles first.`,
        },
        { status: 400 }
      );
    }

    await prisma.category.delete({ where: { id } });

    await logAuditEvent({
      userId: auth.user.id,
      action: 'CATEGORY_DELETE',
      entityType: 'Category',
      entityId: id,
      details: { name: existing.name },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ success: true, message: 'Category deleted successfully.' });
  } catch (error) {
    console.error('Delete category error:', error);
    return safeServerError('Failed to delete category');
  }
}

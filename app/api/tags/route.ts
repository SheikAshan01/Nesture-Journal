import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { sanitizePlainText } from '@/lib/security/sanitize';

const CreateTagSchema = z.object({
  name: z.string().trim().min(1).max(60),
});

export async function GET() {
  try {
    const tags = await prisma.tag.findMany({
      include: {
        _count: { select: { articleTags: true } },
      },
      orderBy: { name: 'asc' },
    });
    return NextResponse.json({ tags });
  } catch (error) {
    console.error('Fetch tags error:', error);
    return safeServerError('Failed to fetch tags');
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: ['article:create', 'category:manage'] });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => null);
    const parsed = CreateTagSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid tag name is required' }, { status: 400 });
    }

    const name = sanitizePlainText(parsed.data.name, 60);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    if (!slug) {
      return NextResponse.json({ error: 'Invalid tag name' }, { status: 400 });
    }

    const tag = await prisma.tag.upsert({
      where: { slug },
      update: { name },
      create: { name, slug },
    });

    return NextResponse.json({ success: true, tag });
  } catch (error) {
    console.error('Save tag error:', error);
    return safeServerError('Failed to save tag');
  }
}

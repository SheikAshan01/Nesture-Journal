import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/auth/audit';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { sanitizePlainText } from '@/lib/security/sanitize';
import { getClientIp } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const CreateCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  color: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).optional().default('#008F5A'),
  description: z.string().trim().max(500).optional(),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(320).optional(),
});

const DEFAULT_CATEGORIES = [
  { name: 'Residential', slug: 'residential', description: 'Housing, villas, apartments & residential trends', color: '#008F5A' },
  { name: 'Commercial', slug: 'commercial', description: 'Grade-A offices, retail, coworking & leasing', color: '#0284C7' },
  { name: 'International', slug: 'international', description: 'Global property markets & cross-border capital', color: '#0284C7' },
  { name: 'Finance', slug: 'finance', description: 'REITs, mortgages, RBI rates & institutional PE', color: '#008F5A' },
  { name: 'Legal', slug: 'legal', description: 'RERA regulations, court rulings & compliance', color: '#D97706' },
  { name: 'Realty Tech', slug: 'realty-tech', description: 'PropTech, AI, smart buildings & digital titling', color: '#2563EB' },
  { name: 'Development', slug: 'development', description: 'Infrastructure corridors, airports & urban planning', color: '#008F5A' },
  { name: 'General', slug: 'general', description: 'Industry news, ESG & editorial analysis', color: '#4B5563' },
];

export async function GET() {
  try {
    let categories = await prisma.category.findMany({
      include: {
        subcategories: true,
        _count: { select: { articles: {where:{status:'PUBLISHED',isDeleted:false}} } },
      },
      orderBy: { name: 'asc' },
    });

    if (categories.length === 0) {
      for (const cat of DEFAULT_CATEGORIES) {
        await prisma.category.upsert({
          where: { slug: cat.slug },
          update: {},
          create: cat,
        }).catch(() => {});
      }
      categories = await prisma.category.findMany({
        include: {
          subcategories: true,
          _count: { select: { articles: {where:{status:'PUBLISHED',isDeleted:false}} } },
        },
        orderBy: { name: 'asc' },
      });
    }

    return NextResponse.json(
      { categories },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
    );
  } catch (error) {
    console.error('Fetch categories error:', error);
    return NextResponse.json({ categories: [], error: 'Failed to fetch categories' }, { status: 200 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: 'category:manage' });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => null);
    const parsed = CreateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid category name is required' }, { status: 400 });
    }

    const name = sanitizePlainText(parsed.data.name, 80);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    if (!slug) {
      return NextResponse.json({ error: 'Invalid category name' }, { status: 400 });
    }

    const existing = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
    if (existing) {
      return NextResponse.json({ error: 'A category with this name already exists' }, { status: 409 });
    }

    const cleanDescription = parsed.data.description ? sanitizePlainText(parsed.data.description, 500) : undefined;
    const category = await prisma.category.create({
      data: {
        name,
        slug,
        color: parsed.data.color,
        description: cleanDescription,
        seoTitle: parsed.data.seoTitle
          ? sanitizePlainText(parsed.data.seoTitle, 160)
          : `${name} Real Estate News & Insights | Nesture Journal`,
        seoDescription: parsed.data.seoDescription
          ? sanitizePlainText(parsed.data.seoDescription, 320)
          : cleanDescription,
      },
    });

    await logAuditEvent({
      userId: auth.user.id,
      action: 'CATEGORY_CREATE',
      entityType: 'Category',
      entityId: category.id,
      details: { name, slug },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ success: true, category }, { status: 201 });
  } catch (error) {
    console.error('Create category error:', error);
    return safeServerError('Failed to create category');
  }
}

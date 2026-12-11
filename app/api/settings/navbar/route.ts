import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { sanitizePlainText, sanitizeSafeHrefOrSrc } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';

const DEFAULT_NAV = [
  { label: 'Residential', href: '/category/residential', categorySlug: 'residential', order: 1, isVisible: true },
  { label: 'Commercial', href: '/category/commercial', categorySlug: 'commercial', order: 2, isVisible: true },
  { label: 'International', href: '/category/international', categorySlug: 'international', order: 3, isVisible: true },
  { label: 'Finance', href: '/category/finance', categorySlug: 'finance', order: 4, isVisible: true },
  { label: 'Legal', href: '/category/legal', categorySlug: 'legal', order: 5, isVisible: true },
  { label: 'Realty Tech', href: '/category/realty-tech', categorySlug: 'realty-tech', order: 6, isVisible: true },
  { label: 'Development', href: '/category/development', categorySlug: 'development', order: 7, isVisible: true },
  { label: 'General', href: '/category/general', categorySlug: 'general', order: 8, isVisible: true },
];

const NavbarCreateSchema = z.object({
  label: z.string().trim().min(1).max(80),
  href: z.string().trim().min(1).max(500),
  categorySlug: z.string().trim().max(120).nullable().optional(),
  isVisible: z.boolean().optional().default(true),
  isExternal: z.boolean().optional().default(false),
});

const NavbarPatchSchema = z.object({
  id: z.string().trim().min(1).max(100),
  isVisible: z.boolean().optional(),
  label: z.string().trim().min(1).max(80).optional(),
  href: z.string().trim().min(1).max(500).optional(),
  order: z.number().int().min(0).max(500).optional(),
});

export async function GET() {
  try {
    let items = await prisma.navbarItem.findMany({
      orderBy: { order: 'asc' },
    });

    if (items.length === 0) {
      for (const def of DEFAULT_NAV) {
        await prisma.navbarItem.create({ data: def });
      }
      items = await prisma.navbarItem.findMany({ orderBy: { order: 'asc' } });
    }

    return NextResponse.json({ items });
  } catch (error) {
    console.error('Navbar settings GET error:', error);
    return safeServerError('Failed to fetch navbar items.');
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: 'settings:manage' });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json().catch(() => null);
    const parsed = NavbarCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid label and href are required.' }, { status: 400 });
    }

    const safeHref = sanitizeSafeHrefOrSrc(parsed.data.href, { allowMailto: false });
    if (!safeHref) {
      return NextResponse.json({ error: 'Invalid or unsafe link href.' }, { status: 400 });
    }

    const count = await prisma.navbarItem.count();
    const newItem = await prisma.navbarItem.create({
      data: {
        label: sanitizePlainText(parsed.data.label, 80),
        href: safeHref,
        categorySlug: parsed.data.categorySlug || null,
        order: count + 1,
        isVisible: parsed.data.isVisible,
        isExternal: parsed.data.isExternal,
      },
    });

    return NextResponse.json({ success: true, item: newItem });
  } catch (error) {
    console.error('Navbar settings POST error:', error);
    return safeServerError('Failed to create navbar item.');
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: 'settings:manage' });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json().catch(() => null);
    const parsed = NavbarPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid item ID and fields are required.' }, { status: 400 });
    }

    const { id, isVisible, label, href, order } = parsed.data;
    const updateData: { isVisible?: boolean; label?: string; href?: string; order?: number } = {};
    if (typeof isVisible === 'boolean') updateData.isVisible = isVisible;
    if (label) updateData.label = sanitizePlainText(label, 80);
    if (href) {
      const safeHref = sanitizeSafeHrefOrSrc(href, { allowMailto: false });
      if (!safeHref) {
        return NextResponse.json({ error: 'Invalid or unsafe link href.' }, { status: 400 });
      }
      updateData.href = safeHref;
    }
    if (typeof order === 'number') updateData.order = order;

    const updated = await prisma.navbarItem.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ success: true, item: updated });
  } catch (error) {
    console.error('Navbar settings PATCH error:', error);
    return safeServerError('Failed to update navbar item.');
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: 'settings:manage' });
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Item ID required.' }, { status: 400 });
    }

    await prisma.navbarItem.delete({ where: { id } });
    return NextResponse.json({ success: true, message: 'Navbar item deleted.' });
  } catch (error) {
    console.error('Navbar settings DELETE error:', error);
    return safeServerError('Failed to delete navbar item.');
  }
}

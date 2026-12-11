import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/auth/audit';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { getClientIp } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const SiteSettingsSchema = z.object({
  siteName: z.string().trim().min(1).max(120).optional(),
  tagline: z.string().trim().max(300).optional(),
  logoUrl: z.string().trim().max(2048).nullable().optional(),
  faviconUrl: z.string().trim().max(2048).nullable().optional(),
  footerText: z.string().trim().max(500).optional(),
  contactEmail: z.string().trim().email().max(254).optional(),
  socialTwitter: z.string().trim().max(500).nullable().optional(),
  socialLinkedIn: z.string().trim().max(500).nullable().optional(),
  socialInstagram: z.string().trim().max(500).nullable().optional(),
  primaryColor: z.string().trim().max(40).optional(),
  accentColor: z.string().trim().max(40).optional(),
});

const SeoSettingsSchema = z.object({
  defaultTitle: z.string().trim().max(160).optional(),
  defaultDescription: z.string().trim().max(320).optional(),
  defaultOgImage: z.string().trim().max(2048).nullable().optional(),
  robotsTxt: z.string().max(4000).optional(),
  googleAnalyticsId: z.string().trim().max(80).nullable().optional(),
  sitemapEnabled: z.boolean().optional(),
});

export async function GET() {
  try {
    const auth = await requireApiAuth({ permission: 'settings:manage' });
    if (auth.errorResponse) return auth.errorResponse;

    const [siteSettings, seoSettings] = await Promise.all([
      prisma.siteSettings.findFirst(),
      prisma.sEOSettings.findFirst(),
    ]);

    return NextResponse.json({ siteSettings, seoSettings });
  } catch (error) {
    console.error('Settings fetch error:', error);
    return safeServerError('Failed to fetch settings');
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: 'settings:manage' });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid settings payload' }, { status: 400 });
    }

    let updatedSite;
    let updatedSeo;

    if (body.siteSettings) {
      const parsedSite = SiteSettingsSchema.safeParse(body.siteSettings);
      if (!parsedSite.success) {
        return NextResponse.json({ error: 'Invalid siteSettings fields' }, { status: 400 });
      }
      updatedSite = await prisma.siteSettings.upsert({
        where: { id: 'default' },
        update: parsedSite.data,
        create: { id: 'default', ...parsedSite.data },
      });
    }

    if (body.seoSettings) {
      const parsedSeo = SeoSettingsSchema.safeParse(body.seoSettings);
      if (!parsedSeo.success) {
        return NextResponse.json({ error: 'Invalid seoSettings fields' }, { status: 400 });
      }
      updatedSeo = await prisma.sEOSettings.upsert({
        where: { id: 'default' },
        update: parsedSeo.data,
        create: { id: 'default', ...parsedSeo.data },
      });
    }

    await logAuditEvent({
      userId: auth.user.id,
      action: 'SETTINGS_UPDATE',
      entityType: 'Settings',
      entityId: 'default',
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({
      success: true,
      siteSettings: updatedSite,
      seoSettings: updatedSeo,
    });
  } catch (error) {
    console.error('Settings update error:', error);
    return safeServerError('Failed to update settings');
  }
}

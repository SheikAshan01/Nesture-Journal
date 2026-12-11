import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import prisma from '@/lib/db';
import { DEFAULT_THEME, normalizeTheme } from '@/lib/theme';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { logAuditEvent } from '@/lib/auth/audit';
import { getClientIp } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const settings = await prisma.siteSettings.findUnique({
      where: { id: 'default' },
    });

    let theme = DEFAULT_THEME;
    if (settings?.themeConfig) {
      try {
        const parsed = JSON.parse(settings.themeConfig);
        theme = normalizeTheme(parsed);
      } catch {
        // fallback to default if malformed
      }
    }

    return NextResponse.json(
      { theme, source: settings?.themeConfig ? 'database' : 'default' },
      {
        headers: {
          'Cache-Control': 'no-store, max-age=0, must-revalidate',
        },
      }
    );
  } catch (err) {
    console.error('Error fetching theme:', err);
    return NextResponse.json(
      { theme: DEFAULT_THEME, source: 'fallback' },
      {
        headers: {
          'Cache-Control': 'no-store, max-age=0, must-revalidate',
        },
      }
    );
  }
}

async function handleThemeUpdate(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: 'settings:manage' });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => null);
    const theme = body?.theme;

    if (!theme || typeof theme !== 'object') {
      return NextResponse.json({ error: 'Missing theme data' }, { status: 400 });
    }

    const updatedTheme = {
      ...normalizeTheme(theme),
      updatedAt: new Date().toISOString(),
    };

    const themeString = JSON.stringify(updatedTheme);

    await prisma.siteSettings.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        themeConfig: themeString,
      },
      update: {
        themeConfig: themeString,
      },
    });

    await logAuditEvent({
      userId: auth.user.id,
      action: 'THEME_UPDATE',
      entityType: 'SiteSettings',
      entityId: 'default',
      ipAddress: getClientIp(req),
    });

    try {
      revalidatePath('/', 'layout');
      revalidatePath('/');
      revalidatePath('/articles');
      revalidatePath('/admin');
    } catch (e) {
      console.warn('Revalidation notice:', e);
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Theme and layout configuration published successfully.',
        theme: updatedTheme,
      },
      {
        headers: {
          'Cache-Control': 'no-store, max-age=0, must-revalidate',
        },
      }
    );
  } catch (err) {
    console.error('Error saving theme:', err);
    return safeServerError('Failed to update theme configuration');
  }
}

export async function PUT(req: NextRequest) {
  return handleThemeUpdate(req);
}

export async function POST(req: NextRequest) {
  return handleThemeUpdate(req);
}

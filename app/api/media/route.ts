import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { processAndSaveImage } from '@/lib/media/storage';
import { logAuditEvent } from '@/lib/auth/audit';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { getClientIp } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ roles: ['SUPER_ADMIN', 'EDITOR', 'ADMIN'] });
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('q')?.trim().slice(0, 100);

    const where: any = {};
    if (search) {
      where.OR = [
        { filename: { contains: search, mode: 'insensitive' } },
        { alt: { contains: search, mode: 'insensitive' } },
        { caption: { contains: search, mode: 'insensitive' } },
      ];
    }

    const images = await prisma.articleImage.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return NextResponse.json({ images });
  } catch (error) {
    console.error('Fetch media error:', error);
    return safeServerError('Failed to retrieve media');
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: ['media:upload', 'media:manage'] });
    if (auth.errorResponse) return auth.errorResponse;

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const altText = ((formData.get('alt') as string) || '').slice(0, 250);

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    let processed;
    try {
      processed = await processAndSaveImage(buffer, file.name, file.type, altText);
    } catch (validationErr: any) {
      const msg = String(validationErr?.message || '');
      if (
        msg.includes('Unsupported image type') ||
        msg.includes('Unsupported media type') ||
        msg.includes('exceeds maximum') ||
        msg.includes('Input buffer contains unsupported image format')
      ) {
        return NextResponse.json({ error: msg }, { status: 400 });
      }
      throw validationErr;
    }

    await logAuditEvent({
      userId: auth.user.id,
      action: 'MEDIA_UPLOAD',
      entityType: 'ArticleImage',
      entityId: processed.id,
      details: {
        filename: processed.filename,
        originalSize: processed.originalSize,
        fileSize: processed.fileSize,
        savedPercent: processed.savedPercent,
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      {
        success: true,
        media: processed,
        originalSize: processed.originalSize,
        fileSize: processed.fileSize,
        savedPercent: processed.savedPercent,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Media upload error:', error);
    return safeServerError('Failed to upload media');
  }
}

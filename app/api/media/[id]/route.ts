import { NextRequest, NextResponse } from 'next/server';
import { deleteMedia } from '@/lib/media/storage';
import { logAuditEvent } from '@/lib/auth/audit';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { getClientIp } from '@/lib/security/rate-limit';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiAuth({ permission: ['media:upload', 'media:manage'] });
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const success = await deleteMedia(id);

    if (!success) {
      return NextResponse.json({ error: 'Media not found' }, { status: 404 });
    }

    await logAuditEvent({
      userId: auth.user.id,
      action: 'MEDIA_DELETE',
      entityType: 'ArticleImage',
      entityId: id,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ success: true, message: 'Media deleted successfully' });
  } catch (error) {
    console.error('Delete media error:', error);
    return safeServerError('Failed to delete media');
  }
}

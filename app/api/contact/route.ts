import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
const form = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  subject: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(5000),
});
export async function POST(req: NextRequest) {
  if (!checkRateLimit('contact:' + getClientIp(req), 5, 600000).allowed)
    return NextResponse.json({ error: 'Please try again later.' }, { status: 429 });
  const parsed = form.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: 'Check all fields and your email address.' }, { status: 400 });
  await prisma.$transaction(async (tx) => {
    await tx.enquiry.create({ data: parsed.data });
    if (process.env.CONTACT_INBOX)
      await tx.mailJob.create({
        data: {
          recipient: process.env.CONTACT_INBOX,
          subject: 'New editorial enquiry',
          body: Object.values(parsed.data).join('\n'),
          kind: 'CONTACT',
        },
      });
  });
  return NextResponse.json({ success: true }, { status: 201 });
}

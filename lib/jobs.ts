import { checkPendingDrafts, monitorServices } from './draft-checks';
import prisma from '@/lib/db';
import nodemailer from 'nodemailer';

export async function runJobs() {
  const now = new Date();
  const due = await prisma.scheduledPost.findMany({
    where: { status: 'PENDING', scheduledFor: { lte: now } },
    orderBy: { scheduledFor: 'asc' },
    take: 100,
  });
  let published = 0;
  for (const item of due) {
    published += await prisma.$transaction(async (tx) => {
      const match = { id: item.id, status: 'PENDING', scheduledFor: item.scheduledFor };
      const result = await tx.article.updateMany({
        where: {
          id: item.articleId,
          status: 'SCHEDULED',
          isDeleted: false,
          relevanceStatus: 'RELEVANT',
          editorialReadiness: { not: 'REJECTED' },
          scheduledPost: { is: match },
        },
        data: { status: 'PUBLISHED', publicationDate: now, editorialReadiness: 'PUBLISHED' },
      });
      const claimed = await tx.scheduledPost.updateMany({
        where: match,
        data: { status: result.count ? 'PROCESSED' : 'CANCELLED' },
      });
      if (result.count && !claimed.count) throw new Error('Schedule changed during publishing');
      return result.count;
    });
  }
  const checked = await checkPendingDrafts()
    .then((rows) => rows.length)
    .catch((error) => {
      console.error('Draft checks failed', error);
      return null;
    });
  const monitoring = await monitorServices().catch(() => null);
  let sent = 0,
    failed = 0;
  if (!process.env.SMTP_URL || !process.env.MAIL_FROM)
    return { published, checked, monitoring, mail: 'waiting for SMTP configuration' };
  const transport = nodemailer.createTransport(process.env.SMTP_URL);
  const jobs = await prisma.mailJob.findMany({
    where: { status: { in: ['QUEUED', 'SENDING'] }, nextTry: { lte: now } },
    orderBy: { createdAt: 'asc' },
    take: 20,
  });
  for (const job of jobs) {
    const claim = await prisma.mailJob.updateMany({
      where: { id: job.id, status: job.status, nextTry: job.nextTry },
      data: { status: 'SENDING', nextTry: new Date(Date.now() + 900000), attempts: { increment: 1 } },
    });
    if (!claim.count) continue;
    try {
      const user =
        job.kind === 'CONTACT'
          ? null
          : await prisma.newsletterSubscriber.findUnique({ where: { email: job.recipient } });
      const valid =
        job.kind === 'CONTACT' ||
        (user &&
          (job.kind === 'CONFIRM'
            ? user.status === 'PENDING' &&
              user.confirmUntil &&
              user.confirmUntil > now &&
              job.body.includes(user.token)
            : user.status === 'ACTIVE' && user.consentGiven && job.body.includes(user.token)));
      if (valid) {
        await transport.sendMail({
          from: process.env.MAIL_FROM,
          to: job.recipient,
          subject: job.subject,
          text: job.body,
        });
        sent++;
      }
      await prisma.mailJob.update({
        where: { id: job.id },
        data: { status: valid ? 'SENT' : 'CANCELLED', body: '' },
      });
    } catch {
      failed++;
      await prisma.mailJob.update({
        where: { id: job.id },
        data: {
          status: job.attempts >= 4 ? 'FAILED' : 'QUEUED',
          nextTry: new Date(Date.now() + 60000 * 2 ** job.attempts),
        },
      });
    }
  }
  return { published, checked, monitoring, sent, failed };
}

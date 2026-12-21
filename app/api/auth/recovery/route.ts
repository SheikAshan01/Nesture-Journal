import { NextRequest, NextResponse } from 'next/server';
import { randomBytes, createHash } from 'node:crypto';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import db from '@/lib/db';
import { hashPassword } from '@/lib/auth/session';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

const digest = (value:string) => createHash('sha256').update(value).digest('hex');
const reply = (message:string,status=200) => NextResponse.json({message},{status,headers:{'Cache-Control':'no-store'}});
const accepted = 'If this email is registered, a recovery link will arrive shortly.';
export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!checkRateLimit('recover:'+ip,6,900000).allowed) return reply('Try again later.',429);
  const body = await req.json().catch(()=>null);
  if (body?.token) {
    const parsed=z.object({token:z.string().regex(/^[a-f0-9]{64}$/),password:z.string().min(12).max(72).refine(p=>Buffer.byteLength(p)<=72)}).safeParse(body);
    if(!parsed.success) return reply('Use a valid link and a password of at least 12 characters, at most 72 bytes.',400);
    const hash=digest(parsed.data.token);
    const passwordHash=await hashPassword(parsed.data.password);
    const changed=await db.$transaction(async tx=>{
      const [request]=await tx.$queryRaw<{userId:string;accountVersion:Date}[]>`
        DELETE FROM "AdminRecovery" WHERE digest=${hash} AND "expiresAt">now() RETURNING "userId","accountVersion"`;
      if(!request) return false;
      const result=await tx.user.updateMany({where:{id:request.userId,isActive:true,updatedAt:request.accountVersion},data:{passwordHash}});
      if(!result.count) return false;
      await tx.session.deleteMany({where:{userId:request.userId}});
      await tx.auditLog.create({data:{userId:request.userId,action:'PASSWORD_RESET',entityType:'User',entityId:request.userId,ipAddress:ip}});
      return true;
    });
    return changed ? reply('Password changed. Sign in again.') : reply('This link is invalid or expired.',400);
  }
  if(!process.env.SMTP_URL || !process.env.MAIL_FROM || !process.env.APP_URL)
    return reply('Email recovery is not configured. Contact the site owner.',503);
  const origin=new URL(process.env.APP_URL);
  if(origin.protocol!=='https:' && !['127.0.0.1','localhost'].includes(origin.hostname))return reply('Recovery needs HTTPS.',503);
  const email=z.string().trim().email().max(254).safeParse(body?.email);
  if(!email.success)return reply('Enter a valid email address.',400);
  const address=email.data.toLowerCase();
  if(!checkRateLimit('recovery-email:'+digest(address),2,900000).allowed)return reply(accepted);
  const user=await db.user.findUnique({where:{email:address},select:{id:true,isActive:true,updatedAt:true}});
  if(user?.isActive){
    const token=randomBytes(32).toString('hex');
    const hash=digest(token);
    await db.$executeRaw`INSERT INTO "AdminRecovery" ("userId",digest,"expiresAt","accountVersion")
      VALUES (${user.id},${hash},now()+interval '15 minutes',${user.updatedAt}::timestamptz AT TIME ZONE 'UTC')
      ON CONFLICT ("userId") DO UPDATE SET digest=excluded.digest,"expiresAt"=excluded."expiresAt","accountVersion"=excluded."accountVersion"`;
    try{
      await nodemailer.createTransport(process.env.SMTP_URL).sendMail({from:process.env.MAIL_FROM,to:address,
        subject:'Nesture Journal password recovery',text:'Open this one-time link within 15 minutes to change your password. If you did not request this, ignore this email.\n'+origin.origin+'/admin/login#reset='+token});
    }catch{
      await db.$executeRaw`DELETE FROM "AdminRecovery" WHERE digest=${hash}`;
      console.error('Admin recovery delivery failed');
    }
  }
  return reply(accepted);
}

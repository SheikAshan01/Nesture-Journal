import {NextResponse} from 'next/server';
import {stat} from 'node:fs/promises';
import path from 'node:path';
import db from '@/lib/db';
import {requireApiAuth} from '@/lib/security/api-helpers';
export const dynamic='force-dynamic';

export async function GET(){
  const auth=await requireApiAuth({});
  if(auth.errorResponse)return auth.errorResponse;
  const now=Date.now();
  const since=new Date(now-86400000);
  const [runs,dbStats,queue,failed,undated,storage,backup]=await Promise.all([
    db.scrapeRun.findMany({where:{startedAt:{gte:since},runType:{startsWith:'SCHEDULED'}},
      select:{startedAt:true,status:true,districtsScanned:true},orderBy:{startedAt:'desc'},take:300}),
    db.$queryRaw<{size:string}[]>`SELECT pg_size_pretty(pg_database_size(current_database())) AS size`,
    db.scheduledPost.findMany({where:{status:'PENDING',article:{isDeleted:false,status:'SCHEDULED'}},
      orderBy:{scheduledFor:'asc'},take:30,select:{articleId:true,scheduledFor:true,article:{select:{title:true}}}}),
    db.mailJob.count({where:{status:'FAILED'}}),
    db.article.findMany({where:{isDeleted:false,status:'PUBLISHED',publicationDate:null},take:10,select:{id:true,title:true}}),
    db.$queryRaw<{working:number;broken:number}[]>`SELECT count(*) FILTER (WHERE status='HEALTHY')::int AS working,
      count(*) FILTER (WHERE status IN ('UNAVAILABLE','INVALID_FEED','ROBOTS_BLOCKED'))::int AS broken FROM "SourceHealth"`,
    stat(path.join(process.env.CMS_BACKUP_DIR || path.join(process.cwd(),'backups/encrypted'),new Date().toISOString().slice(0,10)+'.nj')).catch(()=>null)
  ]);
  const slots=new Set(runs.filter(r=>r.status==='COMPLETED').map(r=>Math.floor(+r.startedAt/600000)));
  return NextResponse.json({last:runs[0], slots:slots.size,failedRuns:runs.filter(r=>r.status==='FAILED').length,
    next:new Date((Math.floor(now/600000)+1)*600000),size:dbStats[0].size,queue,failed,undated,
    sources:storage[0],backup:backup?.mtime, mail:!!(process.env.SMTP_URL && process.env.MAIL_FROM),mfa:!!process.env.ADMIN_TOTP_SECRET},
    {headers:{'Cache-Control':'private, no-store'}});
}

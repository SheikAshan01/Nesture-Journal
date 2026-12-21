import {expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
import {randomUUID} from 'node:crypto';
import db from '@/lib/db';
import {POST as recover} from '@/app/api/auth/recovery/route';
import {POST as subscribe,PATCH as respond} from '@/app/api/newsletter/route';
import {runJobs} from '@/lib/jobs';
import {verifyPassword} from '@/lib/auth/session';

const mail=vi.hoisted(()=>vi.fn(async (_message:{text:string})=>({})));
vi.mock('nodemailer',()=>({default:{createTransport:()=>({sendMail:mail})}}));
const url=new URL(process.env.DATABASE_URL_POOLED||process.env.DATABASE_URL||'http://localhost');
const isolated=['localhost','127.0.0.1'].includes(url.hostname) && url.pathname==='/nj_qa_customizer_1912';
function request(data:object){
  return new NextRequest('http://localhost/api/test',{method:'POST',body:JSON.stringify(data),headers:{'Content-Type':'application/json'}});
}
it.skipIf(!isolated)('one-time recovery invalidates all sessions and newsletter links rotate',async()=>{
  vi.stubEnv('SMTP_URL','smtp://localhost:2525');
  vi.stubEnv('MAIL_FROM','qa@example.org');
  vi.stubEnv('APP_URL','http://localhost:3147');
  const email=randomUUID()+'@example.org';
  const role=await db.role.findFirstOrThrow();
  const user=await db.user.create({data:{name:'Recovery QA',email,passwordHash:'unused',roleId:role.id}});
  try{
    await db.session.create({data:{userId:user.id,token:randomUUID(),expiresAt:new Date(Date.now()+60000)}});
    expect((await recover(request({email}))).ok).toBe(true);
    const token=mail.mock.calls[0][0].text.split('#reset=')[1];
    const password=randomUUID();
    expect((await recover(request({password,token}))).ok).toBe(true);
    expect((await recover(request({password,token}))).status).toBe(400);
    expect(await db.session.count({where:{userId:user.id}})).toBe(0);
    expect(await verifyPassword(password,(await db.user.findUniqueOrThrow({where:{id:user.id}})).passwordHash)).toBe(true);
    expect((await subscribe(request({email}))).ok).toBe(true);
    await runJobs();
    const pending=await db.newsletterSubscriber.findUniqueOrThrow({where:{email}});
    expect(mail.mock.calls.some(([msg])=>msg.text.includes(pending.token))).toBe(true);
    expect((await respond(request({action:'confirm',token:pending.token}))).ok).toBe(true);
    const active=await db.newsletterSubscriber.findUniqueOrThrow({where:{email}});
    expect(active.status).toBe('ACTIVE');
    expect(active.token).not.toBe(pending.token);
    expect((await respond(request({action:'unsubscribe',token:active.token}))).ok).toBe(true);
  }finally{
    await db.mailJob.deleteMany({where:{recipient:email}});
    await db.newsletterSubscriber.deleteMany({where:{email}});
    await db.auditLog.deleteMany({where:{userId:user.id}});
    await db.session.deleteMany({where:{userId:user.id}});
    await db.user.delete({where:{id:user.id}});
    vi.unstubAllEnvs();
  }
},30000);
it.skipIf(!isolated)('due jobs publish a clean story and return held content to drafts',async()=>{
  const base=await db.article.findFirstOrThrow({where:{status:'PUBLISHED',isDeleted:false}});
  const ids=[randomUUID(),randomUUID()];
  try{
    for(const [i,id] of ids.entries()){
      const text=i?'Housing investment increased 35% in the coast district.':'The local housing board announced a pilot for low income renters near the railway interchange.';
      await db.article.create({data:{...base,id,slug:id,title:'Schedule QA '+id,content:text,
        status:'SCHEDULED',publicationDate:null,editorialReadiness:'READY_FOR_REVIEW',relevanceStatus:'RELEVANT',
        originalLanguage:'en',sourceName:null,sourceUrl:'https://example.org/'+id,originalSourceContent:i?'Housing investment increased 25% in the coast district.':text,
        imageRightsStatus:'IMAGE_UNAVAILABLE',imageStatus:'PLACEHOLDER',factCheckStatus:'UNCHECKED',sourceContentStatus:'FULL_SOURCE'}});
      await db.scheduledPost.create({data:{articleId:id,scheduledFor:new Date(Date.now()-10000)}});
    }
    await runJobs();
    expect((await db.article.findUniqueOrThrow({where:{id:ids[0]}})).status).toBe('PUBLISHED');
    expect((await db.article.findUniqueOrThrow({where:{id:ids[1]}})).status).toBe('DRAFT');
  }finally{await db.article.deleteMany({where:{id:{in:ids}}})}
},30000);

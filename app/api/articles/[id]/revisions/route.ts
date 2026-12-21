import {NextRequest, NextResponse} from 'next/server';
import db from '@/lib/db';
import {requireApiAuth} from '@/lib/security/api-helpers';

export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const auth=await requireApiAuth({permission:'article:edit'});
  if(auth.errorResponse)return auth.errorResponse;
  const {id}=await params;
  const version=request.nextUrl.searchParams.get('version');
  const data=version
    ? await db.$queryRaw`SELECT snapshot FROM "ArticleRevision" WHERE "articleId"=${id} AND id=${version}`
    : await db.$queryRaw`SELECT id,"savedAt",snapshot->>'title' AS title FROM "ArticleRevision"
      WHERE "articleId"=${id} ORDER BY "savedAt" DESC LIMIT 30`;
  return NextResponse.json(data,{headers:{'Cache-Control':'private, no-store'}});
}

import { NextResponse } from 'next/server';
import {getCurrentUser,destroySession} from '@/lib/auth/session';
import db from '@/lib/db';

export async function DELETE(){
  const user=await getCurrentUser();
  if(!user)return NextResponse.json({error:'Sign in first'},{status:401});
  await db.session.deleteMany({where:{userId:user.id}});
  await destroySession();
  return NextResponse.json({success:true});
}

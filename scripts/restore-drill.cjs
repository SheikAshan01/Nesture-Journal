// Restore to an empty disposable local database. Never use the configured DB as the restore target.
const { Client } = require('pg');
const { execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
require('@next/env').loadEnvConfig(process.cwd(),true);
const url = new URL(process.env.DATABASE_URL);
if (!['localhost','127.0.0.1'].includes(url.hostname))throw Error('Local PostgreSQL only');
const name = 'nj_restore_test_'+randomBytes(8).toString('hex');
const snapshot=process.argv[2];
if(!snapshot)throw Error('Supply an encrypted .nj snapshot');
const python=process.env.CMS_BACKUP_PYTHON || (process.platform==='win32'?'services/ai_engine/.venv/Scripts/python.exe':'services/ai_engine/.venv/bin/python');
const client=new Client({connectionString:url.href});
(async()=>{
  await client.connect();
  await client.query('CREATE DATABASE "'+name+'"');
  try{
    url.pathname='/'+name;
    url.search='';
    const env={...process.env, DATABASE_URL:url.href,DATABASE_URL_POOLED:url.href,POSTGRES_URL:url.href};
    execFileSync(process.execPath,[path.resolve('node_modules/prisma/build/index.js'),'migrate','deploy'],{env,stdio:'inherit'});
    execFileSync(python,['scripts/backup-cms.py','--restore',snapshot],{
      env:{...process.env,RESTORE_DATABASE_URL:url.href},stdio:'inherit'
    });
  }finally{
    await client.query('DROP DATABASE "'+name+'"');
  }
})().catch(()=>{console.error('Restore drill failed');process.exitCode=1}).finally(()=>client.end());

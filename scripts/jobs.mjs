import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';
import nextEnv from '@next/env';
nextEnv.loadEnvConfig(process.cwd());
const base = process.env.APP_URL || 'http://localhost:3000';
if (!process.env.CRON_SECRET) throw new Error('Set CRON_SECRET in .env');

const active = new Set();
const run = promisify(execFile);
async function refreshDirectory() {
  const python = process.platform === 'win32'
    ? 'services/ai_engine/.venv/Scripts/python.exe'
    : 'services/ai_engine/.venv/bin/python';
  if (!existsSync(python) || !existsSync('backups/property-feed') ||
      existsSync('services/ai_engine/.collection_paused')) return;
  const options = { windowsHide: true, timeout: 120000 };
  const feeds = await run(python, ['scripts/index-collected-feeds.py'], options);
  const collected = await run(python, ['scripts/collect-property-gal.py', '--recent'], options)
    .catch(() => ({stdout:''}));
  if (!/^\d{14} [1-9]/m.test(collected.stdout) && !/domains [1-9]/.test(feeds.stdout)) return;
  const imported = await run(process.execPath, ['scripts/import-property-news.cjs'], options);
  console.log('Publisher directory updated', imported.stdout.trim());
}
async function invoke(path, timeout) {
  if (active.has(path)) return;
  active.add(path);
  try {
    const response = await fetch(new URL(path, base), {
      headers: { Authorization: 'Bearer ' + process.env.CRON_SECRET },
      redirect: 'error',
      signal: AbortSignal.timeout(timeout),
    });
    const result = await response.json();
    console.log(new Date().toISOString(), path, response.status,
      result.result?.status ?? '', result.result?.worldwide?.status ?? '');
    if (response.ok && path.includes('scrape') && result.result?.status === 'QUEUED' &&
        new Date().getUTCMinutes() < 10) {
      await refreshDirectory().catch(() => console.error('Directory refresh deferred'));
    }
  } catch {
    console.error('Job request failed', path);
  } finally {
    active.delete(path);
  }
}

let backupDay = '';
let lastBackupAttempt = 0;
let backupRunning = false;
async function dailyBackup(){
  const today = new Date().toISOString().slice(0,10);
  if (today===backupDay || Date.now()-lastBackupAttempt<3600000 || backupRunning || process.env.CMS_BACKUP_DISABLED==='true') return;
  const python = process.env.CMS_BACKUP_PYTHON || (process.platform==='win32'
    ? 'services/ai_engine/.venv/Scripts/python.exe' : 'services/ai_engine/.venv/bin/python');
  backupRunning=true;
  lastBackupAttempt=Date.now();
  try {
    const result = await run(python,['scripts/backup-cms.py'],{windowsHide:true,timeout:600000});
    console.log(result.stdout.trim());
    backupDay=today;
  } catch { console.error('Daily encrypted backup failed. Check the database, Python and backup key.'); }
  finally { backupRunning=false; }
}

let lastSlot = Math.floor(Date.now() / 600000);
function tick() {
  const slot = Math.floor(Date.now() / 600000);
  void invoke('/api/jobs', 55000);
  void dailyBackup();
  if (slot !== lastSlot) {
    lastSlot = slot;
    void invoke('/api/sources/scrape?cron=1', 590000);
  }
  setTimeout(tick, 60000 - Date.now() % 60000 + 100);
}
tick();

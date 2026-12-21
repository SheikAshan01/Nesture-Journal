require('@next/env').loadEnvConfig(process.cwd(),true);
process.env.CRON_SECRET ||= require('node:crypto').randomBytes(32).toString('hex');
process.env.ALLOW_EXTERNAL_AI='false';
process.env.NEXTJS_BASE_URL='http://localhost:3000';
const { spawn } = require('child_process');
const net = require('net');
const path = require('path');
const fs = require('fs');

const PORT = 5432;

function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(1000);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      resolve(false);
    });
    socket.connect(port, '127.0.0.1');
  });
}

async function ensurePostgres() {
  const isOpen = await isPortOpen(PORT);
  if (isOpen) {
    console.log('[PostgreSQL Engine] ✓ Port 5432 is already active & accepting connections.');
    return;
  }

  console.log('[PostgreSQL Engine] ⚡ Starting local PostgreSQL cluster on port 5432...');
  const dbServerScript = path.resolve(__dirname, 'db-server.js');

  const child = spawn(process.execPath, [dbServerScript, 'start', '--daemon'], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();

  // Poll port 5432 until ready
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await isPortOpen(PORT)) {
      console.log('[PostgreSQL Engine] ✓ PostgreSQL started successfully on port 5432.');
      return;
    }
  }

  throw new Error('Timed out waiting for PostgreSQL to start on port 5432.');
}

async function ensurePythonAiEngine() {
  const aiPort = 8000;
  if (await isPortOpen(aiPort)) {
    console.log('[Python AI Engine] ✓ Port 8000 is already active & accepting connections.');
    return null;
  }

  const aiDir = path.resolve(__dirname, '../services/ai_engine');
  const venvPython =
    process.platform === 'win32'
      ? path.join(aiDir, '.venv', 'Scripts', 'python.exe')
      : path.join(aiDir, '.venv', 'bin', 'python');

  if (!fs.existsSync(venvPython)) {
    console.warn('[Python AI Engine] ⚠ .venv not found at services/ai_engine/.venv — skipping AI engine startup.');
    return null;
  }

  console.log('[Python AI Engine] ⚡ Starting FastAPI AI Engine on port 8000...');
  const pyProc = spawn(
    venvPython,
    ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', String(aiPort)],
    {
      cwd: aiDir,
      stdio: 'pipe',
      env: {
        ...process.env,
        PYTHONUNBUFFERED:'1',
        ...(process.env.DATABASE_URL ? {DATABASE_URL:process.env.DATABASE_URL.replace('@localhost:', '@127.0.0.1:')} : {}),
        PGCONNECT_TIMEOUT:'5',
      },
    }
  );

  pyProc.stdout.on('data', (d) => {
    const msg = d.toString().trim();
    if (msg) console.log(`[Python AI] ${msg}`);
  });
  pyProc.stderr.on('data', (d) => {
    const msg = d.toString().trim();
    if (msg && !msg.includes('DependencyWarning')) console.log(`[Python AI] ${msg}`);
  });

  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await isPortOpen(aiPort)) {
      console.log('[Python AI Engine] ✓ FastAPI AI Engine ready on http://127.0.0.1:8000');
      return pyProc;
    }
  }

  console.warn('[Python AI Engine] ⚠ Timed out waiting for port 8000; Next.js will use DB fallback mode.');
  return pyProc;
}

async function main() {
  console.log('\n========================================================================');
  console.log('   NESTURE JOURNAL — FULL-STACK UNIFIED DEVELOPMENT ENVIRONMENT        ');
  console.log('========================================================================');
  console.log(' [1/4] Database Engine  : PostgreSQL 19 (Port 5432, Local)');
  console.log(' [2/4] Python AI Engine : FastAPI India Real Estate AI (Port 8000)');
  console.log(' [3/4] Backend Core     : Next.js Route Handlers & Internal REST APIs');
  console.log(' [4/4] Frontend Portal  : Next.js App Router (React, Tailwind CSS, Lucide)');
  console.log('========================================================================\n');

  try {
    await ensurePostgres();
  } catch (err) {
    console.error('[Startup Error] Failed to start PostgreSQL:', err.message);
    process.exit(1);
  }

  const pyProc = await ensurePythonAiEngine();

  console.log('\n[Full-Stack] Launching Next.js Server (Frontend + Backend APIs)...');
  console.log('[Full-Stack] Website  -> http://localhost:3000');
  console.log('[Full-Stack] Admin    -> http://localhost:3000/admin');
  console.log('[Full-Stack] AI Desk  -> http://localhost:3000/admin/ai-intelligence');
  console.log('[Full-Stack] AI API   -> http://127.0.0.1:8000/health\n');

  const nextDev = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'dev', '--hostname', '127.0.0.1', '--port', '3000'], {
    stdio:'inherit',cwd:path.resolve(__dirname,'..'),env:process.env,
  });

  const scheduler=spawn(process.execPath,['scripts/jobs.mjs'],{stdio:'inherit',env:{...process.env,APP_URL:'http://127.0.0.1:3000'}});
  const cleanup = () => {
    scheduler.kill();
    if (pyProc && !pyProc.killed) {
      pyProc.kill('SIGINT');
    }
    if (nextDev && !nextDev.killed) {
      nextDev.kill('SIGINT');
    }
    process.exit(0);
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);

  nextDev.on('close', (code) => {
    scheduler.kill();
    if (pyProc && !pyProc.killed) {
      pyProc.kill('SIGINT');
    }
    process.exit(code || 0);
  });
}

main();

/**
 * Nesture Journal — PostgreSQL Logical Backup & Restore Integrity Verification
 * Exports a timestamped JSON snapshot of core CMS + India AI tables and verifies row counts & parse integrity.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const prisma = new PrismaClient();

async function runBackupAndVerify() {
  const backupDir = path.resolve(__dirname, '../backups');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outFile = path.join(backupDir, `nesture-backup-${stamp}.json`);

  const [articles, categories, authors, users, geoStates, geoDistricts, sources] = await Promise.all([
    prisma.article.findMany(),
    prisma.category.findMany(),
    prisma.author.findMany(),
    prisma.user.findMany({ select: { id: true, email: true, name: true, isActive: true } }),
    prisma.geoState.findMany(),
    prisma.geoDistrict.findMany(),
    prisma.newsSource.findMany(),
  ]);

  const payload = {
    createdAt: new Date().toISOString(),
    counts: {
      articles: articles.length,
      categories: categories.length,
      authors: authors.length,
      users: users.length,
      geoStates: geoStates.length,
      geoDistricts: geoDistricts.length,
      sources: sources.length,
    },
    data: { articles, categories, authors, users, geoStates, geoDistricts, sources },
  };

  fs.writeFileSync(outFile, JSON.stringify(payload, null, 2), 'utf8');

  // Verify restore readability & counts
  const restored = JSON.parse(fs.readFileSync(outFile, 'utf8'));
  const verified =
    restored.data.articles.length === articles.length &&
    restored.data.geoStates.length === geoStates.length &&
    restored.data.geoDistricts.length === geoDistricts.length;

  console.log(JSON.stringify({
    success: verified,
    backupFile: path.basename(outFile),
    sizeBytes: fs.statSync(outFile).size,
    counts: restored.counts,
  }));

  await prisma.$disconnect();
  if (!verified) process.exit(1);
}

runBackupAndVerify().catch(async (err) => {
  console.error('Backup check failed:', err);
  await prisma.$disconnect();
  process.exit(1);
});

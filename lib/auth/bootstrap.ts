import bcrypt from 'bcryptjs';
import prisma from '@/lib/db';

const ALL_PERMISSIONS = [
  { name: 'article:create', description: 'Create new articles' },
  { name: 'article:edit', description: 'Edit articles' },
  { name: 'article:publish', description: 'Publish/unpublish articles' },
  { name: 'article:delete', description: 'Delete articles' },
  { name: 'category:manage', description: 'Manage categories' },
  { name: 'media:upload', description: 'Upload media assets' },
  { name: 'seo:manage', description: 'Manage SEO metadata' },
  { name: 'settings:manage', description: 'Manage platform settings' },
  { name: 'user:manage', description: 'Manage platform configuration' },
];

export async function ensureDefaultAdminRole() {
  for (const perm of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { name: perm.name },
      update: {},
      create: perm,
    });
  }

  let role = await prisma.role.findUnique({ where: { name: 'SUPER_ADMIN' } });
  if (!role) {
    role = await prisma.role.create({
      data: {
        name: 'SUPER_ADMIN',
        description: 'Platform & editorial administrator',
      },
    });
  }

  const perms = await prisma.permission.findMany();
  for (const p of perms) {
    await prisma.rolePermission
      .upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: p.id } },
        update: {},
        create: { roleId: role.id, permissionId: p.id },
      })
      .catch(() => {});
  }

  return role;
}

export async function ensureDefaultTestAccount(identifier: string) {
  const clean = identifier.toLowerCase().trim();
  if (clean !== 'admin' && clean !== 'admin@nesturejournal.com') {
    return;
  }

  const adminEmail = 'admin@nesturejournal.com';
  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (existing) return;

  const role = await ensureDefaultAdminRole();
  const passwordHash = await bcrypt.hash('AdminPassword@2026!', 12);

  const user = await prisma.user.create({
    data: {
      email: adminEmail,
      name: 'admin',
      passwordHash,
      roleId: role.id,
      isActive: true,
    },
  });

  await prisma.author
    .upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        name: 'admin',
        slug: 'director-editorial',
        roleTitle: 'Editor-in-Chief',
        email: user.email,
      },
    })
    .catch(() => {});
}

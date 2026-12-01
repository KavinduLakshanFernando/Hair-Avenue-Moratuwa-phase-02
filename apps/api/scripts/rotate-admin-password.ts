import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import * as readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';

const prisma = new PrismaClient();

function validatePassword(password: string): { isValid: boolean; message?: string } {
  if (password.length < 8) {
    return { isValid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { isValid: false, message: 'Password must contain at least one uppercase letter.' };
  }
  if (!/[a-z]/.test(password)) {
    return { isValid: false, message: 'Password must contain at least one lowercase letter.' };
  }
  if (!/[\d\W]/.test(password)) {
    return { isValid: false, message: 'Password must contain at least one number or symbol.' };
  }
  return { isValid: true };
}

async function main() {
  const args = process.argv.slice(2);
  const usernameArg = args.find((a) => a.startsWith('--username='))?.split('=')[1];
  const targetUsername = (usernameArg || process.env.ADMIN_USERNAME || 'admin').toLowerCase().trim();

  const admin = await prisma.userAccount.findFirst({
    where: {
      OR: [{ username: targetUsername }, { email: targetUsername }],
    },
    include: {
      roles: {
        include: { role: true },
      },
    },
  });

  if (!admin) {
    console.error(`[ERROR] User "${targetUsername}" not found.`);
    process.exit(1);
  }

  const isAdmin = admin.roles.some((r) => r.role.name === 'ADMIN');
  if (!isAdmin) {
    console.error(`[ERROR] User "${targetUsername}" does not hold the ADMIN role.`);
    process.exit(1);
  }

  let newPassword = process.env.NEW_ADMIN_PASSWORD;

  if (!newPassword) {
    const rl = readline.createInterface({ input, output });
    try {
      newPassword = await rl.question(`Enter new password for administrator (${admin.username}): `);
    } finally {
      rl.close();
    }
  }

  if (!newPassword) {
    console.error('[ERROR] Password cannot be empty.');
    process.exit(1);
  }

  const validation = validatePassword(newPassword);
  if (!validation.isValid) {
    console.error(`[ERROR] ${validation.message}`);
    process.exit(1);
  }

  console.log(`Hashing password with Argon2id for administrator @${admin.username}...`);
  const passwordHash = await argon2.hash(newPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  await prisma.$transaction([
    prisma.userAccount.update({
      where: { id: admin.id },
      data: {
        passwordHash,
        isPasswordChangeRequired: false,
      },
    }),
    prisma.refreshSession.updateMany({
      where: { userId: admin.id, isRevoked: false },
      data: { isRevoked: true },
    }),
    prisma.securityAuditEvent.create({
      data: {
        action: 'ADMIN_PASSWORD_ROTATED',
        status: 'SUCCESS',
        actorUsername: 'CLI_OPERATOR',
        targetId: admin.id,
        targetType: 'USER',
        details: JSON.stringify({
          note: 'Administrator password rotated via secure CLI tool; all sessions revoked',
        }),
      },
    }),
  ]);

  console.log('======================================================================');
  console.log(`[SUCCESS] Password for administrator @${admin.username} rotated successfully.`);
  console.log('[SUCCESS] All existing refresh sessions have been terminated.');
  console.log('[SUCCESS] Audit event recorded in security_audit_events.');
  console.log('======================================================================');
}

main()
  .catch((e) => {
    console.error('[FATAL ERROR]:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


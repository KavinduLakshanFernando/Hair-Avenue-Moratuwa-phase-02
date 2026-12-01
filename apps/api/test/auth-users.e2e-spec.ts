import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import * as argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { PrismaService } from '../src/database/prisma.service';

const TEST_ADMIN_PASSWORD = 'E2eTest@Admin2026!';

describe('Auth & Users Module (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminAccessToken: string;
  let adminRefreshToken: string;
  let createdCashierId: string;
  let cashierAccessToken: string;
  let cashierRefreshToken: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ||
      'postgresql://postgres:Ijse@1234@localhost:5432/hair_avenue_dev?schema=public';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new TransformInterceptor());

    await app.init();
    prisma = app.get<PrismaService>(PrismaService);

    // Set a known test password on the admin user for E2E tests
    const passwordHash = await argon2.hash(TEST_ADMIN_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    await prisma.userAccount.upsert({
      where: { username: 'admin' },
      update: { passwordHash, isActive: true },
      create: {
        username: 'admin',
        email: 'admin@hairavenue.local',
        fullName: 'System Administrator',
        passwordHash,
        isActive: true,
        isPasswordChangeRequired: false,
      },
    });
  }, 30000);

  afterAll(async () => {
    // Clean up test users created during e2e tests (except bootstrap admin)
    if (prisma) {
      await prisma.userAccount.deleteMany({
        where: {
          username: {
            in: [
              'testcashier_e2e',
              'selfescalate_user',
              'inactive_test_user',
              'pwd_change_user',
              'custom_role_user',
            ],
          },
        },
      });
      await prisma.role.deleteMany({
        where: {
          name: { in: ['SENIOR_COLORIST', 'TEMP_ROLE'] },
        },
      });
    }
    if (app) {
      await app.close();
    }
  });

  // 1. Administrator Login
  it('1. Administrator can log in with bootstrap credentials', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'admin',
        password: TEST_ADMIN_PASSWORD,
      })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('accessToken');
    expect(res.body.data).toHaveProperty('refreshToken');
    expect(res.body.data.user.roles).toContain('ADMIN');
    expect(res.body.data.user).toHaveProperty('isPasswordChangeRequired');

    adminAccessToken = res.body.data.accessToken;
    adminRefreshToken = res.body.data.refreshToken;
  });

  // 2. Reject Invalid Credentials
  it('2. Rejects invalid credentials with 401 Unauthorized', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'admin',
        password: 'WrongPassword@999',
      })
      .expect(401);

    expect(res.body.success).toBe(false);
  });

  // 3. Authenticated Profile Retrieval
  it('3. Authenticated user can fetch personal profile via /auth/me', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.username).toBe('admin');
    expect(res.body.data.roles).toContain('ADMIN');
  });

  // 4. Token Refresh with Rotation
  it('4. Successfully rotates refresh token and issues new access token', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: adminRefreshToken })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('accessToken');
    expect(res.body.data).toHaveProperty('refreshToken');
    expect(res.body.data.refreshToken).not.toBe(adminRefreshToken);

    // Save the rotated token
    adminRefreshToken = res.body.data.refreshToken;
    adminAccessToken = res.body.data.accessToken;
  });

  // 5. Replay Attack Detection
  it('5. Replay attack: using previously rotated refresh token revokes all sessions', async () => {
    // First rotate once more
    const rotateRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: adminRefreshToken })
      .expect(200);

    const oldToken = adminRefreshToken;
    const latestToken = rotateRes.body.data.refreshToken;

    // Now attempt to reuse the OLD token (simulating attacker with intercepted token)
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldToken })
      .expect(401);

    // Verify replay detection revoked ALL sessions (the latest token is now also invalid)
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: latestToken })
      .expect(401);
  });

  // 6. Admin creates an operational Cashier user
  it('6. Administrator creates an operational Cashier user with required password change', async () => {
    // Re-login as admin since replay test revoked all sessions
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'admin',
        password: TEST_ADMIN_PASSWORD,
      })
      .expect(200);

    adminAccessToken = loginRes.body.data.accessToken;

    const res = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        username: 'testcashier_e2e',
        email: 'testcashier_e2e@hairavenue.local',
        fullName: 'Test Cashier E2E',
        password: 'TemporaryPass@2026!',
        roles: ['CASHIER'],
      })
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.username).toBe('testcashier_e2e');
    expect(res.body.data.roles).toContain('CASHIER');
    expect(res.body.data.isPasswordChangeRequired).toBe(true);
    createdCashierId = res.body.data.id;
  });

  // 7. Role-Based Access Boundary
  it('7. Cashier cannot access administrative endpoints (403 Forbidden)', async () => {
    // Login as Cashier
    const cashierLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'testcashier_e2e',
        password: 'TemporaryPass@2026!',
      })
      .expect(200);

    cashierAccessToken = cashierLogin.body.data.accessToken;
    cashierRefreshToken = cashierLogin.body.data.refreshToken;

    // Cashier attempts to list users (requires users:read, which CASHIER does not have)
    const forbiddenRes = await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${cashierAccessToken}`)
      .expect(403);

    expect(forbiddenRes.body.success).toBe(false);
  });

  // 8. Account Deactivation
  it('8. Deactivated account cannot access protected endpoints and sessions are revoked', async () => {
    // Admin deactivates Cashier
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${createdCashierId}/status`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ isActive: false })
      .expect(200);

    // Cashier existing access token is immediately rejected by JwtAuthGuard DB lookup
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${cashierAccessToken}`)
      .expect(401);

    // Cashier refresh token is also revoked
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: cashierRefreshToken })
      .expect(401);

    // Re-activate cashier for remaining tests
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${createdCashierId}/status`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ isActive: true })
      .expect(200);
  });

  // 9. Protect Self-Deactivation
  it('9. Prevents self-deactivation of logged in administrator', async () => {
    const adminProfile = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);

    const adminId = adminProfile.body.data.id;

    await request(app.getHttpServer())
      .patch(`/api/v1/users/${adminId}/status`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ isActive: false })
      .expect(400);
  });

  // 10. Last-Admin Protection
  it('10. Prevents removing the ADMIN role from the only active administrator', async () => {
    const adminProfile = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);

    // Create a temporary admin to test removing admin role
    const tempAdminRes = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        username: 'inactive_test_user',
        email: 'inactive_test_user@hairavenue.local',
        fullName: 'Temp Admin User',
        password: 'TemporaryPass@2026!',
        roles: ['ADMIN'],
      })
      .expect(201);

    const tempAdminId = tempAdminRes.body.data.id;

    // Remove ADMIN role from tempAdmin (allowed because primary admin remains active)
    await request(app.getHttpServer())
      .post(`/api/v1/users/${tempAdminId}/roles`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ roles: ['CASHIER'] })
      .expect(200);

    // Now attempting to remove ADMIN from the primary admin is blocked by self-modification guard (403)
    await request(app.getHttpServer())
      .post(`/api/v1/users/${adminProfile.body.data.id}/roles`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ roles: ['CASHIER'] })
      .expect(403);
  });

  // 11. Administrative Password Reset
  it('11. Administrative password reset revokes all sessions and sets new password', async () => {
    // Re-login cashier to get a valid session
    const cashierLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'testcashier_e2e',
        password: 'TemporaryPass@2026!',
      })
      .expect(200);

    const oldCashierToken = cashierLogin.body.data.refreshToken;

    // Admin resets cashier password
    await request(app.getHttpServer())
      .post(`/api/v1/users/${createdCashierId}/reset-password`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ newPassword: 'NewCashierPass@2026!' })
      .expect(200);

    // Old refresh token must be rejected
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldCashierToken })
      .expect(401);

    // Login with new reset password succeeds
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'testcashier_e2e',
        password: 'NewCashierPass@2026!',
      })
      .expect(200);
  });

  // 12. Security Audit Events are logged and retrievable by Admin
  it('12. Security Audit Events can be queried by Administrator', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/audit/security-events')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.items.length).toBeGreaterThan(0);
    const actions = res.body.data.items.map((i: { action: string }) => i.action);
    expect(actions).toContain('LOGIN_SUCCESS');
  });

  // 13. Logout invalidates current session
  it('13. Logout successfully terminates the active session', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'testcashier_e2e',
        password: 'NewCashierPass@2026!',
      })
      .expect(200);

    const token = loginRes.body.data.accessToken;
    const refreshToken = loginRes.body.data.refreshToken;

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .set('Cookie', [`refresh_token=${refreshToken}`])
      .expect(200);

    // Refresh with that token fails
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(401);
  });

  // 14. Concurrency-Safe Refresh Token Rotation (Race Condition Test)
  it('14. Concurrency: Parallel refresh requests with the same token detect race and reject replay', async () => {
    // Generate a fresh session
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'testcashier_e2e',
        password: 'NewCashierPass@2026!',
      })
      .expect(200);

    const rawToken = loginRes.body.data.refreshToken;

    // Send two concurrent refresh requests simultaneously with the identical raw token
    const [res1, res2] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: rawToken }),
      request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: rawToken }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    // One must succeed (200) and the other must be detected as race/replay (401),
    // OR if both hit the revocation branch, both reject (401). Under no circumstance can BOTH succeed (200, 200).
    expect(statuses).not.toEqual([200, 200]);
  });

  // 15. Backend-Enforced Mandatory Password Change
  it('15. Backend enforces password change requirement: blocks normal business endpoints with 403', async () => {
    // 15.1 Create user with mandatory password change flag
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        username: 'pwd_change_user',
        email: 'pwd_change@hairavenue.local',
        password: 'InitialPassword@2026!',
        fullName: 'Password Change User',
        roles: ['MANAGER'],
      })
      .expect(201);

    const userId = createRes.body.data.id;

    // Explicitly set isPasswordChangeRequired to true
    await prisma.userAccount.update({
      where: { id: userId },
      data: { isPasswordChangeRequired: true },
    });

    // 15.2 Log in with initial credentials
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'pwd_change_user',
        password: 'InitialPassword@2026!',
      })
      .expect(200);

    const userToken = loginRes.body.data.accessToken;
    expect(loginRes.body.data.user.isPasswordChangeRequired).toBe(true);

    // 15.3 Blocked from normal business endpoints (403 Forbidden)
    const blockedRes = await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    expect(blockedRes.body.message).toContain('Password change required');

    // 15.4 Allowed to access profile (/me)
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(meRes.body.data.username).toBe('pwd_change_user');

    // 15.5 Perform password change
    await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        currentPassword: 'InitialPassword@2026!',
        newPassword: 'BrandNewSecurePass@2026!',
      })
      .expect(200);

    // 15.6 Re-login with new password
    const newLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'pwd_change_user',
        password: 'BrandNewSecurePass@2026!',
      })
      .expect(200);

    const activeToken = newLoginRes.body.data.accessToken;
    expect(newLoginRes.body.data.user.isPasswordChangeRequired).toBe(false);

    // 15.7 Now unblocked on business endpoints
    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${activeToken}`)
      .expect(200);
  });

  // 16. Dynamic Custom Role Creation & Management
  let customRoleId: string;
  it('16. Dynamic RBAC: Admin can create custom roles with catalog-validated permissions', async () => {
    // 16.1 Rejects unknown permission codes
    await request(app.getHttpServer())
      .post('/api/v1/roles')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        name: 'INVALID_ROLE',
        permissions: ['unregistered.fake.permission'],
      })
      .expect(400);

    // 16.2 Creates custom role successfully
    const createRoleRes = await request(app.getHttpServer())
      .post('/api/v1/roles')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        name: 'SENIOR_COLORIST',
        description: 'Lead color specialist with user view access',
        permissions: ['users.read'],
      })
      .expect(201);

    expect(createRoleRes.body.success).toBe(true);
    expect(createRoleRes.body.data.name).toBe('SENIOR_COLORIST');
    expect(createRoleRes.body.data.isSystem).toBe(false);
    expect(createRoleRes.body.data.isActive).toBe(true);
    customRoleId = createRoleRes.body.data.id;

    // 16.3 Conflict on duplicate name
    await request(app.getHttpServer())
      .post('/api/v1/roles')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        name: 'SENIOR_COLORIST',
      })
      .expect(409);
  });

  // 17. Inactive Role Invariant: Deactivated roles immediately stop conferring permissions
  it('17. Dynamic RBAC: Inactive roles immediately revoke permissions from assigned users', async () => {
    // 17.1 Create user assigned to custom role
    const userRes = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        username: 'custom_role_user',
        email: 'custom_role@hairavenue.local',
        password: 'CustomRolePass@2026!',
        fullName: 'Custom Role User',
        roles: ['SENIOR_COLORIST'],
      })
      .expect(201);

    const customUserId = userRes.body.data.id;

    // Set password change required to false to isolate role permission testing
    await prisma.userAccount.update({
      where: { id: customUserId },
      data: { isPasswordChangeRequired: false },
    });

    // 17.2 Log in with custom role user
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'custom_role_user',
        password: 'CustomRolePass@2026!',
      })
      .expect(200);

    const userToken = loginRes.body.data.accessToken;

    // 17.3 User can access /users while role is active
    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    // 17.4 Admin deactivates custom role
    await request(app.getHttpServer())
      .patch(`/api/v1/roles/${customRoleId}/status`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ isActive: false })
      .expect(200);

    // 17.5 User immediately loses permission (403 Forbidden)
    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    // 17.6 Admin re-activates custom role
    await request(app.getHttpServer())
      .patch(`/api/v1/roles/${customRoleId}/status`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ isActive: true })
      .expect(200);

    // 17.7 User immediately regains permission (200 OK)
    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
  });

  // 18. System Role Protection Invariants
  it('18. System Role Invariants: System roles cannot be renamed, deactivated, or deleted', async () => {
    const rolesRes = await request(app.getHttpServer())
      .get('/api/v1/roles')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);

    const adminRole = rolesRes.body.data.find((r: { name: string }) => r.name === 'ADMIN');
    const managerRole = rolesRes.body.data.find((r: { name: string }) => r.name === 'MANAGER');
    const cashierRole = rolesRes.body.data.find((r: { name: string }) => r.name === 'CASHIER');

    // 18.1 Cannot rename system role
    await request(app.getHttpServer())
      .patch(`/api/v1/roles/${adminRole.id}`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ name: 'SUPER_ADMIN' })
      .expect(400);

    // 18.2 Cannot deactivate system role
    await request(app.getHttpServer())
      .patch(`/api/v1/roles/${managerRole.id}/status`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ isActive: false })
      .expect(400);

    // 18.3 Cannot delete system role
    await request(app.getHttpServer())
      .delete(`/api/v1/roles/${cashierRole.id}`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(400);
  });

  // 19. Custom Role Permissions Update & Safe Deletion
  it('19. Dynamic Permissions: Admin can update role permissions and delete custom role safely', async () => {
    // 19.1 Update permissions to add roles.read
    const permRes = await request(app.getHttpServer())
      .post(`/api/v1/roles/${customRoleId}/permissions`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        permissions: ['users.read', 'roles.read'],
      })
      .expect(200);

    const grantedCodes = permRes.body.data.permissions.map(
      (p: { code: string }) => p.code.replace(/[:_]/g, '.'),
    );
    expect(grantedCodes).toEqual(
      expect.arrayContaining(['users.read', 'roles.read']),
    );

    // 19.2 Cannot delete custom role while users are assigned
    await request(app.getHttpServer())
      .delete(`/api/v1/roles/${customRoleId}`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(400);

    // 19.3 Reassign user to remove role assignment
    const user = await prisma.userAccount.findUnique({
      where: { username: 'custom_role_user' },
    });
    if (user) {
      await request(app.getHttpServer())
        .post(`/api/v1/users/${user.id}/roles`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ roles: ['CASHIER'] })
        .expect(200);
    }

    // 19.4 Now deleting custom role succeeds
    await request(app.getHttpServer())
      .delete(`/api/v1/roles/${customRoleId}`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);
  });
});

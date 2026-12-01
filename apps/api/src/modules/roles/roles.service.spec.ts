import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { RolesService } from './roles.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';

describe('RolesService', () => {
  let service: RolesService;
  let prisma: any;
  let auditService: any;

  beforeEach(async () => {
    prisma = {
      role: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      permission: {
        findMany: jest.fn(),
      },
      rolePermission: {
        create: jest.fn(),
        deleteMany: jest.fn(),
        createMany: jest.fn(),
      },
      userRole: {
        count: jest.fn(),
      },
      $transaction: jest.fn((arg) =>
        typeof arg === 'function' ? arg(prisma) : Promise.all(arg),
      ),
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<RolesService>(RolesService);
  });

  describe('findAllRoles', () => {
    it('should return mapped roles with counts and permissions', async () => {
      prisma.role.findMany.mockResolvedValue([
        {
          id: 'role-1',
          name: 'ADMIN',
          description: 'Administrator',
          isSystem: true,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          permissions: [
            {
              permission: {
                id: 'p-1',
                code: 'users.read',
                name: 'Read users',
                description: 'Read user list',
                module: 'users',
              },
            },
          ],
          _count: { users: 2 },
        },
      ]);

      const result = await service.findAllRoles();
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('ADMIN');
      expect(result[0].assignedUserCount).toBe(2);
      expect(result[0].permissions[0].code).toBe('users.read');
    });
  });

  describe('findById', () => {
    it('should throw NotFoundException if role not found', async () => {
      prisma.role.findUnique.mockResolvedValue(null);
      await expect(service.findById('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return full role details with users', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'role-1',
        name: 'MANAGER',
        description: 'Manager role',
        isSystem: true,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        permissions: [
          {
            permission: {
              id: 'p-1',
              code: 'users.read',
              name: 'Read users',
              description: 'Read user list',
              module: 'users',
            },
          },
        ],
        _count: { users: 1 },
        users: [
          {
            user: {
              id: 'u-1',
              username: 'mgr1',
              email: 'mgr@test.com',
              fullName: 'Manager One',
              isActive: true,
            },
          },
        ],
      });

      const result = await service.findById('role-1');
      expect(result.id).toBe('role-1');
      expect(result.assignedUserCount).toBe(1);
      expect(result.users[0].username).toBe('mgr1');
      expect(result.permissions[0].code).toBe('users.read');
    });
  });

  describe('createRole', () => {
    it('should throw ConflictException if role name exists', async () => {
      prisma.role.findUnique.mockResolvedValue({ id: 'existing', name: 'STYLIST' });

      await expect(
        service.createRole(
          { name: 'STYLIST', description: 'Salon Stylist' },
          'admin-id',
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException if permission code not in catalog', async () => {
      prisma.role.findUnique.mockResolvedValue(null);
      prisma.permission.findMany.mockResolvedValue([]);

      await expect(
        service.createRole(
          {
            name: 'STYLIST',
            permissions: ['invalid.nonexistent.code'],
          },
          'admin-id',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should successfully create a custom role and log audit', async () => {
      prisma.role.findUnique.mockResolvedValue(null);
      prisma.permission.findMany.mockResolvedValue([
        { id: 'p-1', code: 'users.read', module: 'users', name: 'Read users', description: 'Read users' },
      ]);
      const createdRole = {
        id: 'role-new',
        name: 'STYLIST',
        description: 'Salon stylist',
        isSystem: false,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        permissions: [
          {
            permission: {
              id: 'p-1',
              code: 'users.read',
              module: 'users',
              name: 'Read users',
              description: 'Read users',
            },
          },
        ],
        _count: { users: 0 },
      };
      prisma.role.create.mockResolvedValue(createdRole);
      prisma.role.findUniqueOrThrow.mockResolvedValue(createdRole);

      const result = await service.createRole(
        {
          name: 'STYLIST',
          description: 'Salon stylist',
          permissions: ['users.read'],
        },
        'admin-id',
      );

      expect(result.name).toBe('STYLIST');
      expect(result.isSystem).toBe(false);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ROLE_CREATED',
          actorId: 'admin-id',
        }),
      );
    });
  });

  describe('updateRole', () => {
    it('should throw BadRequestException when attempting to rename a system role', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r-admin',
        name: 'ADMIN',
        isSystem: true,
      });

      await expect(
        service.updateRole('r-admin', { name: 'SUPER_ADMIN' }, 'admin-id'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow updating description of a system role', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r-admin',
        name: 'ADMIN',
        description: 'Old desc',
        isSystem: true,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        permissions: [],
        _count: { users: 1 },
      });
      prisma.role.update.mockResolvedValue({
        id: 'r-admin',
        name: 'ADMIN',
        description: 'New desc',
        isSystem: true,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        permissions: [],
        _count: { users: 1 },
      });

      const result = await service.updateRole(
        'r-admin',
        { description: 'New desc' },
        'admin-id',
      );

      expect(result.description).toBe('New desc');
      expect(auditService.logEvent).toHaveBeenCalled();
    });
  });

  describe('toggleRoleStatus', () => {
    it('should throw BadRequestException when deactivating a system role', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r-manager',
        name: 'MANAGER',
        isSystem: true,
      });

      await expect(
        service.toggleRoleStatus('r-manager', false, 'admin-id'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should toggle status of custom role and audit', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r-custom',
        name: 'STYLIST',
        isSystem: false,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        permissions: [],
        _count: { users: 0 },
      });
      prisma.role.update.mockResolvedValue({
        id: 'r-custom',
        name: 'STYLIST',
        isSystem: false,
        isActive: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        permissions: [],
        _count: { users: 0 },
      });

      const result = await service.toggleRoleStatus(
        'r-custom',
        false,
        'admin-id',
      );
      expect(result.isActive).toBe(false);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ROLE_DEACTIVATED',
        }),
      );
    });
  });

  describe('deleteRole', () => {
    it('should throw BadRequestException if deleting system role', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r-admin',
        name: 'ADMIN',
        isSystem: true,
      });

      await expect(service.deleteRole('r-admin', 'admin-id')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if role has assigned users', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r-custom',
        name: 'CUSTOM_ROLE',
        isSystem: false,
        _count: { users: 3 },
      });

      await expect(service.deleteRole('r-custom', 'admin-id')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should delete custom role when no users assigned', async () => {
      prisma.role.findUnique.mockResolvedValue({
        id: 'r-custom',
        name: 'CUSTOM_ROLE',
        isSystem: false,
        _count: { users: 0 },
      });
      prisma.role.delete.mockResolvedValue({ id: 'r-custom' });

      await service.deleteRole('r-custom', 'admin-id');
      expect(prisma.role.delete).toHaveBeenCalledWith({
        where: { id: 'r-custom' },
      });
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ROLE_DELETED',
        }),
      );
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from './audit.service';
import { PrismaService } from '@/database/prisma.service';

describe('AuditService Security Sanitization', () => {
  let service: AuditService;
  let prismaMock: { securityAuditEvent: { create: jest.Mock } };

  beforeEach(async () => {
    prismaMock = {
      securityAuditEvent: {
        create: jest.fn().mockResolvedValue({ id: 'mock-audit-id' }),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = module.get<AuditService>(AuditService);
  });

  it('recursively scrubs password, token, pin, and secret from audit details', async () => {
    await service.logEvent({
      action: 'TEST_AUDIT',
      status: 'SUCCESS',
      actorUsername: 'admin',
      details: {
        username: 'john_doe',
        password: 'PlainSecretPassword123!',
        meta: {
          refreshToken: 'raw-refresh-token-uuid',
          managerPin: '1234',
          session: {
            authSecret: 'super-secret',
            clientIp: '192.168.1.1',
          },
        },
        tokens: ['token1', 'token2'],
      },
    });

    expect(prismaMock.securityAuditEvent.create).toHaveBeenCalledTimes(1);
    const savedData = prismaMock.securityAuditEvent.create.mock.calls[0][0].data;
    const parsed = JSON.parse(savedData.details);

    expect(parsed.username).toBe('john_doe');
    expect(parsed.password).toBe('[REDACTED]');
    expect(parsed.meta.refreshToken).toBe('[REDACTED]');
    expect(parsed.meta.managerPin).toBe('[REDACTED]');
    expect(parsed.meta.session.authSecret).toBe('[REDACTED]');
    expect(parsed.meta.session.clientIp).toBe('192.168.1.1');
  });
});


import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { HealthResponseDto } from './dto/health-response.dto';

describe('HealthController', () => {
  let controller: HealthController;
  let service: HealthService;

  const mockHealthResponse: HealthResponseDto = {
    status: 'OK',
    service: 'Hair Avenue Salon Management API',
    environment: 'test',
    uptime: 10,
    timestamp: new Date().toISOString(),
    database: {
      status: 'UP',
      latencyMs: 2,
      message: 'Connected to PostgreSQL database',
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthService,
          useValue: {
            checkHealth: jest.fn().mockResolvedValue(mockHealthResponse),
          },
        },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
    service = module.get<HealthService>(HealthService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return health status with database UP', async () => {
    const result = await controller.getHealth();
    expect(result).toEqual(mockHealthResponse);
    expect(service.checkHealth).toHaveBeenCalled();
  });
});


import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EvidenceStorageService } from './evidence-storage.service';
import { PrismaService } from '@/database/prisma.service';

describe('EvidenceStorageService', () => {
  let service: EvidenceStorageService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      payment: {
        findUnique: jest.fn(),
      },
      bankTransferEvidence: {
        upsert: jest.fn(),
        findUnique: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EvidenceStorageService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<EvidenceStorageService>(EvidenceStorageService);
  });

  describe('detectAndValidateMimeType & saveEvidence', () => {
    it('should reject file exceeding 5MB', async () => {
      const largeBuffer = Buffer.alloc(5 * 1024 * 1024 + 1);
      const mockFile = {
        buffer: largeBuffer,
        originalname: 'large.pdf',
        size: largeBuffer.length,
      } as any;

      await expect(
        service.saveEvidence('pay-1', mockFile, 'user-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject file with invalid magic bytes (e.g. text file named receipt.pdf)', async () => {
      const fakePdfBuffer = Buffer.from('This is just plain text content not a PDF');
      const mockFile = {
        buffer: fakePdfBuffer,
        originalname: 'receipt.pdf',
        size: fakePdfBuffer.length,
      } as any;

      await expect(
        service.saveEvidence('pay-1', mockFile, 'user-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should accept valid PDF magic bytes (%PDF)', async () => {
      const validPdfBuffer = Buffer.from('%PDF-1.4 sample content');
      const mockFile = {
        buffer: validPdfBuffer,
        originalname: 'deposit_slip.pdf',
        size: validPdfBuffer.length,
      } as any;

      prisma.payment.findUnique.mockResolvedValue({
        id: 'pay-1',
        evidence: null,
      });

      prisma.bankTransferEvidence.upsert.mockResolvedValue({
        id: 'evi-1',
        paymentId: 'pay-1',
        fileName: 'test.pdf',
        fileSize: validPdfBuffer.length,
        mimeType: 'application/pdf',
      });

      const res = await service.saveEvidence('pay-1', mockFile, 'user-1');
      expect(res.mimeType).toBe('application/pdf');
    });

    it('should accept valid JPEG magic bytes (FF D8 FF)', async () => {
      const validJpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      const mockFile = {
        buffer: validJpegBuffer,
        originalname: 'slip.jpg',
        size: validJpegBuffer.length,
      } as any;

      prisma.payment.findUnique.mockResolvedValue({
        id: 'pay-2',
        evidence: null,
      });

      prisma.bankTransferEvidence.upsert.mockResolvedValue({
        id: 'evi-2',
        paymentId: 'pay-2',
        fileName: 'test.jpg',
        fileSize: validJpegBuffer.length,
        mimeType: 'image/jpeg',
      });

      const res = await service.saveEvidence('pay-2', mockFile, 'user-1');
      expect(res.mimeType).toBe('image/jpeg');
    });

    it('should accept valid PNG magic bytes (89 50 4E 47 0D 0A 1A 0A)', async () => {
      const validPngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const mockFile = {
        buffer: validPngBuffer,
        originalname: 'slip.png',
        size: validPngBuffer.length,
      } as any;

      prisma.payment.findUnique.mockResolvedValue({
        id: 'pay-3',
        evidence: null,
      });

      prisma.bankTransferEvidence.upsert.mockResolvedValue({
        id: 'evi-3',
        paymentId: 'pay-3',
        fileName: 'test.png',
        fileSize: validPngBuffer.length,
        mimeType: 'image/png',
      });

      const res = await service.saveEvidence('pay-3', mockFile, 'user-1');
      expect(res.mimeType).toBe('image/png');
    });
  });

  describe('getEvidence', () => {
    it('should throw NotFoundException if no evidence record exists', async () => {
      prisma.bankTransferEvidence.findUnique.mockResolvedValue(null);

      await expect(service.getEvidence('non-existent-pay')).rejects.toThrow(NotFoundException);
    });
  });
});


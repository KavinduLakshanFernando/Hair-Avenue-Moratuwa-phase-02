import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { PrismaService } from '@/database/prisma.service';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const UPLOAD_BASE_DIR = path.resolve(process.cwd(), 'storage', 'bank-evidence');

@Injectable()
export class EvidenceStorageService {
  private readonly logger = new Logger(EvidenceStorageService.name);

  constructor(private readonly prisma: PrismaService) {
    this.ensureStorageDirectory();
  }

  private ensureStorageDirectory(): void {
    if (!fs.existsSync(UPLOAD_BASE_DIR)) {
      fs.mkdirSync(UPLOAD_BASE_DIR, { recursive: true });
    }
  }

  /**
   * Validate file magic bytes signature against allowed mime types
   */
  private detectAndValidateMimeType(buffer: Buffer): string {
    if (!buffer || buffer.length < 4) {
      throw new BadRequestException('Empty or truncated evidence file provided');
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return 'image/jpeg';
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return 'image/png';
    }

    // PDF: %PDF- (25 50 44 46)
    if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
      return 'application/pdf';
    }

    // WebP: RIFF .... WEBP
    if (
      buffer.length >= 12 &&
      buffer[0] === 0x52 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x46 &&
      buffer[8] === 0x57 &&
      buffer[9] === 0x45 &&
      buffer[10] === 0x42 &&
      buffer[11] === 0x50
    ) {
      return 'image/webp';
    }

    throw new BadRequestException(
      'Invalid evidence file format. Supported file formats are PDF, JPEG, PNG, and WebP.',
    );
  }

  /**
   * Save uploaded evidence file securely to disk and record metadata in database
   */
  async saveEvidence(
    paymentId: string,
    file: Express.Multer.File,
    userId: string,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('No file attachment uploaded');
    }

    if (file.buffer.length > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException('Evidence file size exceeds the 5 MB maximum limit');
    }

    const verifiedMimeType = this.detectAndValidateMimeType(file.buffer);

    // Verify payment exists
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { evidence: true },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID '${paymentId}' not found`);
    }

    // If previous evidence existed, remove previous file
    if (payment.evidence) {
      try {
        if (fs.existsSync(payment.evidence.storagePath)) {
          fs.unlinkSync(payment.evidence.storagePath);
        }
      } catch (err: any) {
        this.logger.warn(`Could not remove previous evidence file: ${err.message}`);
      }
    }

    // Safe extension
    let ext = '.bin';
    if (verifiedMimeType === 'image/jpeg') ext = '.jpg';
    else if (verifiedMimeType === 'image/png') ext = '.png';
    else if (verifiedMimeType === 'image/webp') ext = '.webp';
    else if (verifiedMimeType === 'application/pdf') ext = '.pdf';

    const safeStorageName = `${randomUUID()}${ext}`;
    const targetPath = path.resolve(UPLOAD_BASE_DIR, safeStorageName);

    // Ensure path traversal safety
    if (!targetPath.startsWith(UPLOAD_BASE_DIR)) {
      throw new BadRequestException('Invalid storage path calculation');
    }

    await fs.promises.writeFile(targetPath, file.buffer);

    const evidence = await this.prisma.bankTransferEvidence.upsert({
      where: { paymentId },
      update: {
        fileName: safeStorageName,
        fileSize: file.buffer.length,
        mimeType: verifiedMimeType,
        storagePath: targetPath,
        originalName: path.basename(file.originalname || `evidence${ext}`).slice(0, 100),
        uploadedById: userId,
        createdAt: new Date(),
      },
      create: {
        paymentId,
        fileName: safeStorageName,
        fileSize: file.buffer.length,
        mimeType: verifiedMimeType,
        storagePath: targetPath,
        originalName: path.basename(file.originalname || `evidence${ext}`).slice(0, 100),
        uploadedById: userId,
      },
    });

    return evidence;
  }

  /**
   * Retrieve evidence buffer securely with path traversal protection
   */
  async getEvidence(paymentId: string): Promise<{
    buffer: Buffer;
    fileName: string;
    mimeType: string;
    fileSize: number;
    originalName: string;
  }> {
    const evidence = await this.prisma.bankTransferEvidence.findUnique({
      where: { paymentId },
    });

    if (!evidence) {
      throw new NotFoundException(`No bank transfer evidence found for payment '${paymentId}'`);
    }

    const resolvedPath = path.resolve(evidence.storagePath);
    if (!resolvedPath.startsWith(UPLOAD_BASE_DIR)) {
      throw new BadRequestException('Security violation: path traversal detected');
    }

    if (!fs.existsSync(resolvedPath)) {
      throw new NotFoundException('Evidence file not found in storage repository');
    }

    const buffer = await fs.promises.readFile(resolvedPath);

    return {
      buffer,
      fileName: evidence.fileName,
      mimeType: evidence.mimeType,
      fileSize: evidence.fileSize,
      originalName: evidence.originalName,
    };
  }
}


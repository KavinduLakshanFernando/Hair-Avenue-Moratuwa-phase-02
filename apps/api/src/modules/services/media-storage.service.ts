import { Injectable, Logger, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';
import * as path from 'path';

const ALLOWED_IMAGE_MIME_TYPES = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

@Injectable()
export class MediaStorageService {
  private readonly logger = new Logger(MediaStorageService.name);
  private readonly s3Client: S3Client | null = null;
  private readonly bucket: string;
  private readonly region: string;
  private readonly endpoint: string;
  private readonly prefix: string;

  constructor(private readonly config: ConfigService) {
    const key = this.config.get<string>('DO_SPACES_KEY');
    const secret = this.config.get<string>('DO_SPACES_SECRET');
    this.bucket = this.config.get<string>('DO_SPACES_BUCKET') || 'dartcodes.data';
    this.region = this.config.get<string>('DO_SPACES_REGION') || 'sgp1';
    this.endpoint =
      this.config.get<string>('DO_SPACES_ENDPOINT') ||
      `https://${this.bucket}.${this.region}.digitaloceanspaces.com`;
    this.prefix = this.config.get<string>('DO_SPACES_PREFIX') || 'hair_avanue';

    if (key && secret) {
      // DigitalOcean Spaces uses the regional S3 endpoint for S3Client
      const spacesEndpoint = `https://${this.region}.digitaloceanspaces.com`;
      this.s3Client = new S3Client({
        endpoint: spacesEndpoint,
        region: this.region,
        credentials: {
          accessKeyId: key,
          secretAccessKey: secret,
        },
        forcePathStyle: false,
      });
      this.logger.log(`Initialized DigitalOcean Spaces media storage for bucket "${this.bucket}"`);
    } else {
      this.logger.warn('DigitalOcean Spaces credentials not configured. Media uploads will fail.');
    }
  }

  /**
   * Validate file buffer signature for JPEG, PNG, WEBP
   */
  private detectAndValidateMimeType(buffer: Buffer): { mimeType: string; extension: string } {
    if (!buffer || buffer.length < 8) {
      throw new BadRequestException('Empty or corrupt image file provided');
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { mimeType: 'image/jpeg', extension: '.jpg' };
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return { mimeType: 'image/png', extension: '.png' };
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
      return { mimeType: 'image/webp', extension: '.webp' };
    }

    throw new BadRequestException(
      'Invalid image format. Supported formats are JPEG, PNG, and WebP.',
    );
  }

  /**
   * Upload service image to DigitalOcean Spaces and return public URL
   */
  async uploadServiceImage(
    file: Express.Multer.File,
    serviceCodeOrId: string,
  ): Promise<{ url: string; key: string }> {
    if (!this.s3Client) {
      throw new InternalServerErrorException(
        'Media storage service is not configured with DigitalOcean Spaces credentials',
      );
    }

    if (!file || !file.buffer) {
      throw new BadRequestException('No image file provided');
    }

    // 5 MB limit
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.buffer.length > MAX_SIZE) {
      throw new BadRequestException('Image size exceeds maximum allowed limit of 5 MB');
    }

    const { mimeType, extension } = this.detectAndValidateMimeType(file.buffer);
    const sanitizedCode = serviceCodeOrId.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const objectKey = `${this.prefix}/services/${sanitizedCode}-${randomUUID()}${extension}`;

    try {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
        Body: file.buffer,
        ContentType: mimeType,
        ACL: 'public-read',
      });

      await this.s3Client.send(command);

      // Public URL format:
      // Note: Because bucket name contains dots ('dartcodes.data'), wildcard SSL (*.sgp1.digitaloceanspaces.com)
      // will fail on subdomain format. We use path-style URL https://<region>.digitaloceanspaces.com/<bucket>/<key>
      const publicUrl = `https://${this.region}.digitaloceanspaces.com/${this.bucket}/${objectKey}`;

      this.logger.log(`Uploaded service image to Spaces: ${publicUrl}`);
      return { url: publicUrl, key: objectKey };
    } catch (err: any) {
      this.logger.error(`Failed to upload image to Spaces: ${err.message}`, err.stack);
      throw new InternalServerErrorException(`Failed to upload image to storage: ${err.message}`);
    }
  }

  /**
   * Upload retail brand logo to DigitalOcean Spaces and return public URL
   */
  async uploadRetailBrandLogo(
    file: Express.Multer.File,
    brandCode: number,
  ): Promise<{ url: string; key: string }> {
    if (!this.s3Client) {
      throw new InternalServerErrorException(
        'Media storage service is not configured with DigitalOcean Spaces credentials',
      );
    }

    if (!file || !file.buffer) {
      throw new BadRequestException('No image file provided');
    }

    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.buffer.length > MAX_SIZE) {
      throw new BadRequestException('Image size exceeds maximum allowed limit of 5 MB');
    }

    const { mimeType, extension } = this.detectAndValidateMimeType(file.buffer);
    const objectKey = `${this.prefix}/retail-brands/brand-${brandCode}-${randomUUID()}${extension}`;

    try {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
        Body: file.buffer,
        ContentType: mimeType,
        ACL: 'public-read',
      });

      await this.s3Client.send(command);

      const publicUrl = `https://${this.region}.digitaloceanspaces.com/${this.bucket}/${objectKey}`;
      this.logger.log(`Uploaded retail brand logo to Spaces: ${publicUrl}`);
      return { url: publicUrl, key: objectKey };
    } catch (err: any) {
      this.logger.error(`Failed to upload brand logo to Spaces: ${err.message}`, err.stack);
      throw new InternalServerErrorException(`Failed to upload image to storage: ${err.message}`);
    }
  }

  /**
   * Delete object from DigitalOcean Spaces if needed
   */
  async deleteObject(objectKeyOrUrl: string): Promise<void> {
    if (!this.s3Client) return;

    let key = objectKeyOrUrl;
    if (key.startsWith('http://') || key.startsWith('https://')) {
      const urlObj = new URL(key);
      key = urlObj.pathname.startsWith('/') ? urlObj.pathname.substring(1) : urlObj.pathname;
    }

    try {
      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      this.logger.log(`Deleted object from Spaces: ${key}`);
    } catch (err: any) {
      this.logger.warn(`Failed to delete object from Spaces (${key}): ${err.message}`);
    }
  }
}


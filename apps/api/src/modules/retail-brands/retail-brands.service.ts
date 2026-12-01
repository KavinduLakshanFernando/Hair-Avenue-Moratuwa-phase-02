import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { MediaStorageService } from '@/modules/services/media-storage.service';
import {
  CreateRetailBrandDto,
  RetailBrandResponseDto,
  UpdateRetailBrandDto,
} from './dto/retail-brand.dto';

@Injectable()
export class RetailBrandsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly mediaStorageService: MediaStorageService,
  ) {}

  private map(row: any): RetailBrandResponseDto {
    return {
      id: row.id,
      brandCode: row.brandCode,
      name: row.name,
      description: row.description,
      logoUrl: row.logoUrl,
      isActive: row.isActive,
      productCount: row._count?.products ?? 0,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async findAll(search?: string, isActive?: boolean): Promise<RetailBrandResponseDto[]> {
    const where: Record<string, unknown> = {};
    if (isActive !== undefined) where.isActive = isActive;
    if (search?.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: 'insensitive' } },
        { description: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }
    const rows = await this.prisma.retailBrand.findMany({
      where,
      orderBy: { brandCode: 'asc' },
      include: { _count: { select: { products: true } } },
    });
    return rows.map((r) => this.map(r));
  }

  async findById(id: string): Promise<RetailBrandResponseDto> {
    const row = await this.prisma.retailBrand.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!row) throw new NotFoundException('Brand not found');
    return this.map(row);
  }

  async create(dto: CreateRetailBrandDto, user: CurrentUserDto): Promise<RetailBrandResponseDto> {
    const name = dto.name.trim();
    const existing = await this.prisma.retailBrand.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) throw new ConflictException(`Brand "${name}" already exists`);

    const codeRow = await this.prisma.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('retail_brand_code_seq')::text AS nextval
    `;
    const brandCode = parseInt(codeRow[0]?.nextval ?? '1', 10);

    const row = await this.prisma.retailBrand.create({
      data: {
        brandCode,
        name,
        description: dto.description?.trim() || null,
        logoUrl: dto.logoUrl?.trim() || null,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
        createdById: user.id,
        updatedById: user.id,
      },
      include: { _count: { select: { products: true } } },
    });

    await this.auditService.logEvent({
      action: 'RETAIL_BRAND_CREATE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: row.id,
      targetType: 'RETAIL_BRAND',
      details: { brandCode, name },
    });

    return this.map(row);
  }

  async update(id: string, dto: UpdateRetailBrandDto, user: CurrentUserDto): Promise<RetailBrandResponseDto> {
    const row = await this.prisma.retailBrand.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Brand not found');

    const updated = await this.prisma.retailBrand.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        description: dto.description !== undefined ? dto.description?.trim() || null : undefined,
        logoUrl:
          dto.logoUrl !== undefined
            ? dto.logoUrl == null
              ? null
              : dto.logoUrl.trim() || null
            : undefined,
        isActive: dto.isActive,
        updatedById: user.id,
      },
      include: { _count: { select: { products: true } } },
    });

    await this.auditService.logEvent({
      action: 'RETAIL_BRAND_UPDATE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: id,
      targetType: 'RETAIL_BRAND',
      details: { name: updated.name },
    });

    return this.map(updated);
  }

  async delete(id: string, user: CurrentUserDto): Promise<{ success: boolean; message: string }> {
    const brand = await this.prisma.retailBrand.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!brand) throw new NotFoundException('Brand not found');

    if (brand._count.products > 0) {
      throw new BadRequestException(
        `Cannot delete brand "${brand.name}" because it has ${brand._count.products} assigned products. Deactivate it instead.`,
      );
    }

    await this.prisma.retailBrand.delete({ where: { id } });

    await this.auditService.logEvent({
      action: 'RETAIL_BRAND_DELETE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: id,
      targetType: 'RETAIL_BRAND',
      details: { name: brand.name, brandCode: brand.brandCode },
    });

    return { success: true, message: `Brand "${brand.name}" deleted successfully.` };
  }

  async uploadLogo(
    id: string,
    file: Express.Multer.File,
    user: CurrentUserDto,
    auditMeta?: { ipAddress?: string; userAgent?: string },
  ): Promise<RetailBrandResponseDto> {
    const row = await this.prisma.retailBrand.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!row) throw new NotFoundException('Brand not found');

    const { url } = await this.mediaStorageService.uploadRetailBrandLogo(file, row.brandCode);

    if (row.logoUrl) {
      await this.mediaStorageService.deleteObject(row.logoUrl);
    }

    const updated = await this.prisma.retailBrand.update({
      where: { id },
      data: { logoUrl: url, updatedById: user.id },
      include: { _count: { select: { products: true } } },
    });

    await this.auditService.logEvent({
      action: 'RETAIL_BRAND_LOGO_UPLOAD',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: id,
      targetType: 'RETAIL_BRAND',
      details: { logoUrl: url },
      ipAddress: auditMeta?.ipAddress,
      userAgent: auditMeta?.userAgent,
    });

    return this.map(updated);
  }

  async removeLogo(id: string, user: CurrentUserDto): Promise<RetailBrandResponseDto> {
    const row = await this.prisma.retailBrand.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!row) throw new NotFoundException('Brand not found');

    if (row.logoUrl) {
      await this.mediaStorageService.deleteObject(row.logoUrl);
    }

    const updated = await this.prisma.retailBrand.update({
      where: { id },
      data: { logoUrl: null, updatedById: user.id },
      include: { _count: { select: { products: true } } },
    });

    await this.auditService.logEvent({
      action: 'RETAIL_BRAND_LOGO_REMOVE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: id,
      targetType: 'RETAIL_BRAND',
    });

    return this.map(updated);
  }
}
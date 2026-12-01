import {
  Body,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ImportsService, ImportResult } from './imports.service';
import { RetailConfigService } from '@/config/retail.config';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Data Imports')
@ApiBearerAuth()
@Controller('imports')
export class ImportsController {
  constructor(
    private readonly importsService: ImportsService,
    private readonly retailConfig: RetailConfigService,
  ) {}

  @Post('staff')
  @RequirePermissions('employees.create')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Import staff members from STAFF DETAILS.xlsx' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  async importStaff(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: CurrentUserDto,
  ): Promise<ImportResult> {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please attach an Excel file (.xlsx)');
    }
    return this.importsService.importStaff(file.buffer, actor.id);
  }

  @Post('serialized-stock')
  @RequirePermissions('quick_stock_receive.create', 'opening_stock.create')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Import serialized stock rows into draft opening or quick receive entries' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        mode: { type: 'string', enum: ['opening', 'quick'] },
      },
    },
  })
  async importSerializedStock(
    @UploadedFile() file: Express.Multer.File,
    @Body('mode') mode: 'opening' | 'quick',
    @CurrentUser() actor: CurrentUserDto,
  ): Promise<ImportResult> {
    if (!file?.buffer) throw new BadRequestException('Excel file required');
    if (mode !== 'opening' && mode !== 'quick') {
      throw new BadRequestException('mode must be opening or quick');
    }
    return this.importsService.importSerializedStockDrafts(file.buffer, mode, actor.id);
  }

  @Post('retail-stock')
  @RequirePermissions('products.create')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Import retail stock from RETAIL STOCK LIST.xlsx' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  async importRetailStock(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: CurrentUserDto,
  ): Promise<ImportResult> {
    if (!this.retailConfig.allowLegacyRetailStockImport()) {
      throw new BadRequestException(
        'Legacy retail stock import is disabled. Use Opening Stock or GRN workflows (D-029). ' +
          'Set ALLOW_LEGACY_RETAIL_STOCK_IMPORT=true only for controlled non-production remediation.',
      );
    }
    if (!file || !file.buffer) {
      throw new BadRequestException('Please attach an Excel file (.xlsx)');
    }
    return this.importsService.importRetailStock(file.buffer, actor.id);
  }

  @Post('salon-stock')
  @RequirePermissions('products.create')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Import color & general salon use stock from Excel' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  async importSalonStock(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: CurrentUserDto,
  ): Promise<ImportResult> {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please attach an Excel file (.xlsx)');
    }
    return this.importsService.importSalonStock(file.buffer, actor.id);
  }

  @Post('services')
  @RequirePermissions('services.create')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Import salon services catalog from Excel' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  async importServices(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: CurrentUserDto,
  ): Promise<ImportResult> {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please attach an Excel file (.xlsx)');
    }
    return this.importsService.importServices(file.buffer, actor.id);
  }

  @Post('pos-bills')
  @RequirePermissions('invoices.read')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Import POS past bills, auto-extract services & deduplicate customers by phone',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  async importPosBills(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: CurrentUserDto,
  ): Promise<ImportResult> {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please attach an Excel file (.xlsx)');
    }
    return this.importsService.importPosBills(file.buffer, actor.id);
  }

  @Post('customers')
  @RequirePermissions('customers.create')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Import customer records from CSV or Excel file',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  async importCustomers(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: CurrentUserDto,
  ): Promise<ImportResult> {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please attach a CSV or Excel file (.csv, .xlsx)');
    }
    return this.importsService.importCustomers(file.buffer, actor.id);
  }
}


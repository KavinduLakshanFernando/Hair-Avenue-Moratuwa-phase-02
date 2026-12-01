import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { PaymentRoutingService } from './payment-routing.service';
import {
  AssignSectionBankAccountsDto,
  AssignSectionCardTerminalsDto,
  UpdateRetailRoutingDto,
  SectionRoutingResponseDto,
  RetailRoutingResponseDto,
  RetailRoutingHistoryResponseDto,
  ResolvePaymentRoutingQueryDto,
  ResolvedPaymentRoutingResponseDto,
} from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Payment Routing')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('payment-routing')
export class PaymentRoutingController {
  constructor(private readonly paymentRoutingService: PaymentRoutingService) {}

  @Get('sections')
  @RequirePermissions('payment_routing.read')
  @ApiOperation({ summary: 'Get payment routing overview for all canonical salon sections' })
  @ApiResponse({ status: 200, type: [SectionRoutingResponseDto] })
  async getAllSectionsRouting(): Promise<SectionRoutingResponseDto[]> {
    return this.paymentRoutingService.getAllSectionsRouting();
  }

  @Get('retail/history')
  @RequirePermissions('payment_routing.read')
  @ApiOperation({ summary: 'Get Retail parent section routing audit change history' })
  @ApiResponse({ status: 200, type: [RetailRoutingHistoryResponseDto] })
  async getRetailRoutingHistory(): Promise<RetailRoutingHistoryResponseDto[]> {
    return this.paymentRoutingService.getRetailRoutingHistory();
  }

  @Get('retail')
  @RequirePermissions('payment_routing.read')
  @ApiOperation({ summary: 'Get current Retail payment routing setting and resolved destination config' })
  @ApiResponse({ status: 200, type: RetailRoutingResponseDto })
  async getRetailRouting(): Promise<RetailRoutingResponseDto> {
    return this.paymentRoutingService.getRetailRouting();
  }

  @Put('retail')
  @RequirePermissions('payment_routing.update')
  @ApiOperation({ summary: 'Update Retail parent section payment routing setting' })
  @ApiResponse({ status: 200, type: RetailRoutingResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid parent section or self-routing attempt' })
  async updateRetailRouting(
    @Body() dto: UpdateRetailRoutingDto,
    @CurrentUser() user: any,
  ): Promise<RetailRoutingResponseDto> {
    return this.paymentRoutingService.updateRetailRouting(dto, user?.sub || user?.id);
  }

  @Get('resolve/:sectionId')
  @RequirePermissions('payment_routing.read')
  @ApiOperation({ summary: 'Authoritative resolution of effective bank and terminal payment configuration' })
  @ApiResponse({ status: 200, type: ResolvedPaymentRoutingResponseDto })
  @ApiResponse({ status: 404, description: 'Section not found' })
  @ApiResponse({ status: 422, description: 'Section has no usable accounts/terminals configured' })
  async resolvePaymentConfiguration(
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Query() query: ResolvePaymentRoutingQueryDto,
  ): Promise<ResolvedPaymentRoutingResponseDto> {
    return this.paymentRoutingService.resolvePaymentConfiguration(sectionId, query.paymentMethod);
  }

  @Get('sections/:sectionId')
  @RequirePermissions('payment_routing.read')
  @ApiOperation({ summary: 'Get bank and terminal payment routing for a specific section' })
  @ApiResponse({ status: 200, type: SectionRoutingResponseDto })
  @ApiResponse({ status: 404, description: 'Section not found' })
  async getSectionRouting(
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
  ): Promise<SectionRoutingResponseDto> {
    return this.paymentRoutingService.getSectionRouting(sectionId);
  }

  @Put('sections/:sectionId/bank-accounts')
  @RequirePermissions('payment_routing.update')
  @ApiOperation({ summary: 'Update bank account assignments and default selection for a section' })
  @ApiResponse({ status: 200, type: SectionRoutingResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid bank account or section constraint' })
  @ApiResponse({ status: 404, description: 'Section not found' })
  async assignSectionBankAccounts(
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: AssignSectionBankAccountsDto,
    @CurrentUser() user: any,
  ): Promise<SectionRoutingResponseDto> {
    return this.paymentRoutingService.assignSectionBankAccounts(sectionId, dto, user?.sub || user?.id);
  }

  @Put('sections/:sectionId/card-terminals')
  @RequirePermissions('payment_routing.update')
  @ApiOperation({ summary: 'Update card terminal assignments and default selection for a section' })
  @ApiResponse({ status: 200, type: SectionRoutingResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid card terminal or section constraint' })
  @ApiResponse({ status: 404, description: 'Section not found' })
  async assignSectionCardTerminals(
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: AssignSectionCardTerminalsDto,
    @CurrentUser() user: any,
  ): Promise<SectionRoutingResponseDto> {
    return this.paymentRoutingService.assignSectionCardTerminals(sectionId, dto, user?.sub || user?.id);
  }
}

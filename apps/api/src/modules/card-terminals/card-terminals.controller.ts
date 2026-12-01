import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CardTerminalsService } from './card-terminals.service';
import {
  CreateCardTerminalDto,
  UpdateCardTerminalDto,
  CardTerminalFilterDto,
  ChangeCardTerminalStatusDto,
  CardTerminalResponseDto,
  PaginatedCardTerminalsResponseDto,
} from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import {
  RequireAnyPermissions,
  RequirePermissions,
} from '../../common/decorators/require-permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Card Terminals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('card-terminals')
export class CardTerminalsController {
  constructor(private readonly cardTerminalsService: CardTerminalsService) {}

  @Get()
  @RequireAnyPermissions(
    'card_terminals.read',
    'payment_routing.read',
    'payments.initiate_card',
    'pos:operate',
  )
  @ApiOperation({ summary: 'List and search physical card terminals' })
  @ApiResponse({ status: 200, type: PaginatedCardTerminalsResponseDto })
  async findAll(@Query() filter: CardTerminalFilterDto): Promise<PaginatedCardTerminalsResponseDto> {
    return this.cardTerminalsService.findAll(filter);
  }

  @Get(':id')
  @RequirePermissions('card_terminals.read')
  @ApiOperation({ summary: 'Get card terminal details by ID' })
  @ApiResponse({ status: 200, type: CardTerminalResponseDto })
  @ApiResponse({ status: 404, description: 'Card terminal not found' })
  async findById(@Param('id', ParseUUIDPipe) id: string): Promise<CardTerminalResponseDto> {
    return this.cardTerminalsService.findById(id);
  }

  @Post()
  @RequirePermissions('card_terminals.create')
  @ApiOperation({ summary: 'Register a new physical card terminal' })
  @ApiResponse({ status: 201, type: CardTerminalResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 409, description: 'Terminal code already exists' })
  async create(
    @Body() dto: CreateCardTerminalDto,
    @CurrentUser() user: any,
  ): Promise<CardTerminalResponseDto> {
    return this.cardTerminalsService.create(dto, user?.sub || user?.id);
  }

  @Patch(':id')
  @RequirePermissions('card_terminals.update')
  @ApiOperation({ summary: 'Update card terminal details' })
  @ApiResponse({ status: 200, type: CardTerminalResponseDto })
  @ApiResponse({ status: 404, description: 'Card terminal not found' })
  @ApiResponse({ status: 409, description: 'Terminal code conflict' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCardTerminalDto,
    @CurrentUser() user: any,
  ): Promise<CardTerminalResponseDto> {
    return this.cardTerminalsService.update(id, dto, user?.sub || user?.id);
  }

  @Patch(':id/status')
  @RequirePermissions('card_terminals.manage_status')
  @ApiOperation({ summary: 'Activate or deactivate a card terminal' })
  @ApiResponse({ status: 200, type: CardTerminalResponseDto })
  @ApiResponse({ status: 404, description: 'Card terminal not found' })
  async changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeCardTerminalStatusDto,
    @CurrentUser() user: any,
  ): Promise<CardTerminalResponseDto> {
    return this.cardTerminalsService.changeStatus(id, dto, user?.sub || user?.id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('card_terminals.update')
  @ApiOperation({ summary: 'Safely delete an unassigned card terminal' })
  @ApiResponse({ status: 200, description: 'Card terminal deleted successfully' })
  @ApiResponse({ status: 404, description: 'Card terminal not found' })
  @ApiResponse({ status: 409, description: 'Card terminal is assigned to sections' })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: any,
  ): Promise<{ success: boolean; message: string }> {
    return this.cardTerminalsService.delete(id, user?.sub || user?.id);
  }
}

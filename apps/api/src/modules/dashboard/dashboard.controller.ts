import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { DashboardService, DashboardSummaryDto, GlobalSearchResultDto } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'Get dashboard KPI summary and revenue metrics',
    description: 'Computes real statistics for customers, appointments, services, and local business revenue.',
  })
  @ApiResponse({ status: 200, description: 'Authoritative dashboard KPI summary' })
  async getSummary(
    @Query('timeframe') timeframe?: 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH',
  ): Promise<DashboardSummaryDto> {
    return this.dashboardService.getSummary(timeframe || 'THIS_MONTH');
  }

  @Get('search')
  @ApiOperation({
    summary: 'Global header search across customers, bookings, and services',
    description: 'Fast fuzzy search across authoritative modules with user access verification.',
  })
  @ApiResponse({ status: 200, description: 'Grouped global search results' })
  async globalSearch(@Query('q') query: string): Promise<GlobalSearchResultDto> {
    return this.dashboardService.globalSearch(query || '');
  }
}


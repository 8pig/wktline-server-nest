import { Controller, Get, Query } from '@nestjs/common';
import { ProjectOverviewService } from './project-overview.service.js';
import { OverviewQueryDto } from './dto/project.dto.js';

@Controller('project/overview')
export class ProjectOverviewController {
  constructor(private readonly overviewService: ProjectOverviewService) {}

  @Get('getStatistics')
  getStatistics(@Query() query: OverviewQueryDto) {
    return this.overviewService.getStatistics(query);
  }

  @Get('getUserTaskStatusStat')
  getUserTaskStatusStat(@Query() query: OverviewQueryDto) {
    return this.overviewService.getUserTaskStatusStat(query);
  }

  @Get('getUserTaskTypeStat')
  getUserTaskTypeStat(@Query() query: OverviewQueryDto) {
    return this.overviewService.getUserTaskTypeStat(query);
  }

  @Get('getTaskTypeStat')
  getTaskTypeStat(@Query() query: OverviewQueryDto) {
    return this.overviewService.getTaskTypeStat(query);
  }

  @Get('getTaskStatusStat')
  getTaskStatusStat(@Query() query: OverviewQueryDto) {
    return this.overviewService.getTaskStatusStat(query);
  }

  @Get('getUserLaborHourStat')
  getUserLaborHourStat(@Query() query: OverviewQueryDto) {
    return this.overviewService.getUserLaborHourStat(query);
  }

  @Get('getUserTaskCountStat')
  getUserTaskCountStat(@Query() query: OverviewQueryDto) {
    return this.overviewService.getUserTaskCountStat(query);
  }
}

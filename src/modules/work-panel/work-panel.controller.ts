import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import type { AuthUser } from '../../common/auth.types.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  GetLaborHourByUserIdDto,
  GetWorkLaborHourLogsDto,
  GetWorkPanelUserListDto,
  PanelUserIdsDto,
} from './dto/work-panel.dto.js';
import { WorkPanelService } from './work-panel.service.js';

@Controller('work-panel')
export class WorkPanelController {
  constructor(private readonly workPanelService: WorkPanelService) {}

  @Post('addUser')
  @HttpCode(200)
  async addUser(@CurrentUser() user: AuthUser, @Body() dto: PanelUserIdsDto) {
    await this.workPanelService.addUsers(user.uid, dto.userIds);
    return null;
  }

  @Post('delUser')
  @HttpCode(200)
  async delUser(@CurrentUser() user: AuthUser, @Body() dto: PanelUserIdsDto) {
    await this.workPanelService.delUsers(user.uid, dto.userIds);
    return null;
  }

  @Post('getLaborHourLogs')
  @HttpCode(200)
  getLaborHourLogs(@CurrentUser() user: AuthUser, @Body() dto: GetWorkLaborHourLogsDto) {
    return this.workPanelService.getLogs(user.uid, dto);
  }

  @Post('getUserList')
  @HttpCode(200)
  getUserList(@CurrentUser() user: AuthUser, @Body() dto: GetWorkPanelUserListDto) {
    return this.workPanelService.getUserList(user.uid, dto);
  }

  @Post('getLaborHourByUserId')
  @HttpCode(200)
  getLaborHourByUserId(@Body() dto: GetLaborHourByUserIdDto) {
    return this.workPanelService.getByUserId(dto);
  }
}

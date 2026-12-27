import { Body, Controller, Get, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import type { AuthUser } from '../../common/auth.types.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ProjectRoleGuard } from '../../common/guards/project-role.guard.js';
import {
  AddTaskPriorityDto,
  CreateTaskGroupDto,
  CreateTaskStatusDto,
  CreateTaskTypeDto,
  DelTaskGroupDto,
  DelTaskPriorityDto,
  DelTaskStatusDto,
  DelTaskTypeDto,
  GetTaskGroupListQueryDto,
  GetTaskPriorityListQueryDto,
  GetTaskStatusListQueryDto,
  GetTaskTypeListQueryDto,
  UpdateTaskGroupDto,
  UpdateTaskPriorityDto,
  UpdateTaskStatusDto,
  UpdateTaskStatusSortDto,
  UpdateTaskTypeDto,
} from './dto/task-config.dto.js';
import { TaskMetaService } from './task-meta.service.js';

@Controller('task')
export class TaskMetaController {
  constructor(private readonly metaService: TaskMetaService) {}

  // ------------------------------ task group ------------------------------

  @Post('createTaskGroup')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  createTaskGroup(@CurrentUser() user: AuthUser, @Body() dto: CreateTaskGroupDto) {
    return this.metaService.createTaskGroup(user.uid, dto);
  }

  @Post('delTaskGroup')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async delTaskGroup(@Body() dto: DelTaskGroupDto) {
    await this.metaService.delTaskGroup(dto);
    return null;
  }

  @Post('updateTaskGroup')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async updateTaskGroup(@Body() dto: UpdateTaskGroupDto) {
    await this.metaService.updateTaskGroup(dto);
    return null;
  }

  @Get('getTaskGroupList')
  getTaskGroupList(@Query() query: GetTaskGroupListQueryDto) {
    return this.metaService.getTaskGroups(query);
  }

  // ------------------------------- task type -------------------------------

  @Post('createTaskType')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  createTaskType(@CurrentUser() user: AuthUser, @Body() dto: CreateTaskTypeDto) {
    return this.metaService.createTaskType(user.uid, dto);
  }

  @Post('delTaskType')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async delTaskType(@Body() dto: DelTaskTypeDto) {
    await this.metaService.delTaskType(dto);
    return null;
  }

  @Post('updateTaskType')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async updateTaskType(@Body() dto: UpdateTaskTypeDto) {
    await this.metaService.updateTaskType(dto);
    return null;
  }

  @Get('getTaskTypeList')
  getTaskTypeList(@Query() query: GetTaskTypeListQueryDto) {
    return this.metaService.getTaskTypes(query);
  }

  // ------------------------------ task status ------------------------------

  @Post('createTaskStatus')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  createTaskStatus(@CurrentUser() user: AuthUser, @Body() dto: CreateTaskStatusDto) {
    return this.metaService.createTaskStatus(user.uid, dto);
  }

  @Post('delTaskStatus')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async delTaskStatus(@Body() dto: DelTaskStatusDto) {
    await this.metaService.delTaskStatus(dto);
    return null;
  }

  @Post('updateTaskStatus')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async updateTaskStatus(@Body() dto: UpdateTaskStatusDto) {
    await this.metaService.updateTaskStatus(dto);
    return null;
  }

  @Post('updateTaskStatusSort')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async updateTaskStatusSort(@Body() dto: UpdateTaskStatusSortDto) {
    await this.metaService.updateTaskStatusSort(dto);
    return null;
  }

  @Get('getTaskStatusList')
  getTaskStatusList(@Query() query: GetTaskStatusListQueryDto) {
    return this.metaService.getTaskStatuses(query);
  }

  // ----------------------------- task priority -----------------------------
  // Frontend/OpenAPI use POST; legacy cmd.go bound these three as GET. Both are accepted.

  @Get('getTaskPriorityList')
  getTaskPriorityList(@Query() query: GetTaskPriorityListQueryDto) {
    return this.metaService.getTaskPriorities(query);
  }

  @Post('addTaskPriority')
  @HttpCode(200)
  async addTaskPriority(@Body() dto: AddTaskPriorityDto) {
    await this.metaService.addTaskPriority(dto);
    return null;
  }

  @Get('addTaskPriority')
  async addTaskPriorityLegacy(@Query() query: AddTaskPriorityDto) {
    await this.metaService.addTaskPriority(query);
    return null;
  }

  @Post('updateTaskPriority')
  @HttpCode(200)
  async updateTaskPriority(@Body() dto: UpdateTaskPriorityDto) {
    await this.metaService.updateTaskPriority(dto);
    return null;
  }

  @Get('updateTaskPriority')
  async updateTaskPriorityLegacy(@Query() query: UpdateTaskPriorityDto) {
    await this.metaService.updateTaskPriority(query);
    return null;
  }

  @Post('delTaskPriority')
  @HttpCode(200)
  async delTaskPriority(@Body() dto: DelTaskPriorityDto) {
    await this.metaService.delTaskPriority(dto);
    return null;
  }

  @Get('delTaskPriority')
  async delTaskPriorityLegacy(@Query() query: DelTaskPriorityDto) {
    await this.metaService.delTaskPriority(query);
    return null;
  }
}

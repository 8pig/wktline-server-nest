import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import type { AuthUser } from '../../common/auth.types.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  AddTaskActorDto,
  AddTaskAttachmentDto,
  AddTaskLaborHourDto,
  CreateTaskDto,
  CreateTaskOperationLogDto,
  DelTaskActorDto,
  DelTaskAttachmentDto,
  DelTaskDto,
  DelTaskLaborHourDto,
  DelTaskOperationLogDto,
  GetChildTaskListQueryDto,
  GetTaskActorQueryDto,
  GetTaskAttachmentListQueryDto,
  GetTaskDetailQueryDto,
  GetTaskLaborHourListDto,
  GetTaskListByIntervalQueryDto,
  GetTaskListDto,
  GetTaskOperationLogListQueryDto,
  UpdateTaskDto,
  UpdateTaskLaborHourDto,
} from './dto/task.dto.js';
import { TaskActorService } from './task-actor.service.js';
import { TaskAttachmentService } from './task-attachment.service.js';
import { TaskLaborHourService } from './task-labor-hour.service.js';
import { TaskOperationLogService } from './task-operation-log.service.js';
import { TaskService } from './task.service.js';

@Controller('task')
export class TaskController {
  constructor(
    private readonly taskService: TaskService,
    private readonly actorService: TaskActorService,
    private readonly attachmentService: TaskAttachmentService,
    private readonly laborHourService: TaskLaborHourService,
    private readonly logService: TaskOperationLogService,
  ) {}

  // ------------------------------ task core ------------------------------

  @Post('createTask')
  @HttpCode(200)
  createTask(@CurrentUser() user: AuthUser, @Body() dto: CreateTaskDto) {
    return this.taskService.createTask(user.uid, user.role, dto);
  }

  @Post('delTask')
  @HttpCode(200)
  async delTask(@CurrentUser() user: AuthUser, @Body() dto: DelTaskDto) {
    await this.taskService.delTask(user.uid, user.role, dto);
    return null;
  }

  @Post('updateTask')
  @HttpCode(200)
  async updateTask(@CurrentUser() user: AuthUser, @Body() dto: UpdateTaskDto) {
    await this.taskService.updateTask(user.uid, user.role, dto);
    return null;
  }

  @Get('getTaskDetail')
  getTaskDetail(@CurrentUser() user: AuthUser, @Query() query: GetTaskDetailQueryDto) {
    return this.taskService.getTaskDetail(user.uid, user.role, query.id);
  }

  @Post('getTaskList')
  @HttpCode(200)
  getTaskList(@CurrentUser() user: AuthUser, @Body() dto: GetTaskListDto) {
    return this.taskService.getTaskList(user.uid, user.role, dto);
  }

  @Get('getChildTaskList')
  getChildTaskList(@CurrentUser() user: AuthUser, @Query() query: GetChildTaskListQueryDto) {
    return this.taskService.getChildTaskList(user.uid, user.role, query);
  }

  @Get('getIntervalTaskList')
  getIntervalTaskList(
    @CurrentUser() user: AuthUser,
    @Query() query: GetTaskListByIntervalQueryDto,
  ) {
    return this.taskService.getTaskListByInterval(user.uid, query);
  }

  // ------------------------------ task actor ------------------------------

  @Get('getTaskActor')
  getTaskActor(@Query() query: GetTaskActorQueryDto) {
    return this.actorService.getActorList(query);
  }

  @Post('addTaskActor')
  @HttpCode(200)
  async addTaskActor(@CurrentUser() user: AuthUser, @Body() dto: AddTaskActorDto) {
    await this.actorService.addTaskActor(user.uid, user.role, dto);
    return null;
  }

  @Post('delTaskActor')
  @HttpCode(200)
  async delTaskActor(@CurrentUser() user: AuthUser, @Body() dto: DelTaskActorDto) {
    await this.actorService.delTaskActor(user.uid, user.role, dto);
    return null;
  }

  // --------------------------- task attachment ----------------------------

  @Post('addTaskAttachment')
  @HttpCode(200)
  addTaskAttachment(@CurrentUser() user: AuthUser, @Body() dto: AddTaskAttachmentDto) {
    return this.attachmentService.addAttachment(user.uid, user.role, dto);
  }

  @Post('delTaskAttachment')
  @HttpCode(200)
  async delTaskAttachment(@CurrentUser() user: AuthUser, @Body() dto: DelTaskAttachmentDto) {
    await this.attachmentService.delAttachment(user.uid, user.role, dto);
    return null;
  }

  @Get('getTaskAttachmentList')
  getTaskAttachmentList(@Query() query: GetTaskAttachmentListQueryDto) {
    return this.attachmentService.getAttachmentList(query);
  }

  // ---------------------------- task labor hour ----------------------------

  @Post('addLaborHour')
  @HttpCode(200)
  async addLaborHour(@CurrentUser() user: AuthUser, @Body() dto: AddTaskLaborHourDto) {
    await this.laborHourService.addLaborHour(user.uid, user.role, dto);
    return null;
  }

  @Post('delLaborHour')
  @HttpCode(200)
  async delLaborHour(@CurrentUser() user: AuthUser, @Body() dto: DelTaskLaborHourDto) {
    await this.laborHourService.delLaborHour(user.uid, user.role, dto);
    return null;
  }

  @Post('updateLaborHour')
  @HttpCode(200)
  async updateLaborHour(@CurrentUser() user: AuthUser, @Body() dto: UpdateTaskLaborHourDto) {
    await this.laborHourService.updateLaborHour(user.uid, user.role, dto);
    return null;
  }

  @Post('getLaborHourList')
  @HttpCode(200)
  getLaborHourList(@Body() dto: GetTaskLaborHourListDto) {
    return this.laborHourService.getLaborHourList(dto);
  }

  // --------------------------- task operation log ---------------------------

  @Post('createTaskOperationLog')
  @HttpCode(200)
  async createTaskOperationLog(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateTaskOperationLogDto,
  ) {
    await this.logService.createLog(user.uid, dto);
    return null;
  }

  @Post('delTaskOperationLog')
  @HttpCode(200)
  async delTaskOperationLog(@Body() dto: DelTaskOperationLogDto) {
    await this.logService.delLog(dto.id);
    return null;
  }

  @Get('getTaskOperationLogList')
  getTaskOperationLogList(@Query() query: GetTaskOperationLogListQueryDto) {
    return this.logService.getLogList(query);
  }
}

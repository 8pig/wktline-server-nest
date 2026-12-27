import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectRoleGuard } from '../../common/guards/project-role.guard.js';
import {
  Message,
  Task,
  TaskActor,
  TaskAttachment,
  TaskGroup,
  TaskLaborHour,
  TaskOperationLog,
  TaskPriority,
  TaskStatus,
  TaskType,
} from '../../database/entities.js';
import { TaskActorService } from './task-actor.service.js';
import { TaskAttachmentService } from './task-attachment.service.js';
import { TaskLaborHourService } from './task-labor-hour.service.js';
import { TaskMetaController } from './task-meta.controller.js';
import { TaskMetaService } from './task-meta.service.js';
import { TaskOperationLogService } from './task-operation-log.service.js';
import { TaskController } from './task.controller.js';
import { TaskService } from './task.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Task,
      TaskActor,
      TaskAttachment,
      TaskLaborHour,
      TaskOperationLog,
      TaskGroup,
      TaskType,
      TaskStatus,
      TaskPriority,
      Message,
    ]),
  ],
  controllers: [TaskController, TaskMetaController],
  providers: [
    TaskService,
    TaskActorService,
    TaskAttachmentService,
    TaskLaborHourService,
    TaskOperationLogService,
    TaskMetaService,
    ProjectRoleGuard,
  ],
})
export class TaskModule {}

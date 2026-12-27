import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectRoleGuard } from '../../common/guards/project-role.guard.js';
import {
  Message,
  Project,
  ProjectGroup,
  ProjectInvite,
  ProjectUser,
  Task,
  TaskGroup,
  TaskStatus,
  TaskType,
} from '../../database/entities.js';
import { ProjectInviteService } from './project-invite.service.js';
import { ProjectOverviewController } from './project-overview.controller.js';
import { ProjectOverviewService } from './project-overview.service.js';
import { ProjectUserService } from './project-user.service.js';
import { ProjectController } from './project.controller.js';
import { ProjectService } from './project.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Project,
      ProjectGroup,
      ProjectUser,
      ProjectInvite,
      Task,
      TaskGroup,
      TaskStatus,
      TaskType,
      Message,
    ]),
  ],
  controllers: [ProjectController, ProjectOverviewController],
  providers: [
    ProjectService,
    ProjectUserService,
    ProjectInviteService,
    ProjectOverviewService,
    ProjectRoleGuard,
  ],
})
export class ProjectModule {}

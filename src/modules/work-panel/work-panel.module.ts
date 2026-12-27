import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TaskLaborHour, User, UserWorkPanel } from '../../database/entities.js';
import { WorkPanelController } from './work-panel.controller.js';
import { WorkPanelService } from './work-panel.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserWorkPanel, TaskLaborHour, User])],
  controllers: [WorkPanelController],
  providers: [WorkPanelService],
})
export class WorkPanelModule {}

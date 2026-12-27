import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';
import { DATETIME_PATTERN } from '../../work-panel/dto/work-panel.dto.js';

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class SortModeDto {
  @IsOptional()
  @IsString()
  sortKey?: string;

  @IsOptional()
  @IsString()
  mode?: string;
}

export class GetTaskDetailQueryDto {
  @IsString()
  @IsNotEmpty()
  id: string;
}

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsString()
  @IsNotEmpty()
  typeId: string;

  @IsString()
  @IsNotEmpty()
  statusId: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  parentId?: string;

  @IsOptional()
  @IsString()
  handlerId?: string;

  @IsOptional()
  @IsString()
  groupId?: string;

  @IsOptional()
  @IsString()
  priorityId?: string;

  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN, { message: '开始时间格式不对' })
  startTime?: string;

  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN, { message: '结束时间格式不对' })
  endTime?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  planHour?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  laborHour?: number;
}

export class DelTaskDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;
}

export class UpdateTaskDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  parentId?: string;

  @IsOptional()
  @IsString()
  handlerId?: string;

  @IsOptional()
  @IsString()
  statusId?: string;

  @IsOptional()
  @IsString()
  groupId?: string;

  @IsOptional()
  @IsString()
  typeId?: string;

  @IsOptional()
  @IsString()
  priority?: string;

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsString()
  endTime?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  planHour?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  laborHour?: number;
}

export class GetTaskListDto {
  @IsOptional()
  @IsString()
  keywords?: string;

  @IsOptional()
  @IsString()
  projectId?: string;

  @IsOptional()
  @IsString()
  parentId?: string;

  @IsOptional()
  @IsString()
  handlerId?: string;

  @IsOptional()
  @IsString()
  creatorId?: string;

  @IsOptional()
  @IsString()
  actorId?: string;

  @IsOptional()
  @IsString()
  statusId?: string;

  @IsOptional()
  @IsString()
  groupId?: string;

  @IsOptional()
  @IsString()
  typeId?: string;

  @IsOptional()
  @IsString()
  priority?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => SortModeDto)
  sortMode?: SortModeDto;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

export class GetChildTaskListQueryDto {
  @IsString()
  @IsNotEmpty({ message: '任务id 不能为空' })
  parentId: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

export class GetTaskListByIntervalQueryDto {
  @IsString()
  @IsNotEmpty()
  @Matches(DATETIME_PATTERN, { message: 'startTime格式错误' })
  startTime: string;

  @IsString()
  @IsNotEmpty()
  @Matches(DATETIME_PATTERN, { message: 'endTime格式错误' })
  endTime: string;
}

// ------------------------------ task actor ------------------------------

export class GetTaskActorQueryDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  taskId: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

export class AddTaskActorDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsString()
  @IsNotEmpty({ message: '任务id不能为空' })
  taskId: string;

  @IsArray()
  @ArrayNotEmpty({ message: 'userIds不能为空' })
  @IsString({ each: true })
  userIds: string[];
}

export class DelTaskActorDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsString()
  @IsNotEmpty({ message: '任务id不能为空' })
  taskId: string;

  @IsArray()
  @ArrayNotEmpty({ message: 'userIds不能为空' })
  @IsString({ each: true })
  userIds: string[];
}

// ---------------------------- task attachment ----------------------------

export class AddTaskAttachmentDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsString()
  @IsNotEmpty({ message: '任务id不能为空' })
  taskId: string;

  @IsString()
  @IsNotEmpty({ message: '资源id不能为空' })
  resourceId: string;
}

export class DelTaskAttachmentDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsString()
  @IsNotEmpty({ message: '附件id不能为空' })
  id: string;
}

export class GetTaskAttachmentListQueryDto {
  @IsOptional()
  @IsString()
  projectId?: string;

  @IsOptional()
  @IsString()
  taskId?: string;

  @IsOptional()
  @IsString()
  creatorId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

// ----------------------------- task labor hour -----------------------------

export class AddTaskLaborHourDto {
  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsString()
  @IsNotEmpty()
  taskId: string;

  @IsString()
  @Matches(DATE_PATTERN, { message: '时间格式错误 YYYY-MM-DD' })
  date: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  hour?: number;

  @IsOptional()
  @IsString()
  description?: string;
}

export class DelTaskLaborHourDto {
  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsString()
  @IsNotEmpty()
  taskId: string;

  @IsString()
  @IsNotEmpty()
  id: string;
}

export class UpdateTaskLaborHourDto {
  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsString()
  @IsNotEmpty()
  id: string;

  @IsString()
  @IsNotEmpty()
  taskId: string;

  @IsString()
  @Matches(DATE_PATTERN, { message: '时间格式错误 YYYY-MM-DD' })
  date: string;

  @Type(() => Number)
  @IsNumber({}, { message: 'hour不能为空' })
  hour: number;

  @IsString()
  @IsNotEmpty({ message: 'description不能为空' })
  description: string;
}

export class GetTaskLaborHourListDto {
  @IsString()
  @IsNotEmpty()
  taskId: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

// --------------------------- task operation log ---------------------------

export class CreateTaskOperationLogDto {
  @IsString()
  @IsNotEmpty()
  taskId: string;

  @IsString()
  @IsNotEmpty({ message: '日志名不能为空' })
  name: string;

  @IsString()
  @IsNotEmpty()
  type: string;

  @IsOptional()
  @IsString()
  content?: string;

  @IsOptional()
  @IsString()
  desc?: string;
}

export class DelTaskOperationLogDto {
  @IsString()
  @IsNotEmpty({ message: '任务类型id不能为空' })
  id: string;
}

export class GetTaskOperationLogListQueryDto {
  @IsString()
  @IsNotEmpty({ message: '日志id不能为空' })
  taskId: string;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

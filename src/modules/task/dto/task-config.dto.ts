import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

// ------------------------------ task group ------------------------------

export class CreateTaskGroupDto {
  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsString()
  @IsNotEmpty({ message: '任务分组名不能为空' })
  groupName: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class DelTaskGroupDto {
  @IsString()
  @IsNotEmpty({ message: '任务分组id不能为空' })
  id: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;
}

export class UpdateTaskGroupDto {
  @IsString()
  @IsNotEmpty({ message: '任务分组id不能为空' })
  id: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsOptional()
  @IsString()
  groupName?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class GetTaskGroupListQueryDto {
  @IsOptional()
  @IsString()
  keywords?: string;

  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

// ------------------------------- task type -------------------------------

export class CreateTaskTypeDto {
  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsString()
  @IsNotEmpty({ message: '任务类型名不能为空' })
  name: string;

  @IsString()
  @IsNotEmpty({ message: '颜色不能为空' })
  color: string;
}

export class DelTaskTypeDto {
  @IsString()
  @IsNotEmpty({ message: '任务类型id不能为空' })
  id: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;
}

export class UpdateTaskTypeDto {
  @IsString()
  @IsNotEmpty({ message: '任务类型id不能为空' })
  id: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  color?: string;
}

export class GetTaskTypeListQueryDto {
  @IsOptional()
  @IsString()
  keywords?: string;

  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

// ------------------------------ task status ------------------------------

export class CreateTaskStatusDto {
  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsString()
  @IsNotEmpty({ message: '任务状态名不能为空' })
  name: string;

  @IsString()
  @IsNotEmpty({ message: '颜色不能为空' })
  color: string;

  @IsString()
  @IsNotEmpty({ message: '枚举不能为空' })
  enum: string;
}

export class DelTaskStatusDto {
  @IsString()
  @IsNotEmpty({ message: '任务状态id不能为空' })
  id: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;
}

export class UpdateTaskStatusDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsString()
  @IsNotEmpty({ message: '任务状态id不能为空' })
  id: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  color?: string;

  @Type(() => Number)
  @IsInt()
  sort: number;

  @IsOptional()
  @IsString()
  enum?: string;
}

export class SortMapItemDto {
  @IsString()
  @IsNotEmpty({ message: '任务状态id不能为空' })
  id: string;

  @Type(() => Number)
  @IsInt()
  sort: number;
}

export class UpdateTaskStatusSortDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SortMapItemDto)
  sortMapList?: SortMapItemDto[];

  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;
}

export class GetTaskStatusListQueryDto {
  @IsOptional()
  @IsString()
  keywords?: string;

  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

// ----------------------------- task priority -----------------------------

export class GetTaskPriorityListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

export class AddTaskPriorityDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  color: string;
}

export class UpdateTaskPriorityDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  color: string;
}

export class DelTaskPriorityDto {
  @IsString()
  @IsNotEmpty()
  id: string;
}

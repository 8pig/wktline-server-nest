import { Transform, Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { DATETIME_PATTERN } from '../../work-panel/dto/work-panel.dto.js';

const toBool = ({ value }: { value: unknown }): boolean =>
  value === true || value === 'true' || value === 1 || value === '1';

export class GetProjectInfoQueryDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  id: string;
}

export class CreateProjectDto {
  @IsString()
  @IsNotEmpty({ message: '项目名不能为空' })
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  headerImg?: string;

  @IsString()
  @IsNotEmpty({ message: '项目分组不能为空' })
  groupId: string;

  @IsOptional()
  @IsString()
  showType?: string;
}

export class DelProjectDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;
}

export class UpdateProjectDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  headerImg?: string;

  @IsOptional()
  @IsString()
  ownerId?: string;

  @IsOptional()
  @IsString()
  groupId?: string;

  @IsOptional()
  @IsString()
  showType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}

export class GetProjectListDto {
  @IsOptional()
  @IsString()
  keywords?: string;

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  isOwner?: boolean;

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  isCreator?: boolean;

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  isJoined?: boolean;

  @IsOptional()
  @IsString()
  groupId?: string;

  @IsOptional()
  @IsString()
  showType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

export class CreateProjectGroupDto {
  @IsString()
  @IsNotEmpty({ message: '项目名不能为空' })
  name: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class DelProjectGroupDto {
  @IsString()
  @IsNotEmpty({ message: '项目分组id不能为空' })
  id: string;
}

export class UpdateProjectGroupDto {
  @IsString()
  @IsNotEmpty({ message: '项目分组id不能为空' })
  id: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class GetProjectGroupListDto {
  @IsOptional()
  @IsString()
  keywords?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

export class GetProjectUserDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsOptional()
  @IsString()
  keywords?: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

export class AddProjectUserByIdsDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsArray()
  @ArrayNotEmpty({ message: 'userIds不能为空' })
  @IsString({ each: true })
  userIds: string[];
}

export class DelProjectUserByIdsDto {
  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsArray()
  @ArrayNotEmpty({ message: 'userIds不能为空' })
  @IsString({ each: true })
  userIds: string[];
}

export class UpdateProjectUserRoleDto {
  @IsString()
  @IsNotEmpty({ message: '用户id不能为空' })
  userId: string;

  @IsString()
  @IsNotEmpty({ message: '项目id不能为空' })
  projectId: string;

  @IsString()
  @IsNotEmpty({ message: '用户角色不能为空' })
  @IsIn(['USER', 'ADMIN'], { message: 'role可写范围为USER,ADMIN' })
  role: string;
}

export class GenProjectInviteCodeDto {
  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsString()
  @IsNotEmpty()
  @Matches(DATETIME_PATTERN, { message: 'deadline格式错误' })
  deadline: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  maxInviteCount?: number;
}

export class GetProjectInviteInfoDto {
  @IsString()
  @IsNotEmpty()
  code: string;
}

export class InJoinInviteDto {
  @IsString()
  @IsNotEmpty()
  code: string;
}

export class DelInviteCodeDto {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsOptional()
  @IsString()
  projectId?: string;
}

export class GetProjectInviteListDto {
  @IsString()
  @IsNotEmpty()
  projectId: string;
}

export class OverviewQueryDto {
  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsOptional()
  @IsString()
  groupId?: string;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsString()
  endTime?: string;
}

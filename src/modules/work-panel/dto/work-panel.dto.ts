import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

export const DATETIME_PATTERN = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/;

export class PanelUserIdsDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'userIds不能为空' })
  @IsString({ each: true })
  userIds: string[];
}

export class GetWorkLaborHourLogsDto {
  @IsOptional()
  @IsString()
  @Matches(DATETIME_PATTERN, { message: '开始时间格式错误 YYYY-MM-DD hh:mm:ss' })
  startTime?: string;

  @IsOptional()
  @IsString()
  @Matches(DATETIME_PATTERN, { message: '开始时间必须小于结束时间' })
  endTime?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;
}

export class GetWorkPanelUserListDto {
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

export class GetLaborHourByUserIdDto {
  @IsOptional()
  @IsString()
  @Matches(DATETIME_PATTERN, { message: '开始时间格式错误 YYYY-MM-DD hh:mm:ss' })
  startTime?: string;

  @IsOptional()
  @IsString()
  @Matches(DATETIME_PATTERN, { message: '开始时间必须小于结束时间' })
  endTime?: string;

  @IsString()
  @IsNotEmpty({ message: 'userId不能为空' })
  userId: string;
}

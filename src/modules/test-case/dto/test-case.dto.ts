import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class GetCaseDetailQueryDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;
}

export class CreateTestCaseDto {
  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  description: string;
}

export class DelTestCaseDto {
  // Legacy JSON key is capital `Id` for test-case DTOs.
  @IsString()
  @IsNotEmpty()
  Id: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;
}

export class UpdateTestCaseDto {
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
  status?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  progress?: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  value?: string;
}

export class GetTestCaseListDto {
  @IsString()
  @IsNotEmpty()
  projectId: string;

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

export class AddTestCaseActorsDto {
  @IsString()
  @IsNotEmpty()
  Id: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsArray()
  @ArrayNotEmpty({ message: 'actorIds不能为空' })
  @IsString({ each: true })
  actorIds: string[];
}

export class DelTestCaseActorsDto {
  @IsString()
  @IsNotEmpty()
  Id: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsArray()
  @ArrayNotEmpty({ message: 'actorIds不能为空' })
  @IsString({ each: true })
  actorIds: string[];
}

export class AddTestCaseLockDto {
  @IsString()
  @IsNotEmpty()
  Id: string;
}

export class DelTestCaseLockDto {
  @IsString()
  @IsNotEmpty()
  Id: string;
}

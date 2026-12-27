import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty({ message: '用户名不能为空' })
  username: string;

  @IsString()
  @IsNotEmpty({ message: '用户昵称不能为空' })
  nickname: string;

  @Type(() => Number)
  @IsInt()
  @IsNotEmpty({ message: '用户手机号不能为空' })
  phone: number;

  @IsString()
  @IsNotEmpty({ message: '用户邮箱不能为空' })
  email: string;

  @IsString()
  @IsNotEmpty({ message: '用户头像不能为空' })
  avatar: string;

  @IsString()
  @IsNotEmpty()
  role: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}

export class DelUserByIdDto {
  @IsString()
  @IsNotEmpty({ message: '用户 id 不能为空' })
  id: string;
}

export class UpdateUserInfoDto {
  @IsString()
  @IsNotEmpty({ message: '用户 id 不能为空' })
  id: string;

  @IsOptional()
  @IsString()
  username?: string;

  @IsOptional()
  @IsString()
  nickname?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  phone?: number;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  avatar?: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}

export class UserIdQueryDto {
  @IsString()
  @IsNotEmpty({ message: '用户 id 不能为空' })
  id: string;
}

export class UserListDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pageSize?: number;

  @IsOptional()
  @IsString()
  keywords?: string;

  @IsOptional()
  @IsString()
  role?: string;
}

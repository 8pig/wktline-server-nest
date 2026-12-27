import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ReadMessageDto {
  @IsString()
  @IsNotEmpty({ message: '消息id不能为空' })
  id: string;
}

export class MessageDetailDto {
  @IsString()
  @IsNotEmpty({ message: '消息id不能为空' })
  id: string;
}

export class CreateMessageDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  content: string;

  @IsString()
  @IsNotEmpty()
  type: string;

  @IsOptional()
  @IsString()
  projectId?: string;

  @IsOptional()
  @IsString()
  taskId?: string;

  @IsString()
  @IsNotEmpty()
  receiverId: string;

  @IsString()
  @IsNotEmpty()
  senderId: string;
}

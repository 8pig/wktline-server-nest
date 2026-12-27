// Auto-generated from wktline-table-data-structure.sql. Do not edit by hand.
import { Column, Entity, PrimaryColumn } from 'typeorm';

export const DECIMAL_TRANSFORMER = {
  to: (v: number | null) => v,
  from: (v: string | null) => (v === null ? null : Number(v)),
};

@Entity('config')
export class Config {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 128 })
  key: string;

  @Column({ type: 'json', nullable: true })
  value: any;

  @Column({ type: 'timestamp', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

  @Column({ type: 'timestamp', nullable: true, name: 'created_at' })
  createdAt: Date | null;

}

@Entity('message')
export class Message {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 256 })
  title: string;

  @Column({ type: 'text', nullable: true })
  content: string | null;

  @Column({ type: 'varchar', length: 16, nullable: true, name: 'content_type' })
  contentType: string | null;

  @Column({ type: 'int' })
  status: number;

  @Column({ type: 'varchar', length: 128, name: 'msg_type' })
  msgType: string;

  @Column({ type: 'varchar', length: 32, nullable: true, name: 'project_id' })
  projectId: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true, name: 'task_id' })
  taskId: string | null;

  @Column({ type: 'varchar', length: 32, name: 'receiver_id' })
  receiverId: string;

  @Column({ type: 'varchar', length: 32, name: 'sender_id' })
  senderId: string;

  @Column({ type: 'timestamp', nullable: true, name: 'deleted_at' })
  deletedAt: Date | null;

  @Column({ type: 'timestamp', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'timestamp', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('project')
export class Project {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 64 })
  name: string;

  @Column({ type: 'varchar', length: 512 })
  description: string;

  @Column({ type: 'varchar', length: 256, nullable: true, name: 'header_img' })
  headerImg: string | null;

  @Column({ type: 'varchar', length: 32, name: 'creator_id' })
  creatorId: string;

  @Column({ type: 'varchar', length: 32, name: 'owner_id' })
  ownerId: string;

  @Column({ type: 'bigint', nullable: true, name: 'operator_id' })
  operatorId: string | null;

  @Column({ type: 'varchar', length: 32, name: 'group_id' })
  groupId: string;

  @Column({ type: 'tinyint' })
  status: number;

  @Column({ type: 'varchar', length: 10, nullable: true, name: 'show_type' })
  showType: string | null;

  @Column({ type: 'timestamp', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'timestamp', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

  @Column({ type: 'timestamp', nullable: true, name: 'deleted_at' })
  deletedAt: Date | null;

}

@Entity('project_group')
export class ProjectGroup {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 256 })
  name: string;

  @Column({ type: 'varchar', length: 256, nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 32, name: 'operator_id' })
  operatorId: string;

  @Column({ type: 'datetime', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'datetime', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('project_invite')
export class ProjectInvite {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 32, name: 'project_id' })
  projectId: string;

  @Column({ type: 'varchar', length: 32, name: 'inviter_id' })
  inviterId: string;

  @Column({ type: 'timestamp' })
  deadline: Date;

  @Column({ type: 'int', nullable: true, name: 'max_invite_count' })
  maxInviteCount: number | null;

  @Column({ type: 'int', nullable: true, name: 'joined_count' })
  joinedCount: number | null;

  @Column({ type: 'timestamp', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'timestamp', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

  @Column({ type: 'timestamp', nullable: true, name: 'deleted_at' })
  deletedAt: Date | null;

}

@Entity('project_user')
export class ProjectUser {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 32, name: 'project_id' })
  projectId: string;

  @Column({ type: 'varchar', length: 32, name: 'user_id' })
  userId: string;

  @Column({ type: 'varchar', length: 12 })
  role: string;

  @Column({ type: 'datetime', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'datetime', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('resource')
export class Resource {
  // BUGFIX(metadata): DDL declares `UNIQUE KEY id (id)` instead of PRIMARY KEY; TypeORM requires a primary column.
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 256, nullable: true })
  url: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  type: string | null;

  @Column({ type: 'bigint', nullable: true })
  size: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  hash: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true, name: 'bucket_hash' })
  bucketHash: string | null;

  @Column({ type: 'bigint', nullable: true, name: 'creator_id' })
  creatorId: string | null;

  @Column({ type: 'datetime', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'datetime', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('task')
export class Task {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'char', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 32, name: 'project_id' })
  projectId: string;

  @Column({ type: 'varchar', length: 32, nullable: true, name: 'handler_id' })
  handlerId: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true, name: 'group_id' })
  groupId: string | null;

  @Column({ type: 'varchar', length: 32, name: 'status_id' })
  statusId: string;

  @Column({ type: 'varchar', length: 32, name: 'creator_id' })
  creatorId: string;

  @Column({ type: 'varchar', length: 32, nullable: true, name: 'parent_id' })
  parentId: string | null;

  @Column({ type: 'varchar', length: 32, name: 'type_id' })
  typeId: string;

  @Column({ type: 'varchar', length: 32 })
  priority: string;

  @Column({ type: 'int', nullable: true })
  progress: number | null;

  @Column({ type: 'decimal', precision: 10, scale: 1, transformer: DECIMAL_TRANSFORMER, nullable: true, name: 'plan_hour' })
  planHour: number | null;

  @Column({ type: 'decimal', precision: 10, scale: 1, transformer: DECIMAL_TRANSFORMER, nullable: true, name: 'labor_hour' })
  laborHour: number | null;

  @Column({ type: 'date', nullable: true, name: 'start_time' })
  startTime: string | null;

  @Column({ type: 'date', nullable: true, name: 'end_time' })
  endTime: string | null;

  @Column({ type: 'date', nullable: true, name: 'finished_time' })
  finishedTime: string | null;

  @Column({ type: 'timestamp', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'timestamp', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('task_actor')
export class TaskActor {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 32, name: 'task_id' })
  taskId: string;

  @Column({ type: 'varchar', length: 32, name: 'user_id' })
  userId: string;

  @Column({ type: 'varchar', length: 32, name: 'operator_id' })
  operatorId: string;

  @Column({ type: 'timestamp', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'timestamp', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('task_attachment')
export class TaskAttachment {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 32, name: 'project_id' })
  projectId: string;

  @Column({ type: 'varchar', length: 32, name: 'task_id' })
  taskId: string;

  @Column({ type: 'varchar', length: 32, name: 'resource_id' })
  resourceId: string;

  @Column({ type: 'varchar', length: 32, name: 'creator_id' })
  creatorId: string;

  @Column({ type: 'datetime', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'datetime', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('task_group')
export class TaskGroup {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 32, name: 'project_id' })
  projectId: string;

  @Column({ type: 'varchar', length: 100, name: 'group_name' })
  groupName: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 32, name: 'operator_id' })
  operatorId: string;

  @Column({ type: 'datetime', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'datetime', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('task_labor_hour')
export class TaskLaborHour {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 32, name: 'task_id' })
  taskId: string;

  @Column({ type: 'varchar', length: 32, name: 'project_id' })
  projectId: string;

  @Column({ type: 'varchar', length: 32, name: 'user_id' })
  userId: string;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'decimal', precision: 10, scale: 1, transformer: DECIMAL_TRANSFORMER })
  hour: number;

  @Column({ type: 'varchar', length: 1024 })
  description: string;

  @Column({ type: 'timestamp', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'timestamp', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('task_operation_log')
export class TaskOperationLog {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 32, name: 'task_id' })
  taskId: string;

  @Column({ type: 'varchar', length: 32, name: 'user_id' })
  userId: string;

  @Column({ type: 'varchar', length: 100 })
  type: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'text', nullable: true })
  desc: string | null;

  @Column({ type: 'timestamp', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'timestamp', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('task_priority')
export class TaskPriority {
  @PrimaryColumn({ type: 'varchar', length: 8 })
  id: string;

  @Column({ type: 'varchar', length: 50 })
  name: string;

  @Column({ type: 'varchar', length: 9 })
  color: string;

  @Column({ type: 'datetime', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'datetime', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('task_status')
export class TaskStatus {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 32, name: 'project_id' })
  projectId: string;

  @Column({ type: 'varchar', length: 50 })
  name: string;

  @Column({ type: 'varchar', length: 100, name: 'enum' })
  enumValue: string;

  @Column({ type: 'varchar', length: 15 })
  color: string;

  @Column({ type: 'int' })
  sort: number;

  @Column({ type: 'varchar', length: 32, name: 'operator_id' })
  operatorId: string;

  @Column({ type: 'datetime', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'datetime', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

  @Column({ type: 'int', name: 'default' })
  defaultValue: number;

}

@Entity('task_type')
export class TaskType {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 32, name: 'project_id' })
  projectId: string;

  @Column({ type: 'varchar', length: 64 })
  name: string;

  @Column({ type: 'varchar', length: 20 })
  color: string;

  @Column({ type: 'varchar', length: 32, name: 'operator_id' })
  operatorId: string;

  @Column({ type: 'timestamp', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'timestamp', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('test_case')
export class TestCase {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 128 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'json', nullable: true })
  value: any;

  @Column({ type: 'int' })
  progress: number;

  @Column({ type: 'varchar', length: 32, name: 'project_id' })
  projectId: string;

  @Column({ type: 'varchar', length: 32, name: 'creator_id' })
  creatorId: string;

  @Column({ type: 'json', name: 'actor_ids' })
  actorIds: any;

  @Column({ type: 'varchar', length: 32 })
  status: string;

  @Column({ type: 'varchar', length: 32, nullable: true, name: 'editor_id' })
  editorId: string | null;

  @Column({ type: 'timestamp', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'timestamp', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

  @Column({ type: 'timestamp', nullable: true, name: 'deleted_at' })
  deletedAt: Date | null;

}

@Entity('user')
export class User {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 256, nullable: true })
  avatar: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  username: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  nickname: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  password: string | null;

  @Column({ type: 'tinyint', nullable: true })
  age: number | null;

  @Column({ type: 'tinyint' })
  six: number;

  @Column({ type: 'int' })
  status: number;

  @Column({ type: 'bigint' })
  phone: string;

  @Column({ type: 'bigint', nullable: true, name: 'emp_number' })
  empNumber: string | null;

  @Column({ type: 'varchar', length: 100 })
  email: string;

  @Column({ type: 'varchar', length: 100 })
  role: string;

  @Column({ type: 'bigint', nullable: true, name: 'department_id' })
  departmentId: string | null;

  @Column({ type: 'int', name: 'is_update' })
  isUpdate: number;

  @Column({ type: 'timestamp', nullable: true, name: 'created_at' })
  createdAt: Date | null;

  @Column({ type: 'timestamp', nullable: true, name: 'updated_at' })
  updatedAt: Date | null;

}

@Entity('user_config')
export class UserConfig {
  @PrimaryColumn({ type: 'varchar', length: 32, name: 'user_id' })
  userId: string;

  @Column({ type: 'varchar', length: 512, nullable: true, name: 'call_url' })
  callUrl: string | null;

}

@Entity('user_work_panel')
export class UserWorkPanel {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 32, name: 'workmate_id' })
  workmateId: string;

  @Column({ type: 'varchar', length: 32, name: 'user_id' })
  userId: string;

  @Column({ type: 'datetime', name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'datetime', name: 'updated_at' })
  updatedAt: Date;

}

export const ENTITIES = [
  Config,
  Message,
  Project,
  ProjectGroup,
  ProjectInvite,
  ProjectUser,
  Resource,
  Task,
  TaskActor,
  TaskAttachment,
  TaskGroup,
  TaskLaborHour,
  TaskOperationLog,
  TaskPriority,
  TaskStatus,
  TaskType,
  TestCase,
  User,
  UserConfig,
  UserWorkPanel,
];

import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BizException } from '../../common/errors/biz.exception.js';
import { genId } from '../../common/utils/ids.js';
import { TaskGroup, TaskPriority, TaskStatus, TaskType } from '../../database/entities.js';
import {
  AddTaskPriorityDto,
  CreateTaskGroupDto,
  CreateTaskStatusDto,
  CreateTaskTypeDto,
  DelTaskGroupDto,
  DelTaskPriorityDto,
  DelTaskStatusDto,
  DelTaskTypeDto,
  GetTaskGroupListQueryDto,
  GetTaskPriorityListQueryDto,
  GetTaskStatusListQueryDto,
  GetTaskTypeListQueryDto,
  UpdateTaskGroupDto,
  UpdateTaskPriorityDto,
  UpdateTaskStatusDto,
  UpdateTaskStatusSortDto,
  UpdateTaskTypeDto,
} from './dto/task-config.dto.js';

const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const positive = (value: number | undefined, fallback: number): number =>
  value && value > 0 ? value : fallback;

@Injectable()
export class TaskMetaService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // ------------------------------ task group ------------------------------

  async createTaskGroup(uid: string, dto: CreateTaskGroupDto) {
    const id = genId();
    const now = new Date();
    await this.dataSource.getRepository(TaskGroup).insert({
      id,
      projectId: dto.projectId,
      groupName: dto.groupName,
      description: dto.description ?? '',
      operatorId: uid,
      createdAt: now,
      updatedAt: now,
    });
    return { id };
  }

  async delTaskGroup(dto: DelTaskGroupDto): Promise<void> {
    const rows: { n: number | string }[] = await this.dataSource.query(
      'SELECT COUNT(*) AS n FROM task WHERE group_id = ?',
      [dto.id],
    );
    if (Number(rows[0]?.n ?? 0) > 0) throw new BizException(50, '该分组下包含任务，无法删除');
    await this.dataSource.getRepository(TaskGroup).delete({ id: dto.id });
  }

  async updateTaskGroup(dto: UpdateTaskGroupDto): Promise<void> {
    const changes: Partial<TaskGroup> = { updatedAt: new Date() };
    if (dto.groupName !== undefined) changes.groupName = dto.groupName;
    if (dto.description !== undefined) changes.description = dto.description;
    await this.dataSource.getRepository(TaskGroup).update({ id: dto.id }, changes);
  }

  async getTaskGroups(dto: GetTaskGroupListQueryDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const params: unknown[] = [dto.projectId];
    const where = ['project_id = ?'];
    if (dto.keywords) {
      where.push('group_name LIKE ?');
      params.push(`%${dto.keywords}%`);
    }
    const whereSql = where.join(' AND ');
    const countRows: { n: number | string }[] = await this.dataSource.query(
      `SELECT COUNT(*) AS n FROM task_group WHERE ${whereSql}`,
      params,
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT id, group_name, description FROM task_group WHERE ${whereSql}
       ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (pageNo - 1) * pageSize],
    );
    return {
      list: rows.map((row) => ({
        id: str(row.id),
        groupName: str(row.group_name),
        description: str(row.description),
      })),
      pageNo,
      pageSize,
      total: Number(countRows[0]?.n ?? 0),
    };
  }

  // ------------------------------- task type -------------------------------

  async createTaskType(uid: string, dto: CreateTaskTypeDto) {
    const id = genId();
    const now = new Date();
    await this.dataSource.getRepository(TaskType).insert({
      id,
      projectId: dto.projectId,
      name: dto.name,
      color: dto.color,
      operatorId: uid,
      createdAt: now,
      updatedAt: now,
    });
    return { id };
  }

  async delTaskType(dto: DelTaskTypeDto): Promise<void> {
    const rows: { n: number | string }[] = await this.dataSource.query(
      'SELECT COUNT(*) AS n FROM task WHERE type_id = ?',
      [dto.id],
    );
    if (Number(rows[0]?.n ?? 0) > 0) throw new BizException(50, '该类型已被使用，无法删除');
    await this.dataSource.getRepository(TaskType).delete({ id: dto.id });
  }

  async updateTaskType(dto: UpdateTaskTypeDto): Promise<void> {
    await this.dataSource.getRepository(TaskType).update(
      { id: dto.id },
      {
        name: dto.name ?? '',
        color: dto.color ?? '',
        updatedAt: new Date(),
      },
    );
  }

  async getTaskTypes(dto: GetTaskTypeListQueryDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const params: unknown[] = [dto.projectId];
    const where = ['project_id = ?'];
    if (dto.keywords) {
      // BUGFIX: legacy filtered on nonexistent column `group_name`; the type name column is `name`.
      where.push('name LIKE ?');
      params.push(`%${dto.keywords}%`);
    }
    const whereSql = where.join(' AND ');
    const countRows: { n: number | string }[] = await this.dataSource.query(
      `SELECT COUNT(*) AS n FROM task_type WHERE ${whereSql}`,
      params,
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT id, name, color FROM task_type WHERE ${whereSql}
       ORDER BY id ASC LIMIT ? OFFSET ?`,
      [...params, pageSize, (pageNo - 1) * pageSize],
    );
    return {
      list: rows.map((row) => ({ id: str(row.id), name: str(row.name), color: str(row.color) })),
      pageNo,
      pageSize,
      total: Number(countRows[0]?.n ?? 0),
    };
  }

  // ------------------------------ task status ------------------------------

  async createTaskStatus(uid: string, dto: CreateTaskStatusDto) {
    const id = genId();
    const countRows: { n: number | string }[] = await this.dataSource.query(
      'SELECT COUNT(*) AS n FROM task_status WHERE project_id = ?',
      [dto.projectId],
    );
    const sort = Number(countRows[0]?.n ?? 0) + 1;
    const now = new Date();
    await this.dataSource.getRepository(TaskStatus).insert({
      id,
      projectId: dto.projectId,
      name: dto.name,
      color: dto.color,
      enumValue: dto.enum,
      sort,
      operatorId: uid,
      defaultValue: 0,
      createdAt: now,
      updatedAt: now,
    });
    return { id };
  }

  async delTaskStatus(dto: DelTaskStatusDto): Promise<void> {
    const rows: { n: number | string }[] = await this.dataSource.query(
      'SELECT COUNT(*) AS n FROM task WHERE status_id = ?',
      [dto.id],
    );
    if (Number(rows[0]?.n ?? 0) > 0) throw new BizException(50, '该状态下含有任务，无法删除');
    await this.dataSource.getRepository(TaskStatus).delete({ id: dto.id });
  }

  async updateTaskStatus(dto: UpdateTaskStatusDto): Promise<void> {
    // Legacy `sort` field in the request is ignored here (sort is changed via updateTaskStatusSort).
    await this.dataSource.getRepository(TaskStatus).update(
      { id: dto.id },
      {
        name: dto.name ?? '',
        color: dto.color ?? '',
        enumValue: dto.enum ?? '',
        updatedAt: new Date(),
      },
    );
  }

  async updateTaskStatusSort(dto: UpdateTaskStatusSortDto): Promise<void> {
    for (const item of dto.sortMapList ?? []) {
      await this.dataSource.getRepository(TaskStatus).update(
        { id: item.id },
        { sort: item.sort, updatedAt: new Date() },
      );
    }
  }

  async getTaskStatuses(dto: GetTaskStatusListQueryDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const countRows: { n: number | string }[] = await this.dataSource.query(
      'SELECT COUNT(*) AS n FROM task_status WHERE project_id = ?',
      [dto.projectId],
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT id, name, color, \`enum\` AS enumValue, sort, \`default\` AS defaultValue
       FROM task_status WHERE project_id = ? ORDER BY sort ASC LIMIT ? OFFSET ?`,
      [dto.projectId, pageSize, (pageNo - 1) * pageSize],
    );
    return {
      list: rows.map((row) => ({
        id: str(row.id),
        name: str(row.name),
        color: str(row.color),
        sort: Number(row.sort ?? 0),
        enum: str(row.enumValue),
        default: Number(row.defaultValue ?? 0),
      })),
      pageNo,
      pageSize,
      total: Number(countRows[0]?.n ?? 0),
    };
  }

  // ----------------------------- task priority -----------------------------

  async getTaskPriorities(dto: GetTaskPriorityListQueryDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const countRows: { n: number | string }[] = await this.dataSource.query(
      'SELECT COUNT(*) AS n FROM task_priority',
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      'SELECT id, name, color FROM task_priority ORDER BY id ASC LIMIT ? OFFSET ?',
      [pageSize, (pageNo - 1) * pageSize],
    );
    return {
      list: rows.map((row) => ({ id: str(row.id), name: str(row.name), color: str(row.color) })),
      pageNo,
      pageSize,
      total: Number(countRows[0]?.n ?? 0),
    };
  }

  async addTaskPriority(dto: AddTaskPriorityDto): Promise<void> {
    const rows: { n: number | string }[] = await this.dataSource.query(
      'SELECT COUNT(*) AS n FROM task WHERE priority = ?',
      [dto.id],
    );
    if (Number(rows[0]?.n ?? 0) > 0) {
      throw new BizException(59, '该优先级已存在');
    }
    const now = new Date();
    await this.dataSource.getRepository(TaskPriority).insert({
      id: dto.id,
      name: dto.name,
      color: dto.color,
      createdAt: now,
      updatedAt: now,
    });
  }

  async updateTaskPriority(dto: UpdateTaskPriorityDto): Promise<void> {
    await this.dataSource.getRepository(TaskPriority).update(
      { id: dto.id },
      { name: dto.name, color: dto.color, updatedAt: new Date() },
    );
  }

  async delTaskPriority(dto: DelTaskPriorityDto): Promise<void> {
    const rows: { n: number | string }[] = await this.dataSource.query(
      'SELECT COUNT(*) AS n FROM task WHERE priority = ?',
      [dto.id],
    );
    if (Number(rows[0]?.n ?? 0) > 0) {
      throw new BizException(59, '该优先级已被使用，无法删除');
    }
    await this.dataSource.getRepository(TaskPriority).delete({ id: dto.id });
  }
}

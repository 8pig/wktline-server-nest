import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { BizException } from '../../common/errors/biz.exception.js';
import { genId } from '../../common/utils/ids.js';
import { assertProjectMember } from '../../common/utils/project-auth.js';
import { formatDateOnly } from '../../common/utils/serializer.js';
import { TaskLaborHour, TaskOperationLog } from '../../database/entities.js';
import {
  AddTaskLaborHourDto,
  DelTaskLaborHourDto,
  GetTaskLaborHourListDto,
  UpdateTaskLaborHourDto,
} from './dto/task.dto.js';

const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const positive = (value: number | undefined, fallback: number): number =>
  value && value > 0 ? value : fallback;

@Injectable()
export class TaskLaborHourService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  private async insertLog(
    manager: EntityManager,
    taskId: string,
    userId: string,
    logName: string,
    content: string,
  ): Promise<void> {
    const now = new Date();
    await manager.insert(TaskOperationLog, {
      id: genId(),
      taskId,
      userId,
      type: 'DYNAMIC_TASK_LABOR_TIME',
      name: logName,
      content,
      desc: '',
      createdAt: now,
      updatedAt: now,
    });
  }

  async addLaborHour(uid: string, userRole: string, dto: AddTaskLaborHourDto): Promise<void> {
    await assertProjectMember(this.dataSource, { uid, username: '', avatar: '', role: userRole }, dto.projectId);
    const hour = Number(dto.hour ?? 0);
    const now = new Date();
    await this.dataSource.transaction(async (manager) => {
      // Legacy ran three writes in goroutines sharing one `err` (data race); all run sequentially here.
      await manager.query('UPDATE task SET labor_hour = labor_hour + ? WHERE id = ?', [
        hour,
        dto.taskId,
      ]);
      await manager.insert(TaskLaborHour, {
        id: genId(),
        taskId: dto.taskId,
        projectId: dto.projectId,
        userId: uid,
        date: dto.date,
        hour,
        description: dto.description ?? '',
        createdAt: now,
        updatedAt: now,
      });
      await this.insertLog(manager, dto.taskId, uid, '添加实际工时', `${hour}小时`);
    });
  }

  async delLaborHour(uid: string, userRole: string, dto: DelTaskLaborHourDto): Promise<void> {
    await assertProjectMember(this.dataSource, { uid, username: '', avatar: '', role: userRole }, dto.projectId);
    const rows: { hour: string | number; userId: string }[] = await this.dataSource.query(
      'SELECT hour, user_id AS userId FROM task_labor_hour WHERE id = ? LIMIT 1',
      [dto.id],
    );
    if (rows.length === 0 || str(rows[0].userId) !== uid) {
      throw new BizException(50, '只能删除自己的工时');
    }
    const hour = Number(rows[0].hour ?? 0);
    await this.dataSource.transaction(async (manager) => {
      // BUGFIX: legacy called Decrement("labor_hour", -hour), which added the hours back instead
      // of subtracting them when a labor-hour record was deleted.
      await manager.query('UPDATE task SET labor_hour = labor_hour - ? WHERE id = ?', [
        hour,
        dto.taskId,
      ]);
      await this.insertLog(manager, dto.taskId, uid, '删除实际工时', `${hour}小时`);
      await manager.getRepository(TaskLaborHour).delete({ id: dto.id });
    });
  }

  async updateLaborHour(uid: string, userRole: string, dto: UpdateTaskLaborHourDto): Promise<void> {
    await assertProjectMember(this.dataSource, { uid, username: '', avatar: '', role: userRole }, dto.projectId);
    const rows: { hour: string | number }[] = await this.dataSource.query(
      'SELECT hour FROM task_labor_hour WHERE id = ? LIMIT 1',
      [dto.id],
    );
    const oldHour = Number(rows[0]?.hour ?? 0);
    const delta = Number(dto.hour) - oldHour;
    const now = new Date();
    await this.dataSource.transaction(async (manager) => {
      await manager.query('UPDATE task SET labor_hour = labor_hour + ? WHERE id = ?', [
        delta,
        dto.taskId,
      ]);
      await manager.update(
        TaskLaborHour,
        { id: dto.id },
        { date: dto.date, hour: Number(dto.hour), description: dto.description, updatedAt: now },
      );
    });
  }

  async getLaborHourList(dto: GetTaskLaborHourListDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const countRows: { n: number | string }[] = await this.dataSource.query(
      `SELECT COUNT(*) AS n FROM task_labor_hour lh INNER JOIN user u ON u.id = lh.user_id
       WHERE lh.task_id = ?`,
      [dto.taskId],
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT lh.id, lh.date, lh.hour, lh.description, u.id AS userId, u.avatar, u.username
       FROM task_labor_hour lh INNER JOIN user u ON u.id = lh.user_id
       WHERE lh.task_id = ? ORDER BY lh.created_at DESC LIMIT ? OFFSET ?`,
      [dto.taskId, pageSize, (pageNo - 1) * pageSize],
    );
    return {
      list: rows.map((row) => ({
        id: str(row.id),
        userId: str(row.userId),
        username: str(row.username),
        avatar: str(row.avatar),
        hour: Math.trunc(Number(row.hour ?? 0)),
        date: row.date === null || row.date === undefined ? '' : formatDateOnly(row.date as Date | string),
        description: str(row.description),
      })),
      total: Number(countRows[0]?.n ?? 0),
      pageNo,
      pageSize,
    };
  }
}

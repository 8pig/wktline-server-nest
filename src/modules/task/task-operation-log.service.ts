import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { genId } from '../../common/utils/ids.js';
import { TaskOperationLog } from '../../database/entities.js';
import {
  CreateTaskOperationLogDto,
  GetTaskOperationLogListQueryDto,
} from './dto/task.dto.js';

const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const positive = (value: number | undefined, fallback: number): number =>
  value && value > 0 ? value : fallback;

@Injectable()
export class TaskOperationLogService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async createLog(uid: string, dto: CreateTaskOperationLogDto): Promise<void> {
    const now = new Date();
    await this.dataSource.getRepository(TaskOperationLog).insert({
      id: genId(),
      taskId: dto.taskId,
      userId: uid,
      type: dto.type,
      name: dto.name,
      content: dto.content ?? '',
      desc: dto.desc ?? '',
      createdAt: now,
      updatedAt: now,
    });
  }

  async delLog(id: string): Promise<void> {
    await this.dataSource.getRepository(TaskOperationLog).delete({ id });
  }

  async getLogList(dto: GetTaskOperationLogListQueryDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const params: unknown[] = [dto.taskId];
    const where = ['ol.task_id = ?'];
    if (dto.type) {
      where.push('ol.type = ?');
      params.push(dto.type);
    }
    const whereSql = where.join(' AND ');
    const countRows: { n: number | string }[] = await this.dataSource.query(
      `SELECT COUNT(*) AS n FROM task_operation_log ol INNER JOIN user u ON u.id = ol.user_id
       WHERE ${whereSql}`,
      params,
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT ol.id, u.id AS userId, u.username, u.avatar, ol.type, ol.name, ol.content, ol.desc, ol.created_at
       FROM task_operation_log ol INNER JOIN user u ON u.id = ol.user_id
       WHERE ${whereSql} ORDER BY ol.created_at DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (pageNo - 1) * pageSize],
    );
    // Legacy ordered by created_at DESC in SQL, then sorted the page ascending by CreatedAt string.
    const list = rows
      .map((row) => ({
        id: str(row.id),
        name: str(row.name),
        content: str(row.content),
        desc: str(row.desc),
        type: str(row.type),
        userId: str(row.userId),
        avatar: str(row.avatar),
        username: str(row.username),
        createdAt: row.created_at,
      }))
      .sort((a, b) => {
        const ta = a.createdAt instanceof Date ? a.createdAt.getTime() : Date.parse(str(a.createdAt));
        const tb = b.createdAt instanceof Date ? b.createdAt.getTime() : Date.parse(str(b.createdAt));
        if (Number.isNaN(ta) || Number.isNaN(tb)) {
          return str(a.createdAt).localeCompare(str(b.createdAt));
        }
        return ta - tb;
      });
    return {
      list,
      pageNo,
      pageSize,
      total: Number(countRows[0]?.n ?? 0),
    };
  }
}

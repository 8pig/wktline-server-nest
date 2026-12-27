import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { genId } from '../../common/utils/ids.js';
import { assertProjectMember } from '../../common/utils/project-auth.js';
import { TaskAttachment } from '../../database/entities.js';
import {
  AddTaskAttachmentDto,
  DelTaskAttachmentDto,
  GetTaskAttachmentListQueryDto,
} from './dto/task.dto.js';

const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const positive = (value: number | undefined, fallback: number): number =>
  value && value > 0 ? value : fallback;

@Injectable()
export class TaskAttachmentService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async addAttachment(uid: string, userRole: string, dto: AddTaskAttachmentDto) {
    await assertProjectMember(this.dataSource, { uid, username: '', avatar: '', role: userRole }, dto.projectId);
    const id = genId();
    const now = new Date();
    await this.dataSource.getRepository(TaskAttachment).insert({
      id,
      projectId: dto.projectId,
      taskId: dto.taskId,
      resourceId: dto.resourceId,
      creatorId: uid,
      createdAt: now,
      updatedAt: now,
    });
    return { id };
  }

  async delAttachment(uid: string, userRole: string, dto: DelTaskAttachmentDto): Promise<void> {
    await assertProjectMember(this.dataSource, { uid, username: '', avatar: '', role: userRole }, dto.projectId);
    await this.dataSource.getRepository(TaskAttachment).delete({ id: dto.id });
  }

  async getAttachmentList(dto: GetTaskAttachmentListQueryDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const params: unknown[] = [];
    const where = ['ta.resource_id = r.id'];
    if (dto.projectId) {
      where.push('ta.project_id = ?');
      params.push(dto.projectId);
    }
    if (dto.taskId) {
      where.push('ta.task_id = ?');
      params.push(dto.taskId);
    }
    if (dto.creatorId) {
      where.push('ta.creator_id = ?');
      params.push(dto.creatorId);
    }
    const whereSql = where.join(' AND ');
    const countRows: { n: number | string }[] = await this.dataSource.query(
      `SELECT COUNT(*) AS n FROM resource r, task_attachment ta WHERE ${whereSql}`,
      params,
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT ta.id, r.name, r.url, r.type, r.size, r.hash
       FROM resource r, task_attachment ta WHERE ${whereSql}
       ORDER BY ta.id ASC LIMIT ? OFFSET ?`,
      [...params, pageSize, (pageNo - 1) * pageSize],
    );
    return {
      list: rows.map((row) => ({
        id: str(row.id),
        name: str(row.name),
        type: str(row.type),
        url: str(row.url),
        size: str(row.size),
      })),
      pageNo,
      pageSize,
      total: Number(countRows[0]?.n ?? 0),
    };
  }
}

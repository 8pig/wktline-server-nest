import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { Role } from '../../common/auth.types.js';
import { BizException } from '../../common/errors/biz.exception.js';
import { genId } from '../../common/utils/ids.js';
import { assertProjectMember } from '../../common/utils/project-auth.js';
import { Message, TaskActor } from '../../database/entities.js';
import { AddTaskActorDto, DelTaskActorDto, GetTaskActorQueryDto } from './dto/task.dto.js';

const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const positive = (value: number | undefined, fallback: number): number =>
  value && value > 0 ? value : fallback;

@Injectable()
export class TaskActorService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async getActorList(dto: GetTaskActorQueryDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const params: unknown[] = [dto.taskId];
    const whereSql = 'tu.task_id = ?';
    const countRows: { n: number | string }[] = await this.dataSource.query(
      `SELECT COUNT(*) AS n FROM task_actor tu INNER JOIN user u ON u.id = tu.user_id WHERE ${whereSql}`,
      params,
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT u.id, u.username, u.nickname, u.avatar
       FROM task_actor tu INNER JOIN user u ON u.id = tu.user_id
       WHERE ${whereSql} ORDER BY tu.id ASC LIMIT ? OFFSET ?`,
      [...params, pageSize, (pageNo - 1) * pageSize],
    );
    return {
      list: rows.map((row) => ({
        id: str(row.id),
        username: str(row.username),
        nickname: str(row.nickname),
        avatar: str(row.avatar),
      })),
      pageNo,
      pageSize,
      total: Number(countRows[0]?.n ?? 0),
    };
  }

  private async insertActors(uid: string, taskId: string, userIds: string[]): Promise<void> {
    if (userIds.length === 0) return;
    const now = new Date();
    await this.dataSource.getRepository(TaskActor).insert(
      userIds.map((userId) => ({
        id: genId(),
        taskId,
        userId,
        operatorId: uid,
        createdAt: now,
        updatedAt: now,
      })),
    );
  }

  private async createTaskMessages(
    senderId: string,
    projectId: string,
    taskId: string,
    taskName: string,
    userIds: string[],
    title: string,
  ): Promise<void> {
    if (userIds.length === 0) return;
    const now = new Date();
    await this.dataSource.getRepository(Message).insert(
      userIds.map((receiverId) => ({
        id: genId(),
        title,
        content: taskName,
        contentType: 'text',
        status: 0,
        msgType: 'TASK',
        projectId,
        taskId,
        receiverId,
        senderId,
        createdAt: now,
        updatedAt: now,
      })),
    );
  }

  /** Used internally by task creation (no messages). */
  async addActors(uid: string, taskId: string, userIds: string[], isNew: boolean): Promise<void> {
    let toAdd = userIds;
    if (!isNew) {
      const existing: { user_id: string }[] = await this.dataSource.query(
        'SELECT user_id FROM task_actor WHERE task_id = ?',
        [taskId],
      );
      const existingSet = new Set(existing.map((row) => str(row.user_id)));
      toAdd = userIds.filter((userId) => !existingSet.has(userId));
    }
    await this.insertActors(uid, taskId, toAdd);
  }

  async addTaskActor(uid: string, userRole: string, dto: AddTaskActorDto): Promise<void> {
    await assertProjectMember(this.dataSource, { uid, username: '', avatar: '', role: userRole }, dto.projectId);
    await this.addActors(uid, dto.taskId, dto.userIds, false);

    const rows: { name: string }[] = await this.dataSource.query(
      'SELECT name FROM task WHERE id = ? LIMIT 1',
      [dto.taskId],
    );
    if (rows.length === 0) return;
    const taskName = str(rows[0].name);
    await this.createTaskMessages(
      uid,
      dto.projectId,
      dto.taskId,
      taskName,
      dto.userIds,
      `你被添加到任务【${taskName}】参与人`,
    );
  }

  async delTaskActor(uid: string, userRole: string, dto: DelTaskActorDto): Promise<void> {
    await assertProjectMember(this.dataSource, { uid, username: '', avatar: '', role: userRole }, dto.projectId);
    const rows: { id: string; name: string; handler_id: string | null; creator_id: string }[] =
      await this.dataSource.query(
        'SELECT id, name, handler_id, creator_id FROM task WHERE id = ? LIMIT 1',
        [dto.taskId],
      );
    if (rows.length === 0) throw new BizException(50, '任务不存在');
    const task = rows[0];

    const uniqueIds = [...new Set(dto.userIds)];
    // BUGFIX: legacy computed this filtered list for the notification but passed the unfiltered
    // request list to the delete, so creator/handler could be removed despite the comment/intent.
    const filtered = uniqueIds.filter(
      (id) => !(task.handler_id && id === str(task.handler_id)) && id !== str(task.creator_id),
    );
    if (filtered.length > 0) {
      await this.dataSource.getRepository(TaskActor).delete({
        taskId: dto.taskId,
        userId: In(filtered),
      });
    }

    const taskName = str(task.name);
    await this.createTaskMessages(
      uid,
      dto.projectId,
      dto.taskId,
      taskName,
      filtered,
      `你被移出任务【${taskName}】`,
    );
  }
}

export { Role };

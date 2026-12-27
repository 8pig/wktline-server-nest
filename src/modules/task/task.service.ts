import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Role } from '../../common/auth.types.js';
import { BizException } from '../../common/errors/biz.exception.js';
import { genId } from '../../common/utils/ids.js';
import { assertProjectMember } from '../../common/utils/project-auth.js';
import { formatDateOnly, formatDateTime } from '../../common/utils/serializer.js';
import { Message, Task, TaskActor, TaskOperationLog } from '../../database/entities.js';
import {
  CreateTaskDto,
  DelTaskDto,
  GetChildTaskListQueryDto,
  GetTaskListByIntervalQueryDto,
  GetTaskListDto,
  UpdateTaskDto,
} from './dto/task.dto.js';

const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const positive = (value: number | undefined, fallback: number): number =>
  value && value > 0 ? value : fallback;
const fmtTime = (value: unknown): string =>
  value instanceof Date ? formatDateTime(value) : str(value);
const fmtDate = (value: unknown): string =>
  value === null || value === undefined ? '' : formatDateOnly(value as Date | string);
const has = (value: string | undefined): value is string =>
  value !== undefined && value !== null && value !== '';

const ALLOWED_SORT_KEYS = new Set([
  'id',
  'name',
  'priority',
  'plan_hour',
  'labor_hour',
  'start_time',
  'end_time',
  'finished_time',
  'created_at',
  'updated_at',
]);

const TASK_SELECT = `task.*,
  hu.username AS handlerName, hu.avatar AS handlerAvatar,
  cu.username AS creatorName, cu.avatar AS creatorAvatar,
  tt.name AS typeName, tt.color AS typeColor,
  ts.name AS statusName, ts.color AS statusColor, ts.enum AS statusEnum,
  tg.group_name AS groupName`;
const TASK_FROM = `FROM task
  LEFT JOIN user hu ON hu.id = task.handler_id
  LEFT JOIN task_type tt ON tt.id = task.type_id
  LEFT JOIN task_status ts ON ts.id = task.status_id
  LEFT JOIN task_group tg ON tg.id = task.group_id
  LEFT JOIN user cu ON cu.id = task.creator_id`;

@Injectable()
export class TaskService {
  private readonly logger = new Logger(TaskService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  private mapTaskRow(row: Record<string, unknown>) {
    return {
      id: str(row.id),
      name: str(row.name),
      description: str(row.description),
      projectId: str(row.project_id),
      parentId: str(row.parent_id),
      handlerId: str(row.handler_id),
      statusId: str(row.status_id),
      groupId: str(row.group_id),
      typeId: str(row.type_id),
      priority: str(row.priority),
      creatorId: str(row.creator_id),
      startTime: fmtDate(row.start_time),
      endTime: fmtDate(row.end_time),
      planHour: Math.trunc(Number(row.plan_hour ?? 0)),
      laborHour: Math.trunc(Number(row.labor_hour ?? 0)),
      childrenNum: 0, // Legacy service never populated this column; it is always 0.
      createdAt: fmtTime(row.created_at),
      updatedAt: fmtTime(row.updated_at),
      statusName: str(row.statusName),
      statusEnum: str(row.statusEnum),
      statusColor: str(row.statusColor),
      typeName: str(row.typeName),
      typeColor: str(row.typeColor),
      groupName: str(row.groupName),
      creatorName: str(row.creatorName),
      creatorAvatar: str(row.creatorAvatar),
      handlerName: str(row.handlerName),
      handlerAvatar: str(row.handlerAvatar),
    };
  }

  async getTaskDetailRaw(id: string) {
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT ${TASK_SELECT} ${TASK_FROM} WHERE task.id = ? LIMIT 1`,
      [id],
    );
    return rows.length ? this.mapTaskRow(rows[0]) : null;
  }

  private async getProjectShowType(projectId: string): Promise<string | null> {
    const rows: { show_type: string | null }[] = await this.dataSource.query(
      'SELECT show_type FROM project WHERE id = ? LIMIT 1',
      [projectId],
    );
    return rows.length ? str(rows[0].show_type) : null;
  }

  private async isProjectMember(projectId: string, uid: string): Promise<boolean> {
    const rows: { id: string }[] = await this.dataSource.query(
      'SELECT id FROM project_user WHERE project_id = ? AND user_id = ? LIMIT 1',
      [projectId, uid],
    );
    return rows.length > 0;
  }

  async getTaskDetail(uid: string, userRole: string, id: string) {
    const task = await this.getTaskDetailRaw(id);
    if (!task) throw new BizException(50, '任务不存在');
    const showType = await this.getProjectShowType(task.projectId);
    if (showType === null) throw new BizException(50, '项目不存在');
    if (showType === 'PRIVATE') {
      let member = false;
      try {
        member = await this.isProjectMember(task.projectId, uid);
      } catch {
        throw new BizException(50, '查询用户归属项目失败');
      }
      if (!member) throw new BizException(50, '私有项目中非本项目成员无权查看');
    }
    return task;
  }

  async getTaskList(uid: string, userRole: string, dto: GetTaskListDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);

    if (dto.projectId) {
      const showType = await this.getProjectShowType(dto.projectId);
      if (showType === null) throw new BizException(50, '项目不存在');
      if (showType === 'PRIVATE') {
        let member = false;
        try {
          member = await this.isProjectMember(dto.projectId, uid);
        } catch {
          throw new BizException(50, '查询用户归属项目失败');
        }
        if (!member) throw new BizException(50, '私有项目中非本项目成员无权获取任务列表');
      }
    }

    const where: string[] = ['1 = 1'];
    const params: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      where.push(sql);
      params.push(value);
    };
    if (dto.keywords) push('task.name LIKE ?', `%${dto.keywords}%`);
    if (dto.projectId) push('task.project_id = ?', dto.projectId);
    if (dto.parentId) push('task.parent_id = ?', dto.parentId);
    if (dto.handlerId) push('task.handler_id = ?', dto.handlerId);
    if (dto.statusId) push('task.status_id = ?', dto.statusId);
    if (dto.groupId) push('task.group_id = ?', dto.groupId);
    if (dto.typeId) push('task.type_id = ?', dto.typeId);
    if (dto.priority) push('task.priority = ?', dto.priority);
    // BUGFIX: legacy controller dropped creatorId/actorId before calling the service.
    if (dto.creatorId) push('task.creator_id = ?', dto.creatorId);
    if (dto.actorId) {
      where.push('task.id IN (SELECT task_id FROM task_actor WHERE user_id = ?)');
      params.push(dto.actorId);
    }

    let orderBy = 'task.id DESC';
    if (dto.sortMode) {
      const sortKey = dto.sortMode.sortKey || 'updated_at';
      // BUGFIX: legacy concatenated the raw sortKey into SQL (injection risk); whitelist columns.
      if (!ALLOWED_SORT_KEYS.has(sortKey)) throw new BizException(51, 'sortKey不合法');
      const dir = dto.sortMode.mode === 'Desc' ? 'DESC' : 'ASC';
      orderBy = `task.${sortKey} ${dir}, task.id DESC`;
    }

    const whereSql = where.join(' AND ');
    const countRows: { n: number | string }[] = await this.dataSource.query(
      `SELECT COUNT(*) AS n FROM task WHERE ${whereSql}`,
      params,
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT ${TASK_SELECT} ${TASK_FROM} WHERE ${whereSql}
       ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      [...params, pageSize, (pageNo - 1) * pageSize],
    );

    return {
      list: rows.map((row) => this.mapTaskRow(row)),
      total: Number(countRows[0]?.n ?? 0),
      pageNo,
      pageSize,
    };
  }

  async getChildTaskList(uid: string, userRole: string, dto: GetChildTaskListQueryDto) {
    await this.getTaskDetail(uid, userRole, dto.parentId);
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);

    const countRows: { n: number | string }[] = await this.dataSource.query(
      'SELECT COUNT(*) AS n FROM task WHERE parent_id = ?',
      [dto.parentId],
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT ${TASK_SELECT} ${TASK_FROM} WHERE task.parent_id = ?
       ORDER BY task.id DESC LIMIT ? OFFSET ?`,
      [dto.parentId, pageSize, (pageNo - 1) * pageSize],
    );
    return {
      list: rows.map((row) => this.mapTaskRow(row)),
      total: Number(countRows[0]?.n ?? 0),
      pageNo,
      pageSize,
    };
  }

  async getTaskListByInterval(uid: string, dto: GetTaskListByIntervalQueryDto) {
    const start = Date.parse(dto.startTime.replace(' ', 'T'));
    const end = Date.parse(dto.endTime.replace(' ', 'T'));
    if (!Number.isNaN(start) && !Number.isNaN(end) && end < start) {
      throw new BizException(51, '结束时间必须大于等于开始时间');
    }
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT t.id, t.name, t.project_id, t.start_time, t.end_time,
              ts.name AS statusName, ts.enum AS statusEnum, ts.color AS statusColor
       FROM task t LEFT JOIN task_status ts ON ts.id = t.status_id
       WHERE t.handler_id = ?
         AND ((t.start_time BETWEEN ? AND ?) OR (t.end_time BETWEEN ? AND ?))
       ORDER BY t.id ASC`,
      [uid, dto.startTime, dto.endTime, dto.startTime, dto.endTime],
    );
    return rows.map((row) => ({
      id: str(row.id),
      name: str(row.name),
      projectId: str(row.project_id),
      statusName: str(row.statusName),
      statusEnum: str(row.statusEnum),
      statusColor: str(row.statusColor),
      startTime: fmtDate(row.start_time),
      endTime: fmtDate(row.end_time),
    }));
  }

  async createTask(uid: string, userRole: string, dto: CreateTaskDto) {
    if (userRole === Role.USER) {
      let member = false;
      try {
        member = await this.isProjectMember(dto.projectId, uid);
      } catch {
        member = false;
      }
      if (!member) throw new BizException(50, '非本项目成员无权新建任务');
    }
    if (dto.startTime && dto.endTime && dto.endTime < dto.startTime) {
      throw new BizException(51, '结束时间格式不对');
    }

    const id = genId();
    const now = new Date();
    await this.dataSource.transaction(async (manager) => {
      await manager.insert(Task, {
        id,
        name: dto.name,
        // BUGFIX: legacy struct mapping silently dropped `priorityId` (no such column, the
        // column is `priority`), so new tasks always defaulted to P3.
        description: dto.description ?? null,
        projectId: dto.projectId,
        handlerId: dto.handlerId || null,
        groupId: dto.groupId || null,
        statusId: dto.statusId,
        creatorId: uid,
        parentId: dto.parentId || null,
        typeId: dto.typeId,
        priority: dto.priorityId || 'P3',
        progress: 0,
        planHour: dto.planHour ?? 0,
        laborHour: dto.laborHour ?? 0,
        startTime: dto.startTime || null,
        endTime: dto.endTime || null,
        finishedTime: null,
        createdAt: now,
        updatedAt: now,
      });
      await manager.insert(TaskOperationLog, {
        id: genId(),
        taskId: id,
        userId: uid,
        type: 'DYNAMIC_TASK_CREATE',
        name: '创建了任务',
        content: dto.name,
        desc: '',
        createdAt: now,
        updatedAt: now,
      });
      await manager.insert(TaskActor, {
        id: genId(),
        taskId: id,
        userId: uid,
        operatorId: uid,
        createdAt: now,
        updatedAt: now,
      });
    });
    return { id };
  }

  async updateTask(uid: string, userRole: string, dto: UpdateTaskDto): Promise<void> {
    await assertProjectMember(this.dataSource, { uid, username: '', avatar: '', role: userRole }, dto.projectId);
    const oldTask = await this.getTaskDetailRaw(dto.id);
    let taskStatus: { name: string; enumValue: string } | null = null;
    if (dto.statusId) {
      const rows: { name: string; enumValue: string }[] = await this.dataSource.query(
        'SELECT name, `enum` AS enumValue FROM task_status WHERE id = ? LIMIT 1',
        [dto.statusId],
      );
      taskStatus = rows[0] ?? null;
    }

    const changes: Partial<Task> = {};
    const setIfNonEmpty = <K extends keyof Task>(key: K, value: Task[K] | undefined | 0 | '') => {
      if (value !== undefined && value !== null && value !== '' && value !== 0) {
        changes[key] = value as Task[K];
      }
    };
    if (dto.projectId) changes.projectId = dto.projectId;
    setIfNonEmpty('name', dto.name);
    setIfNonEmpty('description', dto.description);
    setIfNonEmpty('parentId', dto.parentId);
    setIfNonEmpty('handlerId', dto.handlerId);
    setIfNonEmpty('statusId', dto.statusId);
    setIfNonEmpty('groupId', dto.groupId);
    setIfNonEmpty('typeId', dto.typeId);
    setIfNonEmpty('priority', dto.priority);
    setIfNonEmpty('startTime', dto.startTime);
    setIfNonEmpty('endTime', dto.endTime);
    setIfNonEmpty('planHour', dto.planHour);
    setIfNonEmpty('laborHour', dto.laborHour);
    if (taskStatus && taskStatus.enumValue === 'DONE') {
      changes.finishedTime = formatDateOnly(new Date());
    }
    changes.updatedAt = new Date();

    await this.dataSource.transaction(async (manager) => {
      await manager.update(Task, { id: dto.id }, changes);
      if (dto.handlerId) {
        const existing: { id: string }[] = await manager.query(
          'SELECT id FROM task_actor WHERE task_id = ? AND user_id = ? LIMIT 1',
          [dto.id, dto.handlerId],
        );
        if (existing.length === 0) {
          const now = new Date();
          await manager.insert(TaskActor, {
            id: genId(),
            taskId: dto.id,
            userId: dto.handlerId,
            operatorId: uid,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    });

    if (oldTask) {
      try {
        await this.generateTaskUpdateLog(uid, dto, oldTask);
      } catch (error) {
        // Legacy ran this in a goroutine and only logged failures.
        this.logger.warn(`task update log generation failed: ${String(error)}`);
      }
    }
  }

  private async firstValue(sql: string, params: unknown[], key: string): Promise<string> {
    const rows: Record<string, unknown>[] = await this.dataSource.query(sql, params);
    return rows.length ? str(rows[0][key]) : '';
  }

  private async createTaskMessage(
    senderId: string,
    taskId: string,
    projectId: string,
    title: string,
    content: string,
  ): Promise<void> {
    const actorRows: { user_id: string }[] = await this.dataSource.query(
      'SELECT user_id FROM task_actor WHERE task_id = ?',
      [taskId],
    );
    if (actorRows.length === 0) return;
    const now = new Date();
    const messages = actorRows.map((row) => ({
      id: genId(),
      title,
      content,
      contentType: 'text',
      status: 0,
      msgType: 'TASK',
      projectId,
      taskId,
      receiverId: row.user_id,
      senderId,
      createdAt: now,
      updatedAt: now,
    }));
    await this.dataSource.getRepository(Message).insert(messages);
  }

  private static formatChange(title: string, preText: string, lastText: string): string {
    if (!preText) return `${title}变更为 <span class='last-text'>${lastText}</span>`;
    return `${title}由 [<span class='pre-text'>${preText}</span>] 变更为 <span class='last-text'>${lastText}</span>`;
  }

  private async generateTaskUpdateLog(
    uid: string,
    dto: UpdateTaskDto,
    old: Awaited<ReturnType<TaskService['getTaskDetailRaw']>> & object,
  ): Promise<void> {
    const logs = this.dataSource.getRepository(TaskOperationLog);
    const emit = async (
      type: string,
      logName: string,
      msgTitle: string,
      content: string,
    ): Promise<void> => {
      const now = new Date();
      await logs.insert({
        id: genId(),
        taskId: dto.id,
        userId: uid,
        type,
        name: logName,
        content,
        desc: '',
        createdAt: now,
        updatedAt: now,
      });
      await this.createTaskMessage(uid, dto.id, dto.projectId, msgTitle, content);
    };

    if (has(dto.name)) {
      const content = TaskService.formatChange('任务标题', old.name, dto.name);
      await emit('DYNAMIC_TASK_NAME', '更新任务标题', '任务标题变更通知', content);
    }
    if (has(dto.handlerId)) {
      const username = await this.firstValue(
        'SELECT username FROM user WHERE id = ? LIMIT 1',
        [dto.handlerId],
        'username',
      );
      const pre = old.handlerId ? old.handlerName : '';
      const content = TaskService.formatChange('任务负责人', pre, username);
      await emit('DYNAMIC_TASK_HANDLER', '更新任务负责人', '任务负责人变更通知', content);
    }
    if (has(dto.statusId)) {
      const statusName = await this.firstValue(
        'SELECT name FROM task_status WHERE id = ? LIMIT 1',
        [dto.statusId],
        'name',
      );
      const pre = old.statusId ? old.statusName : '';
      const content = TaskService.formatChange('任务状态', pre, statusName);
      await emit('DYNAMIC_TASK_STATUS', '更新任务状态', '任务状态变更通知', content);
    }
    if (has(dto.priority)) {
      const content = TaskService.formatChange('任务优先级', old.priority, dto.priority);
      await emit('DYNAMIC_TASK_PRIORITY', '更新任务优先级', '任务优先级变更通知', content);
    }
    if (has(dto.typeId)) {
      const typeName = await this.firstValue(
        'SELECT name FROM task_type WHERE id = ? LIMIT 1',
        [dto.typeId],
        'name',
      );
      const pre = old.typeId ? old.typeName : '';
      const content = TaskService.formatChange('任务类型', pre, typeName);
      await emit('DYNAMIC_TASK_TYPE', '更新任务类型', '任务类型变更通知', content);
    }
    if (has(dto.startTime)) {
      const content = TaskService.formatChange('任务开始时间', old.startTime, dto.startTime);
      await emit('DYNAMIC_TASK_TIME', '更新任务开始时间', '任务开始时间变更通知', content);
    }
    if (has(dto.endTime)) {
      const content = TaskService.formatChange('任务结束时间', old.endTime, dto.endTime);
      await emit('DYNAMIC_TASK_TIME', '更新任务结束时间', '任务结束时间变更通知', content);
    }
    if (has(dto.description)) {
      const content = TaskService.formatChange('任务内容', old.description, dto.description);
      // Legacy quirk kept: description notifications used the "任务结束时间变更通知" title.
      await emit('DYNAMIC_TASK_DESCRIPTION', '更新任务内容', '任务结束时间变更通知', content);
    }
    if (has(dto.groupId)) {
      const groupName = await this.firstValue(
        'SELECT group_name AS groupName FROM task_group WHERE id = ? LIMIT 1',
        [dto.groupId],
        'groupName',
      );
      const pre = old.groupId ? old.groupName : '';
      const content = TaskService.formatChange('任务分组', pre, groupName);
      await emit('DYNAMIC_TASK_GROUP', '更新了任务分组', '任务分组变更通知', content);
    }
  }

  async delTask(uid: string, userRole: string, dto: DelTaskDto): Promise<void> {
    const task = await this.getTaskDetailRaw(dto.id);
    if (!task) throw new BizException(50, '任务不存在');

    if (userRole === Role.USER) {
      let memberRows: { role: string }[];
      try {
        memberRows = await this.dataSource.query(
          'SELECT role FROM project_user WHERE project_id = ? AND user_id = ? LIMIT 1',
          [dto.projectId, uid],
        );
      } catch {
        throw new BizException(50, '查询用户归属项目失败');
      }
      if (memberRows.length === 0) throw new BizException(50, '非本项目成员无权操作');
      if (memberRows[0].role === Role.USER) {
        let canDel = task.creatorId === uid;
        if (task.handlerId && !canDel) canDel = task.handlerId === uid;
        if (!canDel) throw new BizException(50, '非执行人和非创建人无权操作');
      }
    }

    await this.dataSource.getRepository(Task).delete({ id: dto.id });
  }
}

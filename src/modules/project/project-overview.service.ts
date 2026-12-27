import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { formatDateOnly } from '../../common/utils/serializer.js';
import { OverviewQueryDto } from './dto/project.dto.js';

const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

@Injectable()
export class ProjectOverviewService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  private async q(sql: string, params: unknown[] = []): Promise<Record<string, unknown>[]> {
    return this.dataSource.query(sql, params) as Promise<Record<string, unknown>[]>;
  }

  /**
   * Legacy parity: the task-based counters ignore `groupId`/`startTime`/`endTime` (the Go
   * queries never bound them), `groupCount` is forced to 1 when a group filter is given, and
   * the two overtime counters ignore the date range.
   * BUGFIX: SUM(decimal) is no longer truncated through int conversion.
   */
  async getStatistics(dto: OverviewQueryDto) {
    const taskWhere = ['project_id = ?'];
    const taskParams: unknown[] = [dto.projectId];
    if (dto.groupId) {
      taskWhere.push('group_id = ?');
      taskParams.push(dto.groupId);
    }
    if (dto.startTime) {
      taskWhere.push('created_at >= ?');
      taskParams.push(dto.startTime);
    }
    if (dto.endTime) {
      taskWhere.push('created_at <= ?');
      taskParams.push(dto.endTime);
    }

    const stats = await this.q(
      `SELECT COUNT(1) AS taskCount, COALESCE(SUM(labor_hour), 0) AS laborHour,
              COALESCE(SUM(plan_hour), 0) AS planHour
       FROM task WHERE ${taskWhere.join(' AND ')}`,
      taskParams,
    );
    const userRows = await this.q(
      'SELECT COUNT(*) AS n FROM project_user WHERE project_id = ?',
      [dto.projectId],
    );
    let groupCount: number;
    if (dto.groupId) {
      groupCount = 1;
    } else {
      const groupRows = await this.q(
        'SELECT COUNT(*) AS n FROM task_group WHERE project_id = ?',
        [dto.projectId],
      );
      groupCount = Number(groupRows[0]?.n ?? 0);
    }

    const doneRows = await this.q(
      `SELECT COUNT(*) AS n FROM task t
       LEFT JOIN task_status ts ON ts.id = t.status_id
       WHERE ts.enum = 'DONE' AND t.finished_time IS NOT NULL
         AND t.project_id = ? AND t.finished_time > t.end_time`,
      [dto.projectId],
    );
    const overdueRows = await this.q(
      `SELECT COUNT(*) AS n FROM task t
       LEFT JOIN task_status ts ON ts.id = t.status_id
       WHERE ts.enum <> 'DONE' AND t.project_id = ? AND t.end_time < ?`,
      [dto.projectId, formatDateOnly(new Date())],
    );

    return {
      taskCount: Number(stats[0]?.taskCount ?? 0),
      userCount: Number(userRows[0]?.n ?? 0),
      groupCount,
      overTimeDoneCount: Number(doneRows[0]?.n ?? 0),
      overTimeNoDoneCount: Number(overdueRows[0]?.n ?? 0),
      laborHour: Number(stats[0]?.laborHour ?? 0),
      planHour: Number(stats[0]?.planHour ?? 0),
    };
  }

  async getUserTaskStatusStat(dto: OverviewQueryDto) {
    const where = ['pu.project_id = ?', 't.project_id = ?'];
    const params: unknown[] = [dto.projectId, dto.projectId];
    if (dto.groupId) {
      where.push('t.group_id = ?');
      params.push(dto.groupId);
    }
    if (dto.startTime) {
      where.push('t.created_at >= ?');
      params.push(dto.startTime);
    }
    if (dto.endTime) {
      where.push('t.created_at <= ?');
      params.push(dto.endTime);
    }
    // BUGFIX: legacy selected nonexistent column `u.userName`; the column is `username`.
    const rows = await this.q(
      `SELECT u.id AS userId, u.username AS userName, u.avatar AS userAvatar,
              ts.id AS statusId, ts.name AS statusName, COUNT(t.id) AS taskCount
       FROM project_user pu
       INNER JOIN task t ON pu.user_id = t.handler_id
       LEFT JOIN task_status ts ON t.status_id = ts.id
       LEFT JOIN user u ON u.id = pu.user_id
       WHERE ${where.join(' AND ')}
       GROUP BY pu.user_id, ts.id, u.id, u.username, u.avatar, ts.name
       ORDER BY pu.user_id, ts.id`,
      params,
    );
    return rows.map((row) => ({
      userId: str(row.userId),
      userName: str(row.userName),
      userAvatar: str(row.userAvatar),
      statusId: str(row.statusId),
      statusName: str(row.statusName),
      taskCount: Number(row.taskCount ?? 0),
    }));
  }

  async getUserTaskTypeStat(dto: OverviewQueryDto) {
    const where = ['pu.project_id = ?'];
    const params: unknown[] = [dto.projectId];
    if (dto.groupId) {
      where.push('t.group_id = ?');
      params.push(dto.groupId);
    }
    if (dto.startTime) {
      where.push('t.created_at >= ?');
      params.push(dto.startTime);
    }
    if (dto.endTime) {
      where.push('t.created_at <= ?');
      params.push(dto.endTime);
    }
    const rows = await this.q(
      `SELECT u.id AS userId, u.username AS userName, u.avatar AS userAvatar,
              tt.id AS typeId, tt.name AS typeName, COUNT(t.id) AS taskCount
       FROM project_user pu
       INNER JOIN task t ON pu.user_id = t.handler_id AND pu.project_id = t.project_id
       LEFT JOIN task_type tt ON t.type_id = tt.id
       LEFT JOIN user u ON u.id = pu.user_id
       WHERE ${where.join(' AND ')}
       GROUP BY pu.user_id, tt.id, u.id, u.username, u.avatar, tt.name
       ORDER BY pu.user_id, tt.id`,
      params,
    );
    return rows.map((row) => ({
      userId: str(row.userId),
      userName: str(row.userName),
      userAvatar: str(row.userAvatar),
      typeId: str(row.typeId),
      typeName: str(row.typeName),
      taskCount: Number(row.taskCount ?? 0),
    }));
  }

  async getTaskTypeStat(dto: OverviewQueryDto) {
    const where = ['tt.project_id = ?'];
    const params: unknown[] = [dto.projectId];
    if (dto.groupId) {
      where.push('t.group_id = ?');
      params.push(dto.groupId);
    }
    if (dto.startTime) {
      where.push('t.created_at >= ?');
      params.push(dto.startTime);
    }
    if (dto.endTime) {
      where.push('t.created_at <= ?');
      params.push(dto.endTime);
    }
    const rows = await this.q(
      `SELECT tt.id AS typeId, tt.name AS typeName, COUNT(t.id) AS taskCount
       FROM task_type tt LEFT JOIN task t ON t.type_id = tt.id
       WHERE ${where.join(' AND ')}
       GROUP BY tt.id, tt.name
       ORDER BY tt.id`,
      params,
    );
    return rows.map((row) => ({
      typeId: str(row.typeId),
      typeName: str(row.typeName),
      taskCount: Number(row.taskCount ?? 0),
    }));
  }

  async getTaskStatusStat(dto: OverviewQueryDto) {
    const where = ['ts.project_id = ?'];
    const params: unknown[] = [dto.projectId];
    if (dto.groupId) {
      where.push('t.group_id = ?');
      params.push(dto.groupId);
    }
    if (dto.startTime) {
      where.push('t.created_at >= ?');
      params.push(dto.startTime);
    }
    if (dto.endTime) {
      where.push('t.created_at <= ?');
      params.push(dto.endTime);
    }
    const rows = await this.q(
      `SELECT ts.id AS statusId, ts.name AS statusName, COUNT(t.id) AS taskCount
       FROM task_status ts LEFT JOIN task t ON t.status_id = ts.id
       WHERE ${where.join(' AND ')}
       GROUP BY ts.id, ts.name
       ORDER BY ts.id`,
      params,
    );
    return rows.map((row) => ({
      statusId: str(row.statusId),
      statusName: str(row.statusName),
      taskCount: Number(row.taskCount ?? 0),
    }));
  }

  /** Frontend consumes the Chinese keys `工时` / `任务数` — kept exactly as the legacy DTOs. */
  async getUserLaborHourStat(dto: OverviewQueryDto) {
    const where = ['tlh.project_id = ?'];
    const params: unknown[] = [dto.projectId];
    if (dto.groupId) {
      where.push('tlh.task_id IN (SELECT id FROM task WHERE group_id = ?)');
      params.push(dto.groupId);
    }
    if (dto.startTime) {
      where.push('tlh.date >= ?');
      params.push(dto.startTime);
    }
    if (dto.endTime) {
      where.push('tlh.date <= ?');
      params.push(dto.endTime);
    }
    const rows = await this.q(
      `SELECT u.id AS userId, u.username, u.avatar AS userAvatar, SUM(tlh.hour) AS laborHour
       FROM project_user pu
       LEFT JOIN task_labor_hour tlh ON tlh.project_id = pu.project_id AND pu.user_id = tlh.user_id
       LEFT JOIN user u ON u.id = pu.user_id
       WHERE ${where.join(' AND ')}
       GROUP BY tlh.user_id, u.id, u.username, u.avatar
       ORDER BY tlh.user_id`,
      params,
    );
    return rows.map((row) => ({
      userId: str(row.userId),
      userName: str(row.username),
      userAvatar: str(row.userAvatar),
      工时: Number(row.laborHour ?? 0),
    }));
  }

  async getUserTaskCountStat(dto: OverviewQueryDto) {
    const where = ['pu.project_id = ?'];
    const params: unknown[] = [dto.projectId];
    if (dto.groupId) {
      where.push('t.group_id = ?');
      params.push(dto.groupId);
    }
    if (dto.startTime) {
      where.push('t.created_at >= ?');
      params.push(dto.startTime);
    }
    if (dto.endTime) {
      where.push('t.created_at <= ?');
      params.push(dto.endTime);
    }
    const rows = await this.q(
      `SELECT u.id AS userId, u.username, u.avatar AS userAvatar, COUNT(t.id) AS taskCount
       FROM project_user pu
       LEFT JOIN user u ON u.id = pu.user_id
       LEFT JOIN task t ON t.project_id = pu.project_id AND t.handler_id = pu.user_id
       WHERE ${where.join(' AND ')}
       GROUP BY pu.user_id, u.id, u.username, u.avatar
       ORDER BY pu.user_id`,
      params,
    );
    return rows.map((row) => ({
      userId: str(row.userId),
      userName: str(row.username),
      userAvatar: str(row.userAvatar),
      任务数: Number(row.taskCount ?? 0),
    }));
  }
}

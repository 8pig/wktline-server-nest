import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { In, Repository } from 'typeorm';
import { BizException } from '../../common/errors/biz.exception.js';
import { formatDateOnly } from '../../common/utils/serializer.js';
import { Task, TaskLaborHour, User, UserWorkPanel } from '../../database/entities.js';
import {
  GetLaborHourByUserIdDto,
  GetWorkLaborHourLogsDto,
  GetWorkPanelUserListDto,
} from './dto/work-panel.dto.js';

const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

function assertTimeRange(startTime?: string, endTime?: string): void {
  if (!startTime || !endTime) return;
  const start = Date.parse(startTime.replace(' ', 'T'));
  const end = Date.parse(endTime.replace(' ', 'T'));
  if (!Number.isNaN(start) && !Number.isNaN(end) && end <= start) {
    throw new BizException(51, '开始时间必须小于结束时间');
  }
}

@Injectable()
export class WorkPanelService {
  constructor(
    @InjectRepository(UserWorkPanel) private readonly panel: Repository<UserWorkPanel>,
    @InjectRepository(TaskLaborHour) private readonly laborHours: Repository<TaskLaborHour>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  private async ensureSelf(uid: string): Promise<void> {
    const count = await this.panel.count({ where: { userId: uid, workmateId: uid } });
    if (count === 0) await this.addUsers(uid, [uid]);
  }

  async addUsers(uid: string, userIds: string[]): Promise<void> {
    const now = new Date();
    const rows = userIds.map((workmateId) => ({
      id: randomBytes(16).toString('hex'),
      workmateId,
      userId: uid,
      createdAt: now,
      updatedAt: now,
    }));
    await this.panel.insert(rows);
  }

  async delUsers(uid: string, userIds: string[]): Promise<void> {
    await this.panel.delete({ userId: uid, workmateId: In(userIds) });
  }

  /**
   * Legacy quirk kept: `startTime`/`endTime` are validated but do NOT filter the labor-hour
   * records (the Go implementation never passed them into GetUsersWorkPanelList's query).
   */
  async getLogs(uid: string, dto: GetWorkLaborHourLogsDto) {
    assertTimeRange(dto.startTime, dto.endTime);
    const pageNo = dto.pageNo && dto.pageNo > 0 ? dto.pageNo : 1;
    const pageSize = dto.pageSize && dto.pageSize > 0 ? dto.pageSize : 20;

    await this.ensureSelf(uid);

    const total = await this.panel.count({ where: { userId: uid } });
    const rows = await this.panel.find({
      where: { userId: uid },
      order: { id: 'ASC' },
      skip: (pageNo - 1) * pageSize,
      take: pageSize,
    });
    if (rows.length === 0) return { list: [], total, pageNo, pageSize };

    const ids = [...new Set(rows.map((row) => row.workmateId))];
    const users = await this.users.find({ where: { id: In(ids) } });
    const userMap = new Map(users.map((user) => [user.id, user]));

    const laborRows = await this.laborHours
      .createQueryBuilder('h')
      .select('h.hour', 'hour')
      .addSelect('h.date', 'date')
      .addSelect('h.user_id', 'userId')
      .where('h.user_id IN (:...ids)', { ids })
      .getRawMany<Record<string, unknown>>();

    const recordsMap = new Map<string, { hour: number; date: string }[]>();
    for (const row of laborRows) {
      const key = str(row.userId);
      const list = recordsMap.get(key) ?? [];
      list.push({ hour: Number(row.hour ?? 0), date: formatDateOnly(row.date as Date | string) });
      recordsMap.set(key, list);
    }

    const list = ids
      .filter((id) => userMap.has(id))
      .map((id) => {
        const user = userMap.get(id)!;
        return {
          user: { id: user.id, avatar: user.avatar ?? '', username: user.username ?? '' },
          records: recordsMap.get(id) ?? [],
        };
      });

    return { list, total, pageNo, pageSize };
  }

  async getUserList(uid: string, dto: GetWorkPanelUserListDto) {
    const pageNo = dto.pageNo && dto.pageNo > 0 ? dto.pageNo : 1;
    const pageSize = dto.pageSize && dto.pageSize > 0 ? dto.pageSize : 20;

    const panelRows = await this.panel.find({
      where: { userId: uid },
      select: { workmateId: true },
    });
    const workmateIds = [...new Set(panelRows.map((row) => row.workmateId))];

    const qb = this.users.createQueryBuilder('u');
    if (dto.keywords) {
      qb.andWhere('(u.username LIKE :kw OR u.nickname LIKE :kw)', { kw: `%${dto.keywords}%` });
    }
    if (workmateIds.length) {
      qb.andWhere('u.id NOT IN (:...ids)', { ids: workmateIds });
    }

    const total = await qb.getCount();
    const rows = await qb
      .orderBy('u.id', 'ASC')
      .skip((pageNo - 1) * pageSize)
      .take(pageSize)
      .getMany();

    return {
      list: rows.map((user) => ({
        id: user.id,
        username: user.username ?? '',
        nickname: user.nickname ?? '',
        avatar: user.avatar ?? '',
      })),
      pageNo,
      pageSize,
      total,
    };
  }

  async getByUserId(dto: GetLaborHourByUserIdDto) {
    assertTimeRange(dto.startTime, dto.endTime);
    const rows = await this.laborHours
      .createQueryBuilder('th')
      .innerJoin(Task, 't', 't.id = th.task_id')
      .select('th.id', 'id')
      .addSelect('th.hour', 'hour')
      .addSelect('th.description', 'description')
      .addSelect('th.date', 'date')
      .addSelect('th.task_id', 'taskId')
      .addSelect('t.name', 'taskName')
      .where('th.user_id = :userId', { userId: dto.userId })
      .andWhere('th.date >= :start', { start: dto.startTime ?? '' })
      .andWhere('th.date <= :end', { end: dto.endTime ?? '' })
      .getRawMany<Record<string, unknown>>();

    return rows.map((row) => ({
      id: str(row.id),
      taskId: str(row.taskId),
      taskName: str(row.taskName),
      hour: Number(row.hour ?? 0),
      date: formatDateOnly(row.date as Date | string),
      description: str(row.description),
    }));
  }
}

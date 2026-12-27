import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { Role } from '../../common/auth.types.js';
import { BizException } from '../../common/errors/biz.exception.js';
import { formatDateTime } from '../../common/utils/serializer.js';
import { ProjectInvite, ProjectUser } from '../../database/entities.js';
import { GenProjectInviteCodeDto } from './dto/project.dto.js';

const genId = () => randomBytes(16).toString('hex');
const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

/** "YYYY-MM-DD HH:mm:ss" in server local time. */
function parseLocalDateTime(value: string): Date {
  const [datePart, timePart = '00:00:00'] = value.replace('T', ' ').split(' ');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh = 0, mm = 0, ss = 0] = timePart.split(':').map((x) => Number.parseInt(x, 10));
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, ss || 0);
}

@Injectable()
export class ProjectInviteService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(ProjectInvite) private readonly invites: Repository<ProjectInvite>,
    @InjectRepository(ProjectUser) private readonly projectUsers: Repository<ProjectUser>,
  ) {}

  async genInviteCode(uid: string, dto: GenProjectInviteCodeDto) {
    const id = genId();
    const now = new Date();
    await this.invites.insert({
      id,
      projectId: dto.projectId,
      inviterId: uid,
      deadline: parseLocalDateTime(dto.deadline),
      // Legacy OmitEmptyData skipped zero values, so 0 ended up as SQL NULL.
      maxInviteCount: dto.maxInviteCount ? dto.maxInviteCount : null,
      joinedCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    return { code: id };
  }

  async getInviteInfo(uid: string, code: string) {
    const exists = await this.invites.findOne({ where: { id: code } });
    if (!exists) throw new BizException(5001, '不合法的邀请码');

    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT pi.id, pi.project_id AS projectId, pi.inviter_id AS inviterId,
              pi.max_invite_count AS maxInviteCount, pi.joined_count AS joinedCount,
              pi.deadline, u.username AS inviterName, u.avatar AS inviterAvatar,
              p.name AS projectName
       FROM project_invite pi
       LEFT JOIN project p ON p.id = pi.project_id
       LEFT JOIN user u ON u.id = pi.inviter_id
       WHERE pi.id = ? LIMIT 1`,
      [code],
    );
    if (rows.length === 0) throw new BizException(5001, '不合法的邀请码');
    const row = rows[0];

    const joinedRows: { id: string }[] = await this.dataSource.query(
      'SELECT id FROM project_user WHERE project_id = ? AND user_id = ? LIMIT 1',
      [exists.projectId, uid],
    );

    return {
      code: str(row.id),
      projectId: str(row.projectId),
      projectName: str(row.projectName),
      inviterId: str(row.inviterId),
      inviterName: str(row.inviterName),
      inviterAvatar: str(row.inviterAvatar),
      joinedCount: Number(row.joinedCount ?? 0),
      deadline: row.deadline instanceof Date ? formatDateTime(row.deadline) : str(row.deadline),
      maxInviteCount: Number(row.maxInviteCount ?? 0),
      joined: joinedRows.length > 0,
    };
  }

  /**
   * Legacy quirk kept: `max_invite_count` NULL scans as 0, so `joinedCount >= maxInviteCount`
   * blocks joining when no limit was set at all.
   */
  async inJoinInvite(uid: string, code: string): Promise<void> {
    const invite = await this.invites.findOne({ where: { id: code } });
    if (!invite) throw new BizException(50, '不合法的邀请码');

    const joinedCount = invite.joinedCount ?? 0;
    const maxInviteCount = invite.maxInviteCount ?? 0;
    if (joinedCount >= maxInviteCount) {
      throw new BizException(5001, `该邀请链接已达到加入人数上限 ${maxInviteCount} 人`);
    }

    const existing = await this.projectUsers.count({
      where: { projectId: invite.projectId, userId: uid },
    });
    if (existing > 0) throw new BizException(2001, '已加入该项目');

    const now = new Date();
    await this.dataSource.transaction(async (manager) => {
      await manager.insert(ProjectUser, {
        id: genId(),
        projectId: invite.projectId,
        userId: uid,
        role: Role.USER,
        createdAt: now,
        updatedAt: now,
      });
      await manager.increment(ProjectInvite, { id: code }, 'joinedCount', 1);
    });
  }

  async getMyInviteList(uid: string, projectId: string) {
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT id, joined_count AS joinedCount, deadline, max_invite_count AS maxInviteCount
       FROM project_invite WHERE project_id = ? AND inviter_id = ? ORDER BY id ASC`,
      [projectId, uid],
    );
    return rows.map((row) => ({
      code: str(row.id),
      joinedCount: Number(row.joinedCount ?? 0),
      deadline: row.deadline instanceof Date ? formatDateTime(row.deadline) : str(row.deadline),
      maxInviteCount: Number(row.maxInviteCount ?? 0),
    }));
  }

  async delInviteCode(uid: string, code: string): Promise<void> {
    const count = await this.invites.count({ where: { id: code, inviterId: uid } });
    if (count === 0) throw new BizException(50, '未找到该邀请码');
    await this.invites.delete({ id: code });
  }
}

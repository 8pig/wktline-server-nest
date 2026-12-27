import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, In, Repository } from 'typeorm';
import { Role } from '../../common/auth.types.js';
import { BizException } from '../../common/errors/biz.exception.js';
import { Message, ProjectUser } from '../../database/entities.js';
import {
  AddProjectUserByIdsDto,
  DelProjectUserByIdsDto,
  GetProjectUserDto,
  UpdateProjectUserRoleDto,
} from './dto/project.dto.js';

const genId = () => randomBytes(16).toString('hex');
const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const positive = (value: number | undefined, fallback: number): number =>
  value && value > 0 ? value : fallback;

@Injectable()
export class ProjectUserService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(ProjectUser) private readonly projectUsers: Repository<ProjectUser>,
    @InjectRepository(Message) private readonly messages: Repository<Message>,
  ) {}

  async getProjectUserList(dto: GetProjectUserDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const params: unknown[] = [dto.projectId];
    const conditions: string[] = ['pu.project_id = ?'];

    if (dto.keywords) {
      conditions.push('(u.username LIKE ? OR u.nickname LIKE ?)');
      params.push(`%${dto.keywords}%`, `%${dto.keywords}%`);
    }
    if (dto.role) {
      conditions.push('pu.role = ?');
      params.push(dto.role);
    }

    const where = conditions.join(' AND ');
    const from = `FROM project_user pu INNER JOIN user u ON u.id = pu.user_id WHERE ${where}`;
    const countRows: { n: number | string }[] = await this.dataSource.query(
      `SELECT COUNT(*) AS n ${from}`,
      params,
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT pu.id AS id, u.id AS userId, u.username, u.nickname, u.email, u.avatar, pu.role
       ${from} ORDER BY pu.id ASC LIMIT ? OFFSET ?`,
      [...params, pageSize, (pageNo - 1) * pageSize],
    );

    return {
      list: rows.map((row) => ({
        id: str(row.id),
        userId: str(row.userId),
        username: str(row.username),
        nickname: str(row.nickname),
        email: str(row.email),
        avatar: str(row.avatar),
        role: str(row.role),
      })),
      pageNo,
      pageSize,
      total: Number(countRows[0]?.n ?? 0),
    };
  }

  private async getProjectName(projectId: string): Promise<string | null> {
    const rows: { name?: string }[] = await this.dataSource.query(
      'SELECT name FROM project WHERE id = ? LIMIT 1',
      [projectId],
    );
    return rows.length ? str(rows[0].name) : null;
  }

  private async createActionMessages(
    senderId: string,
    projectId: string,
    userIds: string[],
    msgType: string,
    titleTemplate: (projectName: string) => string,
  ): Promise<void> {
    if (userIds.length === 0) return;
    const projectName = await this.getProjectName(projectId);
    if (projectName === null) return; // legacy goroutine would just log an error
    const now = new Date();
    const rows = userIds.map((receiverId) => ({
      id: genId(),
      title: titleTemplate(projectName),
      content: projectName,
      contentType: 'text',
      status: 0,
      msgType,
      projectId,
      taskId: null,
      receiverId,
      senderId,
      createdAt: now,
      updatedAt: now,
    }));
    await this.messages.insert(rows);
  }

  async addProjectUserByIds(uid: string, dto: AddProjectUserByIdsDto): Promise<void> {
    const existing: { user_id: string }[] = await this.dataSource.query(
      'SELECT user_id FROM project_user WHERE project_id = ?',
      [dto.projectId],
    );
    const existingSet = new Set(existing.map((row) => str(row.user_id)));
    const newUserIds = dto.userIds.filter((id) => !existingSet.has(id));
    if (newUserIds.length === 0) return;

    const now = new Date();
    await this.projectUsers.insert(
      newUserIds.map((userId) => ({
        id: genId(),
        projectId: dto.projectId,
        userId,
        role: Role.USER,
        createdAt: now,
        updatedAt: now,
      })),
    );

    await this.createActionMessages(
      uid,
      dto.projectId,
      newUserIds,
      'PROJECT_ADD_USER',
      (projectName) => `你被添加到项目【${projectName}】`,
    );
  }

  async delProjectUserByIds(uid: string, dto: DelProjectUserByIdsDto): Promise<void> {
    await this.projectUsers.delete({ projectId: dto.projectId, userId: In(dto.userIds) });
    await this.createActionMessages(
      uid,
      dto.projectId,
      dto.userIds,
      'PROJECT_DEL_USER',
      (projectName) => `你已被移出项目【${projectName}】`,
    );
  }

  async updateProjectUserRole(dto: UpdateProjectUserRoleDto): Promise<void> {
    const rows: { role: string }[] = await this.dataSource.query(
      'SELECT role FROM project_user WHERE project_id = ? AND user_id = ? LIMIT 1',
      [dto.projectId, dto.userId],
    );
    // BUGFIX: Go dereferenced a nil result when the target user was not a project member.
    if (rows.length === 0) throw new BizException(50, '未找到对应用户权限');
    if (rows[0].role === Role.SUPER_ADMIN) {
      throw new BizException(50, '当前用户为项目负责人，请刷新后重试');
    }
    await this.projectUsers.update(
      { projectId: dto.projectId, userId: dto.userId },
      { role: dto.role, updatedAt: new Date() },
    );
  }
}

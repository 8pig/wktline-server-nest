import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { Role } from '../../common/auth.types.js';
import { BizException } from '../../common/errors/biz.exception.js';
import { Project, ProjectGroup, ProjectUser, TaskStatus, TaskType } from '../../database/entities.js';
import {
  CreateProjectDto,
  CreateProjectGroupDto,
  GetProjectGroupListDto,
  GetProjectListDto,
  UpdateProjectDto,
  UpdateProjectGroupDto,
} from './dto/project.dto.js';

const genId = () => randomBytes(16).toString('hex');
const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const positive = (value: number | undefined, fallback: number): number =>
  value && value > 0 ? value : fallback;

/** Mirrors `consts.GetDefaultTaskStatusList`. */
const DEFAULT_TASK_STATUSES = [
  { name: '待处理', sort: 1, color: '#DAA520', enumValue: 'PADDING', defaultValue: 1 },
  { name: '处理中', sort: 2, color: '#722ed1', enumValue: 'PROCESSING', defaultValue: 0 },
  { name: '已完成', sort: 3, color: '#13a8a8', enumValue: 'DONE', defaultValue: 0 },
];

/** Mirrors `consts.GetDefaultTaskTypeList`. */
const DEFAULT_TASK_TYPES = [
  { name: '需求', color: '#DAA520' },
  { name: '开发', color: '#722ed1' },
  { name: 'UI设计', color: '#13a8a8' },
  { name: '测试', color: '#13a8a8' },
  { name: '提效', color: '#13a8a8' },
];

@Injectable()
export class ProjectService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Project) private readonly projects: Repository<Project>,
    @InjectRepository(ProjectGroup) private readonly groups: Repository<ProjectGroup>,
  ) {}

  async createProject(uid: string, dto: CreateProjectDto) {
    const id = genId();
    const now = new Date();
    await this.dataSource.transaction(async (manager) => {
      await manager.insert(Project, {
        id,
        name: dto.name,
        description: dto.description ?? '',
        headerImg: dto.headerImg ?? '',
        creatorId: uid,
        ownerId: uid,
        operatorId: uid,
        groupId: dto.groupId,
        showType: dto.showType || 'PUBLIC',
        status: 1,
        createdAt: now,
        updatedAt: now,
      });
      await manager.insert(
        TaskStatus,
        DEFAULT_TASK_STATUSES.map((item) => ({
          id: genId(),
          projectId: id,
          operatorId: uid,
          name: item.name,
          sort: item.sort,
          color: item.color,
          enumValue: item.enumValue,
          defaultValue: item.defaultValue,
          createdAt: now,
          updatedAt: now,
        })),
      );
      await manager.insert(
        TaskType,
        DEFAULT_TASK_TYPES.map((item) => ({
          id: genId(),
          projectId: id,
          operatorId: uid,
          name: item.name,
          color: item.color,
          createdAt: now,
          updatedAt: now,
        })),
      );
      await manager.insert(ProjectUser, {
        id: genId(),
        projectId: id,
        userId: uid,
        role: Role.SUPER_ADMIN,
        createdAt: now,
        updatedAt: now,
      });
    });
    return { id };
  }

  async delProject(projectId: string): Promise<void> {
    await this.projects.delete({ id: projectId });
  }

  /**
   * Legacy parity notes:
   * - when the project does not exist the transaction commits silently (no error);
   * - `OmitEmptyData` semantics: empty strings / zero numbers are not written;
   * - BUGFIX: Go dereferenced `*in.OwnerId` unconditionally (panic when ownerId was omitted).
   */
  async updateProject(uid: string, role: string, dto: UpdateProjectDto): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const project = await manager.findOne(Project, { where: { id: dto.projectId } });
      if (!project) return;

      if (role === Role.USER && project.ownerId !== uid) {
        throw new BizException(50, '项目负责人只能由当前项目负责人或系统管理员修改');
      }

      const changes: Partial<Project> = {};
      if (dto.name) changes.name = dto.name;
      if (dto.description) changes.description = dto.description;
      if (dto.headerImg) changes.headerImg = dto.headerImg;
      if (dto.groupId) changes.groupId = dto.groupId;
      if (dto.showType) changes.showType = dto.showType;
      if (dto.status) changes.status = dto.status;
      if (uid) changes.operatorId = uid;
      changes.updatedAt = new Date();

      if (dto.ownerId !== undefined) {
        await manager.update(
          ProjectUser,
          { projectId: project.id, userId: project.ownerId },
          { role: Role.USER },
        );
        if (dto.ownerId) changes.ownerId = dto.ownerId;
      }

      await manager.update(Project, { id: project.id }, changes);

      if (dto.ownerId) {
        await manager.update(
          ProjectUser,
          { projectId: project.id, userId: dto.ownerId },
          { role: Role.SUPER_ADMIN },
        );
      }
    });
  }

  async getProjectInfo(uid: string, userRole: string, id: string) {
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT p.id, p.name, p.description, p.header_img AS headerImg, p.show_type AS showType,
              p.status, p.group_id AS groupId, pg.name AS groupName,
              p.owner_id AS ownerId, u1.username AS ownerName, u1.avatar AS ownerAvatar,
              p.operator_id AS operatorId, u2.username AS operatorName,
              p.created_at AS createdAt, p.updated_at AS updatedAt
       FROM project p
       INNER JOIN user u1 ON u1.id = p.owner_id
       INNER JOIN user u2 ON u2.id = p.operator_id
       INNER JOIN project_group pg ON pg.id = p.group_id
       WHERE p.id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) throw new BizException(50, '获取项目详情失败');
    const row = rows[0];

    const membership: { role: string }[] = await this.dataSource.query(
      'SELECT role FROM project_user WHERE project_id = ? AND user_id = ? LIMIT 1',
      [id, uid],
    );
    let isJoined = false;
    let canEdit = false;
    if (membership.length > 0) {
      isJoined = true;
      if (membership[0].role !== Role.USER) canEdit = true;
      if (userRole !== Role.USER) canEdit = true;
    }

    return {
      id: str(row.id),
      name: str(row.name),
      description: str(row.description),
      headerImg: str(row.headerImg),
      showType: str(row.showType),
      status: Number(row.status ?? 0),
      groupId: str(row.groupId),
      groupName: str(row.groupName),
      ownerId: str(row.ownerId),
      ownerName: str(row.ownerName),
      ownerAvatar: str(row.ownerAvatar),
      operatorId: str(row.operatorId),
      operatorName: str(row.operatorName),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      isJoined,
      canEdit,
    };
  }

  async getProjectList(uid: string, userRole: string, dto: GetProjectListDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const params: unknown[] = [];
    const conditions: string[] = ['1 = 1'];
    const push = (sql: string, value: unknown) => {
      conditions.push(sql);
      params.push(value);
    };

    if (dto.keywords) push('p.name LIKE ?', `%${dto.keywords}%`);
    if (dto.groupId) push('p.group_id = ?', dto.groupId);
    if (dto.isOwner) push('p.owner_id = ?', uid);
    if (dto.isCreator) push('p.creator_id = ?', uid);
    if (dto.isJoined) {
      conditions.push('p.id IN (SELECT project_id FROM project_user WHERE user_id = ?)');
      params.push(uid);
    }

    const joinedSub = '(SELECT project_id FROM project_user WHERE user_id = ?)';
    if (!dto.isOwner && !dto.isCreator && !dto.isJoined) {
      if (dto.showType) {
        if (userRole !== Role.USER) {
          push('p.show_type = ?', dto.showType);
        } else if (dto.showType === 'PRIVATE') {
          conditions.push(`p.id IN ${joinedSub} AND p.show_type = 'PRIVATE'`);
          params.push(uid);
        } else {
          conditions.push(`(p.id IN ${joinedSub} OR p.show_type = 'PUBLIC')`);
          params.push(uid);
        }
      } else if (userRole === Role.USER) {
        conditions.push(`(p.id IN ${joinedSub} OR p.show_type = 'PUBLIC')`);
        params.push(uid);
      }
    } else if (dto.showType) {
      push('p.show_type = ?', dto.showType);
    }

    const from = `FROM project p
      INNER JOIN user u1 ON u1.id = p.owner_id
      INNER JOIN project_group pg ON pg.id = p.group_id
      WHERE ${conditions.join(' AND ')}`;

    const countRows: { n: number | string }[] = await this.dataSource.query(
      `SELECT COUNT(*) AS n ${from}`,
      params,
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT p.*, u1.username AS owner_name, pg.name AS group_name ${from}
       ORDER BY p.id DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (pageNo - 1) * pageSize],
    );

    return {
      list: rows.map((row) => ({
        id: str(row.id),
        name: str(row.name),
        description: str(row.description),
        headerImg: str(row.header_img),
        ownerId: str(row.owner_id),
        ownerName: str(row.owner_name),
        ownerAvatar: '', // Legacy query never selected an owner avatar column.
        groupId: str(row.group_id),
        groupName: str(row.group_name),
        showType: str(row.show_type),
      })),
      pageNo,
      pageSize,
      total: Number(countRows[0]?.n ?? 0),
    };
  }

  async createProjectGroup(uid: string, dto: CreateProjectGroupDto) {
    const id = genId();
    const now = new Date();
    await this.groups.insert({
      id,
      name: dto.name,
      description: dto.description ?? '',
      operatorId: uid,
      createdAt: now,
      updatedAt: now,
    });
    return { id };
  }

  async delProjectGroup(id: string): Promise<void> {
    const rows: { n: number | string }[] = await this.dataSource.query(
      'SELECT COUNT(*) AS n FROM project WHERE group_id = ?',
      [id],
    );
    if (Number(rows[0]?.n ?? 0) > 0) {
      throw new BizException(50, '该分组下已存在项目，无法删除');
    }
    await this.groups.delete({ id });
  }

  /** Legacy wrote non-nil fields only through `Data(in)`; omitted fields stay untouched. */
  async updateProjectGroup(uid: string, dto: UpdateProjectGroupDto): Promise<void> {
    const changes: Partial<ProjectGroup> = { operatorId: uid, updatedAt: new Date() };
    if (dto.name !== undefined) changes.name = dto.name;
    if (dto.description !== undefined) changes.description = dto.description;
    await this.groups.update({ id: dto.id }, changes);
  }

  async getProjectGroupList(dto: GetProjectGroupListDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const params: unknown[] = [];
    let where = '1 = 1';
    if (dto.keywords) {
      where += ' AND name LIKE ?';
      params.push(`%${dto.keywords}%`);
    }
    const countRows: { n: number | string }[] = await this.dataSource.query(
      `SELECT COUNT(*) AS n FROM project_group WHERE ${where}`,
      params,
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT id, name, description FROM project_group WHERE ${where}
       ORDER BY id ASC LIMIT ? OFFSET ?`,
      [...params, pageSize, (pageNo - 1) * pageSize],
    );
    return {
      list: rows.map((row) => ({
        id: str(row.id),
        name: str(row.name),
        description: str(row.description),
      })),
      pageNo,
      pageSize,
      total: Number(countRows[0]?.n ?? 0),
    };
  }
}

import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BizException } from '../../common/errors/biz.exception.js';
import { genId } from '../../common/utils/ids.js';
import { getProjectUserAuthRole } from '../../common/utils/project-auth.js';
import { formatDateTime } from '../../common/utils/serializer.js';
import { TestCase } from '../../database/entities.js';
import {
  AddTestCaseActorsDto,
  CreateTestCaseDto,
  DelTestCaseActorsDto,
  DelTestCaseDto,
  GetTestCaseListDto,
  UpdateTestCaseDto,
} from './dto/test-case.dto.js';

const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const positive = (value: number | undefined, fallback: number): number =>
  value && value > 0 ? value : fallback;
const fmtTime = (value: unknown): string =>
  value instanceof Date ? formatDateTime(value) : str(value);

interface CaseRow {
  id: string;
  name: string;
  description: string;
  projectId: string;
  value: unknown;
  progress: number;
  status: string;
  creatorId: string;
  actorIds: string[];
  editorId: string;
  createdAt: Date | string | null;
  updatedAt: Date | string | null;
}

function parseActorIds(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item));
  if (typeof value === 'string' && value) {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** Legacy stored `value` as a JSON column but exposed it as a raw JSON string. */
function valueToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  return typeof value === 'string' ? value : JSON.stringify(value);
}

const CASE_SELECT = `SELECT tc.id, tc.name, tc.project_id AS projectId, tc.value, tc.progress, tc.status,
  tc.creator_id AS creatorId, tc.actor_ids AS actorIds, tc.editor_id AS editorId,
  tc.created_at AS createdAt, tc.updated_at AS updatedAt, tc.description,
  u1.username AS creatorName, u1.avatar AS creatorAvatar,
  u2.username AS editorName, u2.avatar AS editorAvatar
  FROM test_case tc
  LEFT JOIN user u1 ON u1.id = tc.creator_id
  LEFT JOIN user u2 ON u2.id = tc.editor_id`;

@Injectable()
export class TestCaseService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  private toRow(row: Record<string, unknown>): CaseRow {
    return {
      id: str(row.id),
      name: str(row.name),
      description: str(row.description),
      projectId: str(row.projectId),
      value: row.value,
      progress: Number(row.progress ?? 0),
      status: str(row.status),
      creatorId: str(row.creatorId),
      actorIds: parseActorIds(row.actorIds),
      editorId: str(row.editorId),
      createdAt: (row.createdAt as Date | string | null) ?? null,
      updatedAt: (row.updatedAt as Date | string | null) ?? null,
    };
  }

  private async selectRow(id: string): Promise<Record<string, unknown> | null> {
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `${CASE_SELECT} WHERE tc.id = ? LIMIT 1`,
      [id],
    );
    return rows[0] ?? null;
  }

  /** Raw entity lookup mirroring `GetTestCaseBaseInfo`. */
  async getBaseInfo(id: string): Promise<CaseRow | null> {
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT id, name, description, project_id AS projectId, value, progress, status,
              creator_id AS creatorId, actor_ids AS actorIds, editor_id AS editorId,
              created_at AS createdAt, updated_at AS updatedAt
       FROM test_case WHERE id = ? LIMIT 1`,
      [id],
    );
    return rows.length ? this.toRow(rows[0]) : null;
  }

  async getCaseList(dto: GetTestCaseListDto) {
    const pageNo = positive(dto.pageNo, 1);
    const pageSize = positive(dto.pageSize, 10);
    const params: unknown[] = [dto.projectId];
    const where = ['tc.project_id = ?'];
    if (dto.creatorId) {
      where.push('tc.creator_id = ?');
      params.push(dto.creatorId);
    }
    const whereSql = where.join(' AND ');
    const countRows: { n: number | string }[] = await this.dataSource.query(
      `SELECT COUNT(*) AS n FROM test_case tc WHERE ${whereSql}`,
      params,
    );
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `${CASE_SELECT} WHERE ${whereSql} ORDER BY tc.id DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (pageNo - 1) * pageSize],
    );
    return {
      list: rows.map((row) => {
        const item = this.toRow(row);
        return {
          id: item.id,
          name: item.name,
          description: item.description,
          progress: item.progress,
          status: item.status,
          creatorId: item.creatorId,
          creatorName: str(row.creatorName),
          creatorAvatar: str(row.creatorAvatar),
          editorId: item.editorId,
          editorName: str(row.editorName),
          editorAvatar: str(row.editorAvatar),
          actorIds: item.actorIds,
          createdAt: fmtTime(item.createdAt),
          updatedAt: fmtTime(item.updatedAt),
        };
      }),
      pageNo,
      pageSize,
      total: Number(countRows[0]?.n ?? 0),
    };
  }

  async getCaseDetail(id: string) {
    const row = await this.selectRow(id);
    // Legacy scanned into a zero-value struct when the id was missing (no error).
    if (!row) {
      return {
        id: '',
        name: '',
        description: '',
        value: '',
        progress: 0,
        status: '',
        creatorId: '',
        creatorName: '',
        creatorAvatar: '',
        actorIds: [] as string[],
        editorId: '',
        editorName: '',
        editorAvatar: '',
      };
    }
    const item = this.toRow(row);
    return {
      id: item.id,
      name: item.name,
      description: item.description,
      value: valueToString(item.value),
      progress: item.progress,
      status: item.status,
      creatorId: item.creatorId,
      creatorName: str(row.creatorName),
      creatorAvatar: str(row.creatorAvatar),
      actorIds: item.actorIds,
      editorId: item.editorId,
      editorName: str(row.editorName),
      editorAvatar: str(row.editorAvatar),
    };
  }

  /**
   * BUGFIX: legacy inserted only name/project_id/description, omitting NOT NULL columns
   * `creator_id` and `actor_ids`, which fails under strict SQL mode. Creator is now recorded
   * as the first actor; status defaults to DRAFT.
   */
  async createCase(uid: string, userRole: string, dto: CreateTestCaseDto): Promise<void> {
    await getProjectUserAuthRole(this.dataSource, uid, userRole, dto.projectId);
    const now = new Date();
    await this.dataSource.getRepository(TestCase).insert({
      id: genId(),
      name: dto.name,
      description: dto.description,
      projectId: dto.projectId,
      progress: 0,
      creatorId: uid,
      actorIds: [uid],
      status: 'DRAFT',
      editorId: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  async updateCase(uid: string, userRole: string, dto: UpdateTestCaseDto): Promise<void> {
    const authRole = await getProjectUserAuthRole(this.dataSource, uid, userRole, dto.projectId);
    const detail = await this.getBaseInfo(dto.id);
    if (!detail) throw new BizException(50, '测试用例不存在');
    if (detail.editorId && detail.editorId !== uid) {
      throw new BizException(50, '当前用例正在编辑中');
    }
    if (authRole === 'P-USER' && uid !== detail.creatorId && !detail.actorIds.includes(uid)) {
      throw new BizException(50, '无更新');
    }

    const changes: Partial<TestCase> = {};
    if (dto.name) changes.name = dto.name;
    if (dto.status) changes.status = dto.status;
    if (dto.progress) changes.progress = dto.progress;
    if (dto.description) changes.description = dto.description;
    if (dto.value) {
      try {
        // JSON column: TypeORM serializes the JS value, so parse the legacy JSON string first.
        changes.value = JSON.parse(dto.value) as unknown;
      } catch {
        throw new BizException(50, '测试用例数据不是合法的 JSON');
      }
    }
    changes.updatedAt = new Date();
    await this.dataSource.getRepository(TestCase).update({ id: dto.id }, changes);
  }

  async delCase(uid: string, userRole: string, dto: DelTestCaseDto): Promise<void> {
    const authRole = await getProjectUserAuthRole(this.dataSource, uid, userRole, dto.projectId);
    const detail = await this.getBaseInfo(dto.Id);
    if (!detail) throw new BizException(50, '测试用例不存在');
    if (authRole === 'P-USER' && uid !== detail.creatorId && !detail.actorIds.includes(uid)) {
      throw new BizException(50, '无权限');
    }
    await this.dataSource.getRepository(TestCase).delete({ id: dto.Id });
  }

  /**
   * BUGFIX: legacy wrote only the newly added ids into `actor_ids`, wiping existing actors.
   * Now the new ids are merged into the existing list.
   */
  async addCaseActors(dto: AddTestCaseActorsDto): Promise<void> {
    const detail = await this.getBaseInfo(dto.Id);
    if (!detail) return;
    const existing = detail.actorIds;
    const existingSet = new Set(existing);
    const additions = dto.actorIds.filter((id) => !existingSet.has(id));
    if (additions.length === 0) return;
    await this.dataSource.getRepository(TestCase).update(
      { id: dto.Id },
      { actorIds: [...existing, ...additions], updatedAt: new Date() },
    );
  }

  async delCaseActors(dto: DelTestCaseActorsDto): Promise<void> {
    const detail = await this.getBaseInfo(dto.Id);
    if (!detail) return;
    const removal = new Set(dto.actorIds);
    const remaining = detail.actorIds.filter((id) => !removal.has(id));
    await this.dataSource.getRepository(TestCase).update(
      { id: dto.Id },
      { actorIds: remaining, updatedAt: new Date() },
    );
  }

  async addCaseLock(uid: string, id: string): Promise<void> {
    const detail = await this.getBaseInfo(id);
    if (!detail) throw new BizException(50, '测试用例不存在');
    if (detail.editorId && detail.editorId !== uid) {
      throw new BizException(50, '当前用例正在编辑中');
    }
    if (!detail.actorIds.includes(uid)) throw new BizException(50, '无权修改');
    await this.dataSource.getRepository(TestCase).update(
      { id },
      { editorId: uid, updatedAt: new Date() },
    );
  }

  async delCaseLock(uid: string, id: string): Promise<void> {
    const detail = await this.getBaseInfo(id);
    if (!detail) throw new BizException(50, '测试用例不存在');
    if (!detail.editorId) return;
    if (detail.editorId !== uid) throw new BizException(50, '需等待他人编辑完毕');
    await this.dataSource.getRepository(TestCase).update(
      { id },
      { editorId: null, updatedAt: new Date() },
    );
  }
}

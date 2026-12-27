import type { DataSource } from 'typeorm';
import { Role } from '../auth.types.js';
import type { AuthUser } from '../auth.types.js';
import { BizException } from '../errors/biz.exception.js';

/**
 * Mirrors `CheckUpdateForProjectUserAuth`: system ADMIN/SUPER_ADMIN bypass; system USER must be
 * a member of the project (any project role, including USER).
 */
export async function assertProjectMember(
  dataSource: DataSource,
  user: AuthUser,
  projectId: string,
): Promise<void> {
  if (user.role !== Role.USER) return;
  const rows: { id: string }[] = await dataSource.query(
    'SELECT id FROM project_user WHERE project_id = ? AND user_id = ? LIMIT 1',
    [projectId, user.uid],
  );
  if (rows.length === 0) throw new BizException(50, '非本项目成员无权更新');
}

export type ProjectAuthScope = 'S-ADMIN' | 'S-USER' | 'P-ADMIN' | 'P-USER';

/**
 * Mirrors `CheckUpdateForProjectUserAuth`'s return value: system admins get `S-ADMIN`, system
 * users with a non-USER project role get `P-ADMIN`, plain project members get `P-USER`.
 */
export async function getProjectUserAuthRole(
  dataSource: DataSource,
  uid: string,
  systemRole: string,
  projectId: string,
): Promise<ProjectAuthScope> {
  if (systemRole !== Role.USER) return 'S-ADMIN';
  const rows: { role: string }[] = await dataSource.query(
    'SELECT role FROM project_user WHERE project_id = ? AND user_id = ? LIMIT 1',
    [projectId, uid],
  );
  if (rows.length === 0) throw new BizException(50, '非本项目成员无权更新');
  return rows[0].role === Role.USER ? 'P-USER' : 'P-ADMIN';
}

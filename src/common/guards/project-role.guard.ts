import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Request } from 'express';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../auth.types.js';
import { Role } from '../auth.types.js';
import { BizException } from '../errors/biz.exception.js';

/**
 * Replaces GoFrame's `AuthProject` middleware: system ADMIN/SUPER_ADMIN pass; otherwise the
 * caller needs a non-USER role in project_user for the request's `projectId`.
 * Legacy quirk: when no `projectId` is present in body/query the check is skipped.
 */
@Injectable()
export class ProjectRoleGuard implements CanActivate {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const user = request.user;
    if (!user) return true; // JWT guard rejects unauthenticated requests first
    if (user.role === Role.ADMIN || user.role === Role.SUPER_ADMIN) return true;

    const body = request.body as Record<string, unknown> | undefined;
    const rawProjectId = body?.projectId ?? request.query?.projectId;
    const projectId = rawProjectId === undefined || rawProjectId === null ? '' : String(rawProjectId);
    if (!projectId) return true;

    let rows: { role?: string }[];
    try {
      rows = await this.dataSource.query(
        'SELECT role FROM project_user WHERE project_id = ? AND user_id = ? LIMIT 1',
        [projectId, user.uid],
      );
    } catch {
      throw new BizException(403, '授权查询异常');
    }
    if (rows.length === 0) throw new BizException(403, '未找到对应用户权限');
    if (rows[0].role === Role.USER) throw new BizException(403, '权限不足');
    return true;
  }
}

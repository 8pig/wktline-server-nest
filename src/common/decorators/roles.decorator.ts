import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/** Requires the caller's `user.role` to be one of the listed roles (e.g. ADMIN, SUPER_ADMIN). */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

export interface AuthUser {
  uid: string;
  username: string;
  avatar: string;
  role: string;
}

/** Roles stored in `user.role`. */
export const Role = {
  USER: 'USER',
  ADMIN: 'ADMIN',
  SUPER_ADMIN: 'SUPER_ADMIN',
} as const;

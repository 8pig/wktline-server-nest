import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BizException } from '../../common/errors/biz.exception.js';
import { genId } from '../../common/utils/ids.js';
import { User } from '../../database/entities.js';
import {
  CreateUserDto,
  UpdateUserInfoDto,
  UserListDto,
} from './dto/user.dto.js';

@Injectable()
export class UserService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  toBaseInfo(user: User) {
    return {
      id: user.id,
      username: user.username ?? '',
      nickname: user.nickname ?? '',
      avatar: user.avatar ?? '',
      role: user.role ?? '',
      status: user.status,
    };
  }

  /**
   * BUGFIX: Go dereferenced a nil pointer when the user did not exist; return 10002 instead.
   * The legacy 1-hour gcache on this lookup is intentionally not replicated (stale reads).
   */
  async findOrFail(uid: string): Promise<User> {
    const user = await this.users.findOne({ where: { id: uid } });
    if (!user) throw new BizException(10002, '用户不存在');
    return user;
  }

  async getProfile(uid: string) {
    return this.toBaseInfo(await this.findOrFail(uid));
  }

  /** Clears the `is_update` flag after a token refresh, like the legacy GetUserInfo handler. */
  async clearIsUpdate(uid: string): Promise<void> {
    await this.users.update({ id: uid }, { isUpdate: 0 });
  }

  /** Legacy `CreateUser` hardcoded a GUID id and left password/age/department empty. */
  async createUser(dto: CreateUserDto): Promise<void> {
    const now = new Date();
    await this.users.insert({
      id: genId(),
      avatar: dto.avatar,
      username: dto.username,
      nickname: dto.nickname,
      password: null,
      age: null,
      six: 0,
      status: dto.status ?? 0,
      phone: String(dto.phone),
      empNumber: null,
      email: dto.email,
      role: dto.role,
      departmentId: null,
      isUpdate: 0,
      createdAt: now,
      updatedAt: now,
    });
  }

  /** `OmitEmptyData` semantics: only non-empty values are written. */
  async updateUserInfo(dto: UpdateUserInfoDto): Promise<void> {
    const changes: Partial<User> = { updatedAt: new Date() };
    if (dto.username) changes.username = dto.username;
    if (dto.nickname) changes.nickname = dto.nickname;
    if (dto.avatar) changes.avatar = dto.avatar;
    if (dto.role) changes.role = dto.role;
    if (dto.status) changes.status = dto.status;
    if (dto.phone) changes.phone = String(dto.phone);
    if (dto.email) changes.email = dto.email;
    await this.users.update({ id: dto.id }, changes);
  }

  async list(input: UserListDto) {
    const pageNo = input.pageNo && input.pageNo > 0 ? input.pageNo : 1;
    const pageSize = input.pageSize && input.pageSize > 0 ? input.pageSize : 10;

    const qb = this.users.createQueryBuilder('user');
    if (input.keywords) {
      qb.andWhere('(user.username LIKE :kw OR user.nickname LIKE :kw)', {
        kw: `%${input.keywords}%`,
      });
    }
    if (input.role) {
      qb.andWhere('user.role = :role', { role: input.role });
    }

    const [rows, total] = await qb
      .orderBy('user.id', 'ASC')
      .skip((pageNo - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return { list: rows.map((row) => this.toBaseInfo(row)), pageNo, pageSize, total };
  }
}

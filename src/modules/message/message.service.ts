import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BizException } from '../../common/errors/biz.exception.js';
import { Message, Task, User } from '../../database/entities.js';
import { GetMessageListDto } from './dto/get-message-list.dto.js';

const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

@Injectable()
export class MessageService {
  constructor(@InjectRepository(Message) private readonly messages: Repository<Message>) {}

  async unreadCount(uid: string): Promise<{ count: number }> {
    const count = await this.messages.count({ where: { receiverId: uid, status: 0 } });
    return { count };
  }

  async list(uid: string, dto: GetMessageListDto) {
    const pageNo = dto.pageNo && dto.pageNo > 0 ? dto.pageNo : 1;
    const pageSize = dto.pageSize && dto.pageSize > 0 ? dto.pageSize : 10;

    const applyFilters = <T extends { andWhere: (sql: string, params?: object) => T }>(qb: T): T => {
      qb.andWhere('m.receiver_id = :uid', { uid });
      if (dto.status) qb.andWhere('m.status = :status', { status: Number(dto.status) });
      if (dto.type) qb.andWhere('m.msg_type = :type', { type: dto.type });
      if (dto.projectId) qb.andWhere('m.project_id = :projectId', { projectId: dto.projectId });
      return qb;
    };

    // BUGFIX: legacy query filtered on nonexistent column `m.type`; the real column is `msg_type`.
    const total = await applyFilters(this.messages.createQueryBuilder('m')).getCount();

    const rows = await applyFilters(
      this.messages
        .createQueryBuilder('m')
        .leftJoin(User, 'su', 'su.id = m.sender_id')
        .leftJoin(Task, 't', 't.id = m.task_id')
        .select('m.id', 'id')
        .addSelect('m.title', 'title')
        .addSelect('m.content', 'content')
        .addSelect('t.id', 'taskId')
        .addSelect('t.name', 'taskName')
        .addSelect('m.status', 'status')
        .addSelect('m.msg_type', 'msgType')
        .addSelect('m.sender_id', 'senderId')
        .addSelect('su.username', 'senderName')
        .addSelect('su.avatar', 'senderAvatar')
        .addSelect('m.created_at', 'createdAt'),
    )
      .orderBy('m.id', 'DESC')
      // Raw queries with joins need limit/offset: TypeORM's take/skip is ignored there.
      .offset((pageNo - 1) * pageSize)
      .limit(pageSize)
      .getRawMany<Record<string, unknown>>();

    return {
      list: rows.map((row) => ({
        id: str(row.id),
        title: str(row.title),
        content: str(row.content),
        taskId: str(row.taskId),
        taskName: str(row.taskName),
        status: Number(row.status),
        msgType: str(row.msgType),
        senderId: str(row.senderId),
        senderName: str(row.senderName),
        senderAvatar: str(row.senderAvatar),
        createdAt: row.createdAt,
      })),
      pageNo,
      pageSize,
      total,
    };
  }

  async detail(uid: string, id: string) {
    const row = await this.messages
      .createQueryBuilder('m')
      .leftJoin(User, 'ru', 'ru.id = m.receiver_id')
      .leftJoin(User, 'su', 'su.id = m.sender_id')
      .leftJoin(Task, 't', 't.id = m.task_id')
      .select('m.id', 'id')
      .addSelect('m.title', 'title')
      .addSelect('m.content', 'content')
      .addSelect('t.id', 'taskId')
      .addSelect('t.name', 'taskName')
      .addSelect('m.content_type', 'contentType')
      .addSelect('m.msg_type', 'msgType')
      .addSelect('m.project_id', 'projectId')
      .addSelect('m.receiver_id', 'receiverId')
      .addSelect('ru.username', 'receiverName')
      .addSelect('ru.avatar', 'receiverAvatar')
      .addSelect('m.sender_id', 'senderId')
      .addSelect('su.username', 'senderName')
      .addSelect('su.avatar', 'senderAvatar')
      .addSelect('m.created_at', 'createdAt')
      .where('m.id = :id', { id })
      .getRawOne<Record<string, unknown>>();

    if (!row || str(row.receiverId) !== uid) {
      throw new BizException(50, '您没有这条消息');
    }

    return {
      id: str(row.id),
      title: str(row.title),
      content: str(row.content),
      taskId: str(row.taskId),
      taskName: str(row.taskName),
      contentType: str(row.contentType),
      msgType: str(row.msgType),
      projectId: str(row.projectId),
      receiverId: str(row.receiverId),
      receiverName: str(row.receiverName),
      receiverAvatar: str(row.receiverAvatar),
      senderId: str(row.senderId),
      senderName: str(row.senderName),
      senderAvatar: str(row.senderAvatar),
      createdAt: row.createdAt,
    };
  }

  async read(uid: string, id: string): Promise<void> {
    const count = await this.messages.count({ where: { id, receiverId: uid } });
    if (!count) throw new BizException(50, '您没有这条消息');
    await this.messages.update({ id }, { status: 1 });
  }
}

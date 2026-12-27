import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { appConfig } from '../src/config/configuration.js';

// What the frontend submits: MD5('123456' + 'zfl'); the readable password is 123456.
const LOGIN_PASSWORD = '36ec880a9c3104fff593ed09ae8d2649';
const AVATAR = 'https://static.web3ling.com/8c8e40ccbed5bd4e8f69ec781db865bd.jpg';

interface Envelope<T = any> {
  code: number;
  message: string;
  data: T;
  success: boolean;
}

async function cleanupTempData(dataSource: DataSource): Promise<void> {
  const tempProjects: { id: string }[] = await dataSource.query(
    "SELECT id FROM project WHERE name LIKE '测试项目-e2e%'",
  );
  for (const { id } of tempProjects) {
    for (const table of ['task_actor', 'task_operation_log', 'task_attachment']) {
      await dataSource.query(
        `DELETE FROM ${table} WHERE task_id IN (SELECT id FROM task WHERE project_id = ?)`,
        [id],
      );
    }
    for (const table of [
      'message',
      'project_invite',
      'project_user',
      'task_status',
      'task_type',
      'task_group',
      'task_labor_hour',
      'task',
      'test_case',
    ]) {
      await dataSource.query(`DELETE FROM ${table} WHERE project_id = ?`, [id]);
    }
    await dataSource.query('DELETE FROM project WHERE id = ?', [id]);
  }
  await dataSource.query("DELETE FROM project_group WHERE name LIKE '测试分组-e2e%'");
  await dataSource.query("DELETE FROM user WHERE email LIKE 'e2e%@test.local'");
  await dataSource.query("DELETE FROM task_priority WHERE id = 'P9'");
  // Orphans left by hard deletes (the legacy delete endpoints do not cascade).
  for (const table of ['task_actor', 'task_operation_log', 'task_attachment']) {
    await dataSource.query(
      `DELETE FROM ${table} WHERE task_id NOT IN (SELECT id FROM task)`,
    );
  }
  for (const table of [
    'message',
    'project_invite',
    'project_user',
    'task_status',
    'task_type',
    'task_group',
    'task_labor_hour',
    'task',
    'test_case',
  ]) {
    // Seeded message rows legitimately store an empty string project_id; keep them.
    await dataSource.query(
      `DELETE FROM ${table} WHERE project_id IS NOT NULL AND project_id <> '' AND project_id NOT IN (SELECT id FROM project)`,
    );
  }
}

describe('wktline-server-nest (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let cookie = '';
  const uploadedIds: string[] = [];
  const uploadedFiles: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.useStaticAssets(resolve(process.cwd(), appConfig.upload.dir, 'files'), {
      prefix: '/upload/',
    });
    await app.init();
    dataSource = app.get(DataSource);
    await cleanupTempData(dataSource);
  });

  afterAll(async () => {
    await cleanupTempData(dataSource);
    for (const id of uploadedIds) {
      await dataSource.query('DELETE FROM resource WHERE id = ?', [id]);
    }
    for (const file of uploadedFiles) {
      await unlink(file).catch(() => undefined);
    }
    await app.close();
  });

  it('boots and connects to MySQL with seeded data', async () => {
    const rows = await dataSource.query('SELECT COUNT(*) AS n FROM user');
    expect(Number(rows[0].n)).toBeGreaterThanOrEqual(1);
  });

  it('GET /test mirrors gcode.CodeNotImplemented', async () => {
    const res = await request(app.getHttpServer()).get('/test').expect(200);
    const body = res.body as Envelope;
    expect(body).toMatchObject({ code: 58, success: false, data: null });
  });

  it('POST /login rejects a bad password with code 53', async () => {
    const res = await request(app.getHttpServer())
      .post('/login')
      .send({ username: 'wktline', password: 'wrong' })
      .expect(200);
    const body = res.body as Envelope;
    expect(body).toMatchObject({ code: 53, message: '用户名或密码错误', success: false });
  });

  it('POST /login issues a token and the legacy cookie', async () => {
    const res = await request(app.getHttpServer())
      .post('/login')
      .send({ username: 'wktline', password: LOGIN_PASSWORD })
      .expect(200);
    const body = res.body as Envelope<Record<string, unknown>>;
    expect(body.code).toBe(0);
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({
      id: 100175,
      username: 'wktline',
      nickname: 'wktline',
      avatar: AVATAR,
      role: 'SUPER_ADMIN',
      status: 1,
    });
    expect(typeof body.data.token).toBe('string');
    expect(typeof body.data.expire).toBe('string');
    const setCookie = res.headers['set-cookie'] as unknown as string[];
    expect(setCookie.join(';')).toContain('__wkt_tk__=');
    cookie = setCookie[0].split(';')[0];
  });

  it('protected routes require a token', async () => {
    const res = await request(app.getHttpServer()).get('/user/getUseInfo').expect(200);
    expect(res.body).toMatchObject({ code: 401, success: false });
  });

  it('GET /user/getUseInfo returns the logged-in profile', async () => {
    const res = await request(app.getHttpServer())
      .get('/user/getUseInfo')
      .set('Cookie', cookie)
      .expect(200);
    expect(res.body).toEqual({
      code: 0,
      message: 'success',
      success: true,
      data: {
        id: '100175',
        username: 'wktline',
        nickname: 'wktline',
        avatar: AVATAR,
        role: 'SUPER_ADMIN',
        status: 1,
      },
    });
  });

  it('GET /user/getUserInfoById validates id and returns the profile', async () => {
    const missing = await request(app.getHttpServer())
      .get('/user/getUserInfoById')
      .set('Cookie', cookie)
      .expect(200);
    expect(missing.body).toMatchObject({ code: 51, message: '用户 id 不能为空' });

    const ok = await request(app.getHttpServer())
      .get('/user/getUserInfoById?id=100175')
      .set('Cookie', cookie)
      .expect(200);
    expect((ok.body as Envelope).data.username).toBe('wktline');
  });

  it('GET /user/getUserList filters by keyword and hides sensitive fields', async () => {
    const res = await request(app.getHttpServer())
      .get('/user/getUserList?pageNo=1&pageSize=10&keywords=wkt')
      .set('Cookie', cookie)
      .expect(200);
    const body = res.body as Envelope<{
      list: Record<string, unknown>[];
      total: number;
      pageNo: number;
      pageSize: number;
    }>;
    expect(body.code).toBe(0);
    expect(body.data.total).toBe(1);
    expect(body.data.pageNo).toBe(1);
    expect(body.data.pageSize).toBe(10);
    expect(body.data.list[0]).toEqual({
      id: '100175',
      username: 'wktline',
      nickname: 'wktline',
      avatar: AVATAR,
      role: 'SUPER_ADMIN',
      status: 1,
    });
  });

  it('POST /common/upload stores locally, dedupes by md5 and serves the file', async () => {
    const payload = Buffer.from('hello wktline upload');
    const first = await request(app.getHttpServer())
      .post('/common/upload')
      .set('Cookie', cookie)
      .attach('file', payload, '测试 文件.txt')
      .expect(200);
    const firstBody = first.body as Envelope<{ id: string; name: string; type: string; url: string }>;
    expect(firstBody.code).toBe(0);
    expect(firstBody.data.name).toBe('测试 文件.txt');
    expect(firstBody.data.type).toBe('txt');
    expect(firstBody.data.url).toMatch(/^\/wkt-api\/upload\/[a-f0-9]{32}\.txt$/);
    uploadedIds.push(firstBody.data.id);
    uploadedFiles.push(
      resolve(process.cwd(), appConfig.upload.dir, 'files', firstBody.data.url.split('/').pop()!),
    );

    const second = await request(app.getHttpServer())
      .post('/common/upload')
      .set('Cookie', cookie)
      .attach('file', payload, 'another-name.txt')
      .expect(200);
    const secondBody = second.body as Envelope<{ id: string; url: string; name: string }>;
    expect(secondBody.data.id).toBe(firstBody.data.id);
    expect(secondBody.data.url).toBe(firstBody.data.url);
    expect(secondBody.data.name).toBe('测试 文件.txt');

    const served = await request(app.getHttpServer())
      .get(firstBody.data.url.replace('/wkt-api', ''))
      .expect(200);
    expect(served.text).toBe('hello wktline upload');
  });

  it('GET /message/getMsgList returns paginated messages with the legacy shape', async () => {
    const res = await request(app.getHttpServer())
      .get('/message/getMsgList?pageNo=1&pageSize=10&type=TASK&status=0')
      .set('Cookie', cookie)
      .expect(200);
    const body = res.body as Envelope<{ list: Record<string, unknown>[]; total: number }>;
    expect(body.code).toBe(0);
    expect(body.data.total).toBe(14);
    expect(body.data.list).toHaveLength(10);
    const first = body.data.list[0];
    expect(Object.keys(first).sort()).toEqual(
      [
        'id',
        'title',
        'content',
        'taskId',
        'taskName',
        'status',
        'msgType',
        'senderId',
        'senderName',
        'senderAvatar',
        'createdAt',
      ].sort(),
    );
    expect(first.msgType).toBe('TASK');
    expect(String(first.createdAt)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  it('POST /message/getMsgUnreadCount counts unread messages', async () => {
    const res = await request(app.getHttpServer())
      .post('/message/getMsgUnreadCount')
      .set('Cookie', cookie)
      .expect(200);
    expect(res.body).toMatchObject({ code: 0, data: { count: 14 } });
  });

  it('POST /message/getMsgDetail and readMsg enforce ownership', async () => {
    const list = await request(app.getHttpServer())
      .get('/message/getMsgList?pageNo=1&pageSize=1')
      .set('Cookie', cookie)
      .expect(200);
    const id = (list.body as Envelope<{ list: { id: string }[] }>).data.list[0].id;

    const detail = await request(app.getHttpServer())
      .post('/message/getMsgDetail')
      .set('Cookie', cookie)
      .send({ id })
      .expect(200);
    const detailBody = detail.body as Envelope<Record<string, unknown>>;
    expect(detailBody.code).toBe(0);
    expect(detailBody.data).toMatchObject({ id, receiverId: '100175', msgType: 'TASK' });
    expect(String(detailBody.data.createdAt)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

    const forbidden = await request(app.getHttpServer())
      .post('/message/getMsgDetail')
      .set('Cookie', cookie)
      .send({ id: 'not-exists' })
      .expect(200);
    expect(forbidden.body).toMatchObject({ code: 50, message: '您没有这条消息' });

    const read = await request(app.getHttpServer())
      .post('/message/readMsg')
      .set('Cookie', cookie)
      .send({ id })
      .expect(200);
    expect(read.body).toMatchObject({ code: 0, data: null });

    const unread = await request(app.getHttpServer())
      .post('/message/getMsgUnreadCount')
      .set('Cookie', cookie)
      .expect(200);
    expect(unread.body).toMatchObject({ code: 0, data: { count: 13 } });

    // restore seeded state
    await dataSource.query('UPDATE message SET status = 0 WHERE id = ?', [id]);
  });

  it('POST /message/addMsg stays not implemented (58)', async () => {
    const res = await request(app.getHttpServer())
      .post('/message/addMsg')
      .set('Cookie', cookie)
      .send({
        title: 't',
        content: 'c',
        type: 'TASK',
        receiverId: '100175',
        senderId: '100175',
      })
      .expect(200);
    expect(res.body).toMatchObject({ code: 58, message: 'Not Implemented' });
  });

  it('POST /work-panel/getLaborHourLogs returns users with records', async () => {
    const res = await request(app.getHttpServer())
      .post('/work-panel/getLaborHourLogs')
      .set('Cookie', cookie)
      .send({ startTime: '2024-09-01 00:00:00', endTime: '2024-09-30 23:59:59' })
      .expect(200);
    const body = res.body as Envelope<{
      list: { user: { id: string; avatar: string; username: string }; records: { hour: number; date: string }[] }[];
      total: number;
      pageNo: number;
      pageSize: number;
    }>;
    expect(body.code).toBe(0);
    expect(body.data.total).toBe(1);
    expect(body.data.list[0].user).toEqual({
      id: '100175',
      avatar: AVATAR,
      username: 'wktline',
    });
    expect(body.data.list[0].records).toContainEqual({ hour: 5, date: '2024-09-09' });
  });

  it('POST /work-panel/getLaborHourByUserId returns detail items with date-only format', async () => {
    const res = await request(app.getHttpServer())
      .post('/work-panel/getLaborHourByUserId')
      .set('Cookie', cookie)
      .send({
        userId: '100175',
        startTime: '2024-09-01 00:00:00',
        endTime: '2024-09-30 23:59:59',
      })
      .expect(200);
    const body = res.body as Envelope<
      { id: string; taskId: string; taskName: string; hour: number; date: string; description: string }[]
    >;
    expect(body.code).toBe(0);
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({ hour: 5, date: '2024-09-09', description: '测试中' });
    expect(body.data[0].taskName.length).toBeGreaterThan(0);

    const bad = await request(app.getHttpServer())
      .post('/work-panel/getLaborHourByUserId')
      .set('Cookie', cookie)
      .send({ userId: '100175', startTime: '2024-09-30 00:00:00', endTime: '2024-09-01 00:00:00' })
      .expect(200);
    expect(bad.body).toMatchObject({ code: 51, message: '开始时间必须小于结束时间' });
  });

  it('POST /work-panel/getUserList excludes subscribed workmates', async () => {
    const res = await request(app.getHttpServer())
      .post('/work-panel/getUserList')
      .set('Cookie', cookie)
      .send({ pageNo: 1, pageSize: 20 })
      .expect(200);
    const body = res.body as Envelope<{ list: unknown[]; total: number }>;
    expect(body.code).toBe(0);
    expect(body.data.list).toEqual([]);
    expect(body.data.total).toBe(0);
  });

  // ------------------------------ project domain ------------------------------

  const SEED_PROJECT_ID = 'exp5ja0d41f3lfhlg2w200g4qzm9n950';
  const SEED_GROUP_ID = 'exp5ja0d41f2w05ppyo100xytbld76fv';

  it('GET /project/getProjectInfo returns the seeded project with membership flags', async () => {
    const res = await request(app.getHttpServer())
      .get(`/project/getProjectInfo?id=${SEED_PROJECT_ID}`)
      .set('Cookie', cookie)
      .expect(200);
    const body = res.body as Envelope<Record<string, unknown>>;
    expect(body.code).toBe(0);
    expect(body.data).toMatchObject({
      id: SEED_PROJECT_ID,
      name: '第一个项目-基础数据',
      description: '这是项目描述信息，可在项目详情，设置中修改',
      headerImg: '',
      ownerId: '100175',
      ownerName: 'wktline',
      ownerAvatar: AVATAR,
      operatorId: '100175',
      operatorName: 'wktline',
      groupId: SEED_GROUP_ID,
      groupName: '项目分组 - 如：事业部',
      showType: 'PUBLIC',
      status: 1,
      isJoined: true,
      canEdit: true,
    });
    expect(String(body.data.createdAt)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

    const missing = await request(app.getHttpServer())
      .get('/project/getProjectInfo')
      .set('Cookie', cookie)
      .expect(200);
    expect(missing.body).toMatchObject({ code: 51, message: '项目id不能为空' });

    const notFound = await request(app.getHttpServer())
      .get('/project/getProjectInfo?id=nope')
      .set('Cookie', cookie)
      .expect(200);
    expect(notFound.body).toMatchObject({ code: 50, message: '获取项目详情失败' });
  });

  it('GET/POST /project/getProjectList returns legacy list items', async () => {
    const res = await request(app.getHttpServer())
      .get('/project/getProjectList?pageNo=1&pageSize=10')
      .set('Cookie', cookie)
      .expect(200);
    const body = res.body as Envelope<{
      list: Record<string, unknown>[];
      total: number;
      pageNo: number;
      pageSize: number;
    }>;
    expect(body.code).toBe(0);
    expect(body.data.total).toBe(1);
    expect(body.data.list[0]).toEqual({
      id: SEED_PROJECT_ID,
      name: '第一个项目-基础数据',
      description: '这是项目描述信息，可在项目详情，设置中修改',
      headerImg: '',
      ownerId: '100175',
      ownerName: 'wktline',
      ownerAvatar: '',
      groupId: SEED_GROUP_ID,
      groupName: '项目分组 - 如：事业部',
      showType: 'PUBLIC',
    });

    const postRes = await request(app.getHttpServer())
      .post('/project/getProjectList')
      .set('Cookie', cookie)
      .send({ pageNo: 1, pageSize: 10, showType: 'PRIVATE' })
      .expect(200);
    expect((postRes.body as Envelope).data.total).toBe(0);
  });

  it('project overview endpoints run aggregate SQL against the seeded project', async () => {
    const server = app.getHttpServer();
    const get = (path: string) =>
      request(server).get(`/project/overview/${path}?projectId=${SEED_PROJECT_ID}`).set('Cookie', cookie);

    const stats = await get('getStatistics').expect(200);
    expect((stats.body as Envelope).code).toBe(0);
    expect(stats.body.data).toMatchObject({ userCount: 1, groupCount: 1 });
    expect(typeof stats.body.data.taskCount).toBe('number');
    expect(typeof stats.body.data.laborHour).toBe('number');

    const statusStat = await get('getTaskStatusStat').expect(200);
    expect((statusStat.body as Envelope<unknown[]>).data.length).toBe(4);
    expect(statusStat.body.data[0]).toHaveProperty('statusId');
    expect(statusStat.body.data[0]).toHaveProperty('taskCount');

    const typeStat = await get('getTaskTypeStat').expect(200);
    expect((typeStat.body as Envelope<unknown[]>).data.length).toBe(5);

    const userStatus = await get('getUserTaskStatusStat').expect(200);
    expect((userStatus.body as Envelope).code).toBe(0);
    expect(Array.isArray(userStatus.body.data)).toBe(true);
    if (userStatus.body.data.length > 0) {
      expect(userStatus.body.data[0]).toMatchObject({ userId: '100175', userName: 'wktline' });
      expect(userStatus.body.data[0]).toHaveProperty('statusId');
    }

    const userType = await get('getUserTaskTypeStat').expect(200);
    expect((userType.body as Envelope).code).toBe(0);
    if (userType.body.data.length > 0) {
      expect(userType.body.data[0]).toMatchObject({ userId: '100175', userName: 'wktline' });
      expect(userType.body.data[0]).toHaveProperty('typeId');
    }

    const labor = await get('getUserLaborHourStat').expect(200);
    expect(labor.body.data.length).toBeGreaterThan(0);
    expect(labor.body.data[0]).toHaveProperty('工时');

    const counts = await get('getUserTaskCountStat').expect(200);
    expect(counts.body.data.length).toBeGreaterThan(0);
    expect(counts.body.data[0]).toHaveProperty('任务数');
  });

  it('project/group/user/invite mutations follow the legacy flow', async () => {
    const server = app.getHttpServer();
    const jwt = app.get(JwtService);

    // group lifecycle
    const groupRes = await request(server)
      .post('/project/createProjectGroup')
      .set('Cookie', cookie)
      .send({ name: '测试分组-e2e', description: '分组描述' })
      .expect(200);
    const groupId = (groupRes.body as Envelope<{ id: string }>).data.id;
    expect(groupId).toBeTruthy();

    const groupList = await request(server)
      .get('/project/getProjectGroupList?pageNo=1&pageSize=10&keywords=测试分组-e2e')
      .set('Cookie', cookie)
      .expect(200);
    expect(groupList.body.data.total).toBe(1);
    expect(groupList.body.data.list[0]).toMatchObject({ id: groupId, description: '分组描述' });

    // create project (ADMIN/SUPER_ADMIN only) + auto initialized defaults
    const createRes = await request(server)
      .post('/project/createProject')
      .set('Cookie', cookie)
      .send({ name: '测试项目-e2e', description: 'desc', groupId, showType: 'PRIVATE' })
      .expect(200);
    const projectId = (createRes.body as Envelope<{ id: string }>).data.id;
    expect(projectId).toBeTruthy();

    const info = await request(server)
      .get(`/project/getProjectInfo?id=${projectId}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(info.body.data).toMatchObject({
      name: '测试项目-e2e',
      groupName: '测试分组-e2e',
      showType: 'PRIVATE',
      status: 1,
      isJoined: true,
      canEdit: true,
    });

    const statuses: { name: string; enum: string; defaultValue: number }[] = await dataSource.query(
      'SELECT name, `enum`, `default` AS defaultValue FROM task_status WHERE project_id = ? ORDER BY sort',
      [projectId],
    );
    expect(statuses).toEqual([
      { name: '待处理', enum: 'PADDING', defaultValue: 1 },
      { name: '处理中', enum: 'PROCESSING', defaultValue: 0 },
      { name: '已完成', enum: 'DONE', defaultValue: 0 },
    ]);
    const typeCount: { n: number }[] = await dataSource.query(
      'SELECT COUNT(*) AS n FROM task_type WHERE project_id = ?',
      [projectId],
    );
    expect(Number(typeCount[0].n)).toBe(5);
    const memberRole: { role: string }[] = await dataSource.query(
      'SELECT role FROM project_user WHERE project_id = ? AND user_id = ?',
      [projectId, '100175'],
    );
    expect(memberRole[0].role).toBe('SUPER_ADMIN');

    // update project: empty description is ignored (OmitEmptyData); owner demote/promote kept
    const updateRes = await request(server)
      .post('/project/updateProject')
      .set('Cookie', cookie)
      .send({ projectId, name: '测试项目-e2e-改', description: '', ownerId: '100175' })
      .expect(200);
    expect(updateRes.body).toMatchObject({ code: 0, data: null });
    const projectRow: { name: string; description: string; owner_id: string; operator_id: string }[] =
      await dataSource.query(
        'SELECT name, description, owner_id, operator_id FROM project WHERE id = ?',
        [projectId],
      );
    expect(projectRow[0]).toMatchObject({
      name: '测试项目-e2e-改',
      description: 'desc',
      owner_id: '100175',
      operator_id: '100175',
    });

    // update group
    await request(server)
      .post('/project/updateProjectGroup')
      .set('Cookie', cookie)
      .send({ id: groupId, name: '测试分组-e2e-改' })
      .expect(200);
    const groupRow: { name: string; description: string }[] = await dataSource.query(
      'SELECT name, description FROM project_group WHERE id = ?',
      [groupId],
    );
    expect(groupRow[0]).toMatchObject({ name: '测试分组-e2e-改', description: '分组描述' });

    // group in use cannot be deleted
    const delGroup = await request(server)
      .post('/project/delProjectGroup')
      .set('Cookie', cookie)
      .send({ id: groupId })
      .expect(200);
    expect(delGroup.body).toMatchObject({ code: 50, message: '该分组下已存在项目，无法删除' });

    // project users (temp user rows so the INNER JOIN in getProjectUser resolves them)
    const now = new Date();
    await dataSource.query(
      `INSERT INTO user (id, username, nickname, password, six, status, phone, email, role, is_update, created_at, updated_at)
       VALUES ('999999', 'e2e999999', 'e2e999999', 'x', 0, 1, 13900009999, 'e2e999999@test.local', 'USER', 0, ?, ?),
              ('888888', 'e2e888888', 'e2e888888', 'x', 0, 1, 13900008888, 'e2e888888@test.local', 'USER', 0, ?, ?)`,
      [now, now, now, now],
    );
    await request(server)
      .post('/project/addProjectUserByIds')
      .set('Cookie', cookie)
      .send({ projectId, userIds: ['999999', '888888'] })
      .expect(200);
    await request(server)
      .post('/project/addProjectUserByIds')
      .set('Cookie', cookie)
      .send({ projectId, userIds: ['999999', '888888'] })
      .expect(200); // idempotent: existing ids are skipped
    const members: { user_id: string; role: string }[] = await dataSource.query(
      'SELECT user_id, role FROM project_user WHERE project_id = ? ORDER BY user_id',
      [projectId],
    );
    expect(members).toEqual([
      { user_id: '100175', role: 'SUPER_ADMIN' },
      { user_id: '888888', role: 'USER' },
      { user_id: '999999', role: 'USER' },
    ]);
    const addMsgs: { receiver_id: string; title: string; msg_type: string; content: string }[] =
      await dataSource.query(
        "SELECT receiver_id, title, msg_type, content FROM message WHERE project_id = ? AND msg_type = 'PROJECT_ADD_USER' ORDER BY receiver_id",
        [projectId],
      );
    expect(addMsgs).toHaveLength(2);
    expect(addMsgs[0]).toEqual({
      receiver_id: '888888',
      title: '你被添加到项目【测试项目-e2e-改】',
      msg_type: 'PROJECT_ADD_USER',
      content: '测试项目-e2e-改',
    });

    const userList = await request(server)
      .get(`/project/getProjectUser?projectId=${projectId}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    expect(userList.body.data.total).toBe(3);
    const ownerItem = userList.body.data.list.find((item: { userId: string }) => item.userId === '100175');
    expect(ownerItem).toMatchObject({ username: 'wktline', email: 'wktline@163.com', role: 'SUPER_ADMIN' });

    const roleRes = await request(server)
      .post('/project/updateProjectUserRole')
      .set('Cookie', cookie)
      .send({ projectId, userId: '999999', role: 'ADMIN' })
      .expect(200);
    expect(roleRes.body).toMatchObject({ code: 0, data: null });

    const badRole = await request(server)
      .post('/project/updateProjectUserRole')
      .set('Cookie', cookie)
      .send({ projectId, userId: '999999', role: 'SUPER_ADMIN' })
      .expect(200);
    expect(badRole.body).toMatchObject({ code: 51, message: 'role可写范围为USER,ADMIN' });

    const ownerRoleChange = await request(server)
      .post('/project/updateProjectUserRole')
      .set('Cookie', cookie)
      .send({ projectId, userId: '100175', role: 'USER' })
      .expect(200);
    expect(ownerRoleChange.body).toMatchObject({ code: 50, message: '当前用户为项目负责人，请刷新后重试' });

    // ProjectRoleGuard: project USER (888888, still USER role) is rejected; non-member is rejected
    const userToken = await jwt.signAsync({ uid: '888888', username: 'e2e', avatar: '', role: 'USER' });
    const userCookie = `__wkt_tk__=${userToken}`;
    const forbiddenRole = await request(server)
      .post('/project/addProjectUserByIds')
      .set('Cookie', userCookie)
      .send({ projectId, userIds: ['777777'] })
      .expect(200);
    expect(forbiddenRole.body).toMatchObject({ code: 403, message: '权限不足' });

    const outsiderToken = await jwt.signAsync({ uid: '777777', username: 'out', avatar: '', role: 'USER' });
    const outsider = await request(server)
      .post('/project/addProjectUserByIds')
      .set('Cookie', `__wkt_tk__=${outsiderToken}`)
      .send({ projectId, userIds: ['666666'] })
      .expect(200);
    expect(outsider.body).toMatchObject({ code: 403, message: '未找到对应用户权限' });

    // invites
    const inviteRes = await request(server)
      .post('/project/genInviteCode')
      .set('Cookie', cookie)
      .send({ projectId, deadline: '2030-01-01 00:00:00', maxInviteCount: 1 })
      .expect(200);
    const code = (inviteRes.body as Envelope<{ code: string }>).data.code;
    expect(code).toBeTruthy();

    const inviteInfo = await request(server)
      .get(`/project/getInviteInfo?code=${code}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(inviteInfo.body.data).toEqual({
      code,
      projectId,
      projectName: '测试项目-e2e-改',
      inviterId: '100175',
      inviterName: 'wktline',
      inviterAvatar: AVATAR,
      joinedCount: 0,
      deadline: '2030-01-01 00:00:00',
      maxInviteCount: 1,
      joined: true,
    });

    // 999999 is already a project member → 2001
    const already = await request(server)
      .post('/project/inJoinInvite')
      .set('Cookie', userCookie)
      .send({ code })
      .expect(200);
    expect(already.body).toMatchObject({ code: 2001, message: '已加入该项目' });

    // invite is full after 999999? 999999 was already member so no increment; outsider joins → count 1
    // maxInviteCount=1 and joinedCount=0 → allowed. Use a fresh user 777777.
    const outsiderCookie = `__wkt_tk__=${outsiderToken}`;
    const join = await request(server)
      .post('/project/inJoinInvite')
      .set('Cookie', outsiderCookie)
      .send({ code })
      .expect(200);
    expect(join.body).toMatchObject({ code: 0, data: null });
    const inviteRow: { joined_count: number }[] = await dataSource.query(
      'SELECT joined_count FROM project_invite WHERE id = ?',
      [code],
    );
    expect(Number(inviteRow[0].joined_count)).toBe(1);

    const full = await request(server)
      .post('/project/inJoinInvite')
      .set('Cookie', userCookie)
      .send({ code })
      .expect(200);
    expect(full.body).toMatchObject({ code: 5001, message: '该邀请链接已达到加入人数上限 1 人' });

    const inviteList = await request(server)
      .post('/project/getInviteList')
      .set('Cookie', cookie)
      .send({ projectId })
      .expect(200);
    expect((inviteList.body as Envelope<{ code: string }[]>).data).toHaveLength(1);
    expect(inviteList.body.data[0]).toEqual({
      code,
      joinedCount: 1,
      deadline: '2030-01-01 00:00:00',
      maxInviteCount: 1,
    });

    // remove user 888888 and verify removal message
    await request(server)
      .post('/project/delProjectUserByIds')
      .set('Cookie', cookie)
      .send({ projectId, userIds: ['888888'] })
      .expect(200);
    const delMsgs: { receiver_id: string; title: string; msg_type: string }[] = await dataSource.query(
      "SELECT receiver_id, title, msg_type FROM message WHERE project_id = ? AND msg_type = 'PROJECT_DEL_USER'",
      [projectId],
    );
    expect(delMsgs).toEqual([
      {
        receiver_id: '888888',
        title: '你已被移出项目【测试项目-e2e-改】',
        msg_type: 'PROJECT_DEL_USER',
      },
    ]);

    // invite delete is scoped to inviter
    await request(server)
      .post('/project/delInviteCode')
      .set('Cookie', cookie)
      .send({ code })
      .expect(200);
    const inviteAgain = await request(server)
      .post('/project/delInviteCode')
      .set('Cookie', cookie)
      .send({ code })
      .expect(200);
    expect(inviteAgain.body).toMatchObject({ code: 50, message: '未找到该邀请码' });

    // admin delete project + group
    const delProject = await request(server)
      .post('/project/delProject')
      .set('Cookie', cookie)
      .send({ projectId })
      .expect(200);
    expect(delProject.body).toMatchObject({ code: 0, data: null });
    const ruleDelete = await request(server)
      .post('/project/delProjectGroup')
      .set('Cookie', cookie)
      .send({ id: groupId })
      .expect(200);
    expect(ruleDelete.body).toMatchObject({ code: 0, data: null });
  });

  // ------------------------------- task domain -------------------------------

  const SEED_TASK_2 = 'exp5ja0d41f3vebz3zki0001nzhwympb';
  const SEED_TASK_4 = 'exp5ja0d41f4vr0nezsr002fuo7xlozq';
  const SEED_STATUS_PROCESSING = 'exp5ja0d41f3lnk1z9k500qf0y5kx0ml';
  const SEED_TYPE_DEV = 'exp5ja0d41f3lqdj22g800tyijz80jnz';

  it('GET /task/getTaskDetail returns the legacy detail shape', async () => {
    const res = await request(app.getHttpServer())
      .get(`/task/getTaskDetail?id=${SEED_TASK_2}`)
      .set('Cookie', cookie)
      .expect(200);
    const body = res.body as Envelope<Record<string, unknown>>;
    expect(body.code).toBe(0);
    expect(body.data).toMatchObject({
      id: SEED_TASK_2,
      name: '第二个任务',
      description: '<p>这是基础的任务表述</p>',
      projectId: SEED_PROJECT_ID,
      parentId: '',
      handlerId: '100175',
      statusId: SEED_STATUS_PROCESSING,
      groupId: 'exp5ja0d41f5t9xc5g8y00aul9unze1o',
      typeId: SEED_TYPE_DEV,
      priority: 'P0',
      creatorId: '100175',
      startTime: '2024-09-09',
      endTime: '',
      planHour: 0,
      laborHour: 0,
      childrenNum: 0,
      statusName: '处理中',
      statusEnum: 'PROCESSING',
      typeName: '开发',
      groupName: '第一季度 0331',
      creatorName: 'wktline',
      creatorAvatar: AVATAR,
      handlerName: 'wktline',
      handlerAvatar: AVATAR,
    });
    expect(String(body.data.createdAt)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

    const missing = await request(app.getHttpServer())
      .get('/task/getTaskDetail?id=not-exists')
      .set('Cookie', cookie)
      .expect(200);
    expect(missing.body).toMatchObject({ code: 50, message: '任务不存在' });
  });

  it('POST /task/getTaskList supports filters, sorting and pagination', async () => {
    const server = app.getHttpServer();
    const base = await request(server)
      .post('/task/getTaskList')
      .set('Cookie', cookie)
      .send({ projectId: SEED_PROJECT_ID, pageNo: 1, pageSize: 10 })
      .expect(200);
    const baseBody = base.body as Envelope<{ list: Record<string, unknown>[]; total: number }>;
    expect(baseBody.code).toBe(0);
    expect(baseBody.data.total).toBe(4);
    expect(baseBody.data.list).toHaveLength(4);

    const byKeyword = await request(server)
      .post('/task/getTaskList')
      .set('Cookie', cookie)
      .send({ projectId: SEED_PROJECT_ID, keywords: '第二个' })
      .expect(200);
    expect(byKeyword.body.data.total).toBe(1);
    expect(byKeyword.body.data.list[0].name).toBe('第二个任务');

    const byPriority = await request(server)
      .post('/task/getTaskList')
      .set('Cookie', cookie)
      .send({ projectId: SEED_PROJECT_ID, priority: 'P0' })
      .expect(200);
    expect(byPriority.body.data.total).toBe(2);

    const byCreator = await request(server)
      .post('/task/getTaskList')
      .set('Cookie', cookie)
      .send({ projectId: SEED_PROJECT_ID, creatorId: '100175' })
      .expect(200);
    expect(byCreator.body.data.total).toBe(4);

    const byActor = await request(server)
      .post('/task/getTaskList')
      .set('Cookie', cookie)
      .send({ projectId: SEED_PROJECT_ID, actorId: '100175' })
      .expect(200);
    expect(byActor.body.data.total).toBe(4);

    const sorted = await request(server)
      .post('/task/getTaskList')
      .set('Cookie', cookie)
      .send({
        projectId: SEED_PROJECT_ID,
        pageNo: 1,
        pageSize: 2,
        sortMode: { sortKey: 'created_at', mode: 'Desc' },
      })
      .expect(200);
    expect(sorted.body.data.total).toBe(4);
    expect(sorted.body.data.list).toHaveLength(2);

    const badSort = await request(server)
      .post('/task/getTaskList')
      .set('Cookie', cookie)
      .send({ projectId: SEED_PROJECT_ID, sortMode: { sortKey: 'evil;drop', mode: 'Desc' } })
      .expect(200);
    expect(badSort.body).toMatchObject({ code: 51, message: 'sortKey不合法' });

    const missingProject = await request(server)
      .post('/task/getTaskList')
      .set('Cookie', cookie)
      .send({ projectId: 'nope' })
      .expect(200);
    expect(missingProject.body).toMatchObject({ code: 50, message: '项目不存在' });
  });

  it('GET /task/getChildTaskList and /task/getIntervalTaskList', async () => {
    const server = app.getHttpServer();
    const child = await request(server)
      .get(`/task/getChildTaskList?parentId=${SEED_TASK_2}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    expect(child.body).toMatchObject({
      code: 0,
      data: { list: [], total: 0, pageNo: 1, pageSize: 10 },
    });

    const missingParent = await request(server)
      .get('/task/getChildTaskList?parentId=not-exists')
      .set('Cookie', cookie)
      .expect(200);
    expect(missingParent.body).toMatchObject({ code: 50, message: '任务不存在' });

    const interval = await request(server)
      .get(
        '/task/getIntervalTaskList?startTime=2024-09-01%2000:00:00&endTime=2024-09-30%2023:59:59',
      )
      .set('Cookie', cookie)
      .expect(200);
    const intervalBody = interval.body as Envelope<Record<string, unknown>[]>;
    expect(intervalBody.code).toBe(0);
    expect(intervalBody.data.length).toBe(4);
    expect(intervalBody.data[0]).toHaveProperty('statusName');
    expect(intervalBody.data[0]).toHaveProperty('startTime');

    const badRange = await request(server)
      .get(
        '/task/getIntervalTaskList?startTime=2024-09-30%2000:00:00&endTime=2024-09-01%2000:00:00',
      )
      .set('Cookie', cookie)
      .expect(200);
    expect(badRange.body).toMatchObject({ code: 51, message: '结束时间必须大于等于开始时间' });
  });

  it('task actor/labor/log/attachment read endpoints return seeded data', async () => {
    const server = app.getHttpServer();

    const actors = await request(server)
      .get(`/task/getTaskActor?taskId=${SEED_TASK_2}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    expect(actors.body.data.total).toBe(1);
    expect(actors.body.data.list[0]).toEqual({
      id: '100175',
      username: 'wktline',
      nickname: 'wktline',
      avatar: AVATAR,
    });

    const labor = await request(server)
      .post('/task/getLaborHourList')
      .set('Cookie', cookie)
      .send({ taskId: SEED_TASK_4, pageNo: 1, pageSize: 10 })
      .expect(200);
    const laborBody = labor.body as Envelope<{ list: Record<string, unknown>[]; total: number }>;
    expect(laborBody.code).toBe(0);
    expect(laborBody.data.total).toBe(1);
    expect(laborBody.data.list[0]).toMatchObject({
      userId: '100175',
      username: 'wktline',
      avatar: AVATAR,
      hour: 5,
      date: '2024-09-09',
      description: '测试中',
    });

    const logs = await request(server)
      .get(`/task/getTaskOperationLogList?taskId=${SEED_TASK_2}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    const logsBody = logs.body as Envelope<{ list: Record<string, unknown>[]; total: number }>;
    expect(logsBody.code).toBe(0);
    expect(logsBody.data.total).toBe(8);
    expect(logsBody.data.list).toHaveLength(8);
    expect(logsBody.data.list[0]).toHaveProperty('username');
    expect(logsBody.data.list[0]).toHaveProperty('type');
    const times = logsBody.data.list.map((item) => String(item.createdAt));
    expect([...times].sort()).toEqual(times);

    const attachments = await request(server)
      .get(`/task/getTaskAttachmentList?taskId=${SEED_TASK_4}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    expect(attachments.body).toMatchObject({
      code: 0,
      data: { list: [], total: 0, pageNo: 1, pageSize: 10 },
    });
  });

  it('task meta read endpoints return seeded groups/types/statuses/priorities', async () => {
    const server = app.getHttpServer();
    const groups = await request(server)
      .get(`/task/getTaskGroupList?projectId=${SEED_PROJECT_ID}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    expect(groups.body.data.total).toBe(1);
    expect(groups.body.data.list[0]).toMatchObject({
      groupName: '第一季度 0331',
      description: '1. xxx\n2. xxx',
    });

    const types = await request(server)
      .get(`/task/getTaskTypeList?projectId=${SEED_PROJECT_ID}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    expect(types.body.data.total).toBe(5);
    expect(types.body.data.list.map((item: { name: string }) => item.name)).toContain('需求');

    const statuses = await request(server)
      .get(`/task/getTaskStatusList?projectId=${SEED_PROJECT_ID}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    expect(statuses.body.data.total).toBe(4);
    expect(statuses.body.data.list[0]).toMatchObject({
      name: '待处理',
      enum: 'PADDING',
      sort: 1,
      default: 1,
    });

    const priorities = await request(server)
      .get('/task/getTaskPriorityList?pageNo=1&pageSize=10')
      .set('Cookie', cookie)
      .expect(200);
    expect(priorities.body.data.total).toBe(4);
    expect(priorities.body.data.list[0].id).toBe('P0');
  });

  it('task lifecycle: create/update/child/actors/labor/attachments/logs/meta', async () => {
    const server = app.getHttpServer();
    const jwt = app.get(JwtService);
    await dataSource.query(
      `INSERT IGNORE INTO user (id, username, nickname, password, six, status, phone, email, role, is_update, created_at, updated_at)
       VALUES ('999999', 'e2e999999', 'e2e999999', 'x', 0, 1, 13900009999, 'e2e999999@test.local', 'USER', 0, NOW(), NOW()),
              ('888888', 'e2e888888', 'e2e888888', 'x', 0, 1, 13900008888, 'e2e888888@test.local', 'USER', 0, NOW(), NOW())`,
    );

    // temp group + project (admin endpoints)
    const groupRes = await request(server)
      .post('/project/createProjectGroup')
      .set('Cookie', cookie)
      .send({ name: '测试分组-e2e-task', description: '任务测试分组' })
      .expect(200);
    const groupId = (groupRes.body as Envelope<{ id: string }>).data.id;
    const projectRes = await request(server)
      .post('/project/createProject')
      .set('Cookie', cookie)
      .send({ name: '测试项目-e2e-task', description: '任务测试项目', groupId })
      .expect(200);
    const projectId = (projectRes.body as Envelope<{ id: string }>).data.id;

    // meta lists inside the temp project
    const typesRes = await request(server)
      .get(`/task/getTaskTypeList?projectId=${projectId}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    const typeRows = (typesRes.body as Envelope<{ list: { id: string; name: string }[] }>).data.list;
    const typeDemand = typeRows.find((t) => t.name === '需求')!;
    const typeDev = typeRows.find((t) => t.name === '开发')!;
    const statusesRes = await request(server)
      .get(`/task/getTaskStatusList?projectId=${projectId}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    const statusRows = (
      statusesRes.body as Envelope<{ list: { id: string; name: string; enum: string }[] }>
    ).data.list;
    const statusTodo = statusRows.find((s) => s.enum === 'PADDING')!;
    const statusDone = statusRows.find((s) => s.enum === 'DONE')!;

    // create task
    const createRes = await request(server)
      .post('/task/createTask')
      .set('Cookie', cookie)
      .send({
        projectId,
        name: '测试任务-e2e',
        description: 'desc-e2e',
        typeId: typeDemand.id,
        statusId: statusTodo.id,
        priorityId: 'P1',
        startTime: '2026-01-01',
        endTime: '2026-01-10',
        planHour: 8,
        handlerId: '100175',
      })
      .expect(200);
    const taskId = (createRes.body as Envelope<{ id: string }>).data.id;
    expect(taskId).toBeTruthy();

    const taskRows: { priority: string; plan_hour: string; start_time: Date; creator_id: string }[] =
      await dataSource.query(
        'SELECT priority, plan_hour, start_time, creator_id FROM task WHERE id = ?',
        [taskId],
      );
    expect(taskRows[0].priority).toBe('P1'); // BUGFIX: priorityId is finally persisted
    expect(Number(taskRows[0].plan_hour)).toBe(8);
    expect(formatDateCell(taskRows[0].start_time)).toBe('2026-01-01');
    expect(taskRows[0].creator_id).toBe('100175');

    const createLogs: { type: string; name: string; content: string; user_id: string }[] =
      await dataSource.query('SELECT type, name, content, user_id FROM task_operation_log WHERE task_id = ?', [
        taskId,
      ]);
    expect(createLogs).toEqual([
      { type: 'DYNAMIC_TASK_CREATE', name: '创建了任务', content: '测试任务-e2e', user_id: '100175' },
    ]);
    const actorsAfterCreate: { user_id: string }[] = await dataSource.query(
      'SELECT user_id FROM task_actor WHERE task_id = ?',
      [taskId],
    );
    expect(actorsAfterCreate.map((r) => r.user_id)).toEqual(['100175']);

    const detail = await request(server)
      .get(`/task/getTaskDetail?id=${taskId}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(detail.body.data).toMatchObject({
      name: '测试任务-e2e',
      priority: 'P1',
      planHour: 8,
      startTime: '2026-01-01',
      endTime: '2026-01-10',
      typeName: '需求',
      statusName: '待处理',
      statusEnum: 'PADDING',
      handlerId: '100175',
      handlerName: 'wktline',
      creatorName: 'wktline',
      childrenNum: 0,
    });

    // child task
    const childCreate = await request(server)
      .post('/task/createTask')
      .set('Cookie', cookie)
      .send({
        projectId,
        name: '子任务-e2e',
        typeId: typeDemand.id,
        statusId: statusTodo.id,
        parentId: taskId,
      })
      .expect(200);
    const childId = (childCreate.body as Envelope<{ id: string }>).data.id;
    const children = await request(server)
      .get(`/task/getChildTaskList?parentId=${taskId}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(children.body.data.total).toBe(1);
    expect(children.body.data.list[0]).toMatchObject({ id: childId, name: '子任务-e2e', parentId: taskId });

    // update task: log/messages/handler actor/finished_time
    const updateRes = await request(server)
      .post('/task/updateTask')
      .set('Cookie', cookie)
      .send({
        id: taskId,
        projectId,
        name: '测试任务-e2e-改',
        description: 'desc2',
        priority: 'P2',
        statusId: statusDone.id,
        handlerId: '888888',
        typeId: typeDev.id,
      })
      .expect(200);
    expect(updateRes.body).toMatchObject({ code: 0, data: null });

    const afterUpdate = await request(server)
      .get(`/task/getTaskDetail?id=${taskId}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(afterUpdate.body.data).toMatchObject({
      name: '测试任务-e2e-改',
      description: 'desc2',
      priority: 'P2',
      statusName: '已完成',
      statusEnum: 'DONE',
      typeName: '开发',
      handlerId: '888888',
      handlerName: 'e2e888888',
    });
    const finished: { finished_time: Date | null }[] = await dataSource.query(
      'SELECT finished_time FROM task WHERE id = ?',
      [taskId],
    );
    expect(formatDateCell(finished[0].finished_time)).toBe(formatDateCell(new Date()));

    const actorsAfterUpdate: { user_id: string }[] = await dataSource.query(
      'SELECT user_id FROM task_actor WHERE task_id = ? ORDER BY user_id',
      [taskId],
    );
    expect(actorsAfterUpdate.map((r) => r.user_id)).toEqual(['100175', '888888']);

    const updateLogs: { type: string; name: string; content: string }[] = await dataSource.query(
      "SELECT type, name, content FROM task_operation_log WHERE task_id = ? AND type <> 'DYNAMIC_TASK_CREATE'",
      [taskId],
    );
    expect(updateLogs.length).toBe(6);
    expect(updateLogs.map((l) => l.type).sort()).toEqual(
      [
        'DYNAMIC_TASK_DESCRIPTION',
        'DYNAMIC_TASK_HANDLER',
        'DYNAMIC_TASK_NAME',
        'DYNAMIC_TASK_PRIORITY',
        'DYNAMIC_TASK_STATUS',
        'DYNAMIC_TASK_TYPE',
      ].sort(),
    );
    const nameLog = updateLogs.find((l) => l.type === 'DYNAMIC_TASK_NAME')!;
    expect(nameLog.name).toBe('更新任务标题');
    expect(nameLog.content).toBe(
      "任务标题由 [<span class='pre-text'>测试任务-e2e</span>] 变更为 <span class='last-text'>测试任务-e2e-改</span>",
    );

    const taskMessages: { title: string; msg_type: string; receiver_id: string; content: string }[] =
      await dataSource.query(
        'SELECT title, msg_type, receiver_id, content FROM message WHERE task_id = ? AND msg_type = ?',
        [taskId, 'TASK'],
      );
    // 6 changed fields × 2 actors (creator + new handler)
    expect(taskMessages.length).toBe(12);
    expect(new Set(taskMessages.map((m) => m.title)).size).toBe(6);
    expect(new Set(taskMessages.map((m) => m.title))).toEqual(
      new Set([
        '任务标题变更通知',
        '任务负责人变更通知',
        '任务状态变更通知',
        '任务优先级变更通知',
        '任务类型变更通知',
        // Legacy copy-paste title for description updates is preserved.
        '任务结束时间变更通知',
      ]),
    );

    // actors API: add (dedup) / list / delete (creator/handler protected)
    await request(server)
      .post('/task/addTaskActor')
      .set('Cookie', cookie)
      .send({ projectId, taskId, userIds: ['999999', '100175'] })
      .expect(200);
    const actorRows: { user_id: string }[] = await dataSource.query(
      'SELECT user_id FROM task_actor WHERE task_id = ? ORDER BY user_id',
      [taskId],
    );
    expect(actorRows.map((r) => r.user_id)).toEqual(['100175', '888888', '999999']);
    const addActorMsgs: { receiver_id: string; title: string }[] = await dataSource.query(
      "SELECT receiver_id, title FROM message WHERE task_id = ? AND title LIKE '你被添加到任务%'",
      [taskId],
    );
    expect(addActorMsgs).toHaveLength(2);
    expect(addActorMsgs[0].title).toBe('你被添加到任务【测试任务-e2e-改】参与人');

    const actorList = await request(server)
      .get(`/task/getTaskActor?taskId=${taskId}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    expect(actorList.body.data.total).toBe(3);

    await request(server)
      .post('/task/delTaskActor')
      .set('Cookie', cookie)
      .send({ projectId, taskId, userIds: ['999999', '100175', '888888'] })
      .expect(200);
    const actorsAfterDel: { user_id: string }[] = await dataSource.query(
      'SELECT user_id FROM task_actor WHERE task_id = ? ORDER BY user_id',
      [taskId],
    );
    // BUGFIX: creator (100175) and handler (888888) are protected from removal
    expect(actorsAfterDel.map((r) => r.user_id)).toEqual(['100175', '888888']);
    const delActorMsgs: { receiver_id: string; title: string }[] = await dataSource.query(
      "SELECT receiver_id, title FROM message WHERE task_id = ? AND title LIKE '你被移出任务%'",
      [taskId],
    );
    expect(delActorMsgs).toEqual([
      { receiver_id: '999999', title: '你被移出任务【测试任务-e2e-改】' },
    ]);

    // labor hours
    const addHour = await request(server)
      .post('/task/addLaborHour')
      .set('Cookie', cookie)
      .send({ projectId, taskId, date: '2026-01-05', hour: 2.5, description: '开发' })
      .expect(200);
    expect(addHour.body).toMatchObject({ code: 0, data: null });
    const laborList1 = await request(server)
      .post('/task/getLaborHourList')
      .set('Cookie', cookie)
      .send({ taskId })
      .expect(200);
    expect(laborList1.body.data.total).toBe(1);
    const laborId = laborList1.body.data.list[0].id;
    expect(laborList1.body.data.list[0]).toMatchObject({
      userId: '100175',
      username: 'wktline',
      hour: 2,
      date: '2026-01-05',
      description: '开发',
    });
    const laborHourAfterAdd: { labor_hour: string }[] = await dataSource.query(
      'SELECT labor_hour FROM task WHERE id = ?',
      [taskId],
    );
    expect(Number(laborHourAfterAdd[0].labor_hour)).toBe(2.5);

    await request(server)
      .post('/task/updateLaborHour')
      .set('Cookie', cookie)
      .send({ projectId, id: laborId, taskId, date: '2026-01-06', hour: 4, description: '更新' })
      .expect(200);
    const laborList2 = await request(server)
      .post('/task/getLaborHourList')
      .set('Cookie', cookie)
      .send({ taskId })
      .expect(200);
    expect(laborList2.body.data.list[0]).toMatchObject({
      id: laborId,
      hour: 4,
      date: '2026-01-06',
      description: '更新',
    });
    const laborHourAfterUpdate: { labor_hour: string }[] = await dataSource.query(
      'SELECT labor_hour FROM task WHERE id = ?',
      [taskId],
    );
    expect(Number(laborHourAfterUpdate[0].labor_hour)).toBe(4);

    // outsider (777777) is not a project member
    const outsiderToken = await jwt.signAsync({ uid: '777777', username: 'out', avatar: '', role: 'USER' });
    const outsiderLabor = await request(server)
      .post('/task/addLaborHour')
      .set('Cookie', `__wkt_tk__=${outsiderToken}`)
      .send({ projectId, taskId, date: '2026-01-07', hour: 1 })
      .expect(200);
    expect(outsiderLabor.body).toMatchObject({ code: 50, message: '非本项目成员无权更新' });

    const delHour = await request(server)
      .post('/task/delLaborHour')
      .set('Cookie', cookie)
      .send({ projectId, id: laborId, taskId })
      .expect(200);
    expect(delHour.body).toMatchObject({ code: 0, data: null });
    const laborHourAfterDel: { labor_hour: string }[] = await dataSource.query(
      'SELECT labor_hour FROM task WHERE id = ?',
      [taskId],
    );
    // BUGFIX: deletion now subtracts the hours instead of adding them back
    expect(Number(laborHourAfterDel[0].labor_hour)).toBe(0);
    const laborLogs: { name: string; content: string }[] = await dataSource.query(
      "SELECT name, content FROM task_operation_log WHERE task_id = ? AND type = 'DYNAMIC_TASK_LABOR_TIME' ORDER BY created_at, name",
      [taskId],
    );
    expect(laborLogs.map((l) => l.name).sort()).toEqual(['删除实际工时', '添加实际工时'].sort());

    // attachments (upload local first)
    const payload = Buffer.from('attachment-e2e-content');
    const upload = await request(server)
      .post('/common/upload')
      .set('Cookie', cookie)
      .attach('file', payload, 'e2e-attach.txt')
      .expect(200);
    const uploadBody = upload.body as Envelope<{ id: string; url: string }>;
    uploadedIds.push(uploadBody.data.id);
    uploadedFiles.push(
      resolve(process.cwd(), appConfig.upload.dir, 'files', uploadBody.data.url.split('/').pop()!),
    );
    const attachRes = await request(server)
      .post('/task/addTaskAttachment')
      .set('Cookie', cookie)
      .send({ projectId, taskId, resourceId: uploadBody.data.id })
      .expect(200);
    const attachmentId = (attachRes.body as Envelope<{ id: string }>).data.id;
    const attachList = await request(server)
      .get(`/task/getTaskAttachmentList?taskId=${taskId}&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    expect(attachList.body.data.total).toBe(1);
    expect(attachList.body.data.list[0]).toMatchObject({
      id: attachmentId,
      name: 'e2e-attach.txt',
      type: 'txt',
      url: uploadBody.data.url,
      size: String(payload.length),
    });
    await request(server)
      .post('/task/delTaskAttachment')
      .set('Cookie', cookie)
      .send({ projectId, id: attachmentId })
      .expect(200);
    const attachList2 = await request(server)
      .get(`/task/getTaskAttachmentList?taskId=${taskId}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(attachList2.body.data.total).toBe(0);

    // manual operation log CRUD
    await request(server)
      .post('/task/createTaskOperationLog')
      .set('Cookie', cookie)
      .send({ taskId, name: '手动日志', type: 'COMMENT', content: 'hi', desc: 'd' })
      .expect(200);
    const commentLogs = await request(server)
      .get(`/task/getTaskOperationLogList?taskId=${taskId}&type=COMMENT&pageNo=1&pageSize=10`)
      .set('Cookie', cookie)
      .expect(200);
    expect(commentLogs.body.data.total).toBe(1);
    const commentLog = commentLogs.body.data.list[0];
    expect(commentLog).toMatchObject({
      name: '手动日志',
      type: 'COMMENT',
      content: 'hi',
      desc: 'd',
      userId: '100175',
      username: 'wktline',
    });
    await request(server)
      .post('/task/delTaskOperationLog')
      .set('Cookie', cookie)
      .send({ id: commentLog.id })
      .expect(200);
    const commentLogsAfter = await request(server)
      .get(`/task/getTaskOperationLogList?taskId=${taskId}&type=COMMENT`)
      .set('Cookie', cookie)
      .expect(200);
    expect(commentLogsAfter.body.data.total).toBe(0);

    // meta CRUD: group/type/status/priority
    const taskGroupRes = await request(server)
      .post('/task/createTaskGroup')
      .set('Cookie', cookie)
      .send({ projectId, groupName: '迭代-e2e', description: '迭代描述' })
      .expect(200);
    const taskGroupId = (taskGroupRes.body as Envelope<{ id: string }>).data.id;
    const taskGroupList = await request(server)
      .get(`/task/getTaskGroupList?projectId=${projectId}&keywords=${encodeURIComponent('迭代-e2e')}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(taskGroupList.body.data.total).toBe(1);
    await request(server)
      .post('/task/updateTaskGroup')
      .set('Cookie', cookie)
      .send({ id: taskGroupId, projectId, groupName: '迭代-e2e-改' })
      .expect(200);
    const groupRow: { group_name: string; description: string }[] = await dataSource.query(
      'SELECT group_name, description FROM task_group WHERE id = ?',
      [taskGroupId],
    );
    expect(groupRow[0]).toMatchObject({ group_name: '迭代-e2e-改', description: '迭代描述' });

    const typeRes = await request(server)
      .post('/task/createTaskType')
      .set('Cookie', cookie)
      .send({ projectId, name: '自定义类型', color: '#123456' })
      .expect(200);
    const customTypeId = (typeRes.body as Envelope<{ id: string }>).data.id;
    await request(server)
      .post('/task/updateTaskType')
      .set('Cookie', cookie)
      .send({ id: customTypeId, projectId, name: '自定义类型2', color: '#654321' })
      .expect(200);
    const typeList = await request(server)
      .get(`/task/getTaskTypeList?projectId=${projectId}&keywords=${encodeURIComponent('自定义')}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(typeList.body.data.total).toBe(1);
    expect(typeList.body.data.list[0]).toMatchObject({ name: '自定义类型2', color: '#654321' });

    const statusRes = await request(server)
      .post('/task/createTaskStatus')
      .set('Cookie', cookie)
      .send({ projectId, name: '阻塞', color: '#000000', enum: 'BLOCKED' })
      .expect(200);
    const customStatusId = (statusRes.body as Envelope<{ id: string }>).data.id;
    const statusRow: { sort: number }[] = await dataSource.query(
      'SELECT sort FROM task_status WHERE id = ?',
      [customStatusId],
    );
    expect(Number(statusRow[0].sort)).toBe(4);
    await request(server)
      .post('/task/updateTaskStatus')
      .set('Cookie', cookie)
      .send({ projectId, id: customStatusId, name: '阻塞2', color: '#111111', sort: 9, enum: 'WAITING' })
      .expect(200);
    const statusRow2: { name: string; color: string; enum: string; sort: number }[] =
      await dataSource.query('SELECT name, color, `enum`, sort FROM task_status WHERE id = ?', [
        customStatusId,
      ]);
    // Note: legacy UpdateTaskStatus ignores `sort` (changed only through updateTaskStatusSort)
    expect(statusRow2[0]).toMatchObject({
      name: '阻塞2',
      color: '#111111',
      enum: 'WAITING',
      sort: 4,
    });
    await request(server)
      .post('/task/updateTaskStatusSort')
      .set('Cookie', cookie)
      .send({ projectId, sortMapList: [{ id: customStatusId, sort: 1 }] })
      .expect(200);
    const statusRow3: { sort: number }[] = await dataSource.query(
      'SELECT sort FROM task_status WHERE id = ?',
      [customStatusId],
    );
    expect(Number(statusRow3[0].sort)).toBe(1);

    // priority CRUD
    const addPriority = await request(server)
      .post('/task/addTaskPriority')
      .set('Cookie', cookie)
      .send({ id: 'P9', name: '测试优先级', color: '#999999' })
      .expect(200);
    expect(addPriority.body).toMatchObject({ code: 0, data: null });
    await request(server)
      .post('/task/updateTaskPriority')
      .set('Cookie', cookie)
      .send({ id: 'P9', name: '测试优先级2', color: '#888888' })
      .expect(200);
    const priorityRows: { name: string; color: string }[] = await dataSource.query(
      'SELECT name, color FROM task_priority WHERE id = ?',
      ['P9'],
    );
    expect(priorityRows[0]).toEqual({ name: '测试优先级2', color: '#888888' });
    const priorityList = await request(server)
      .get('/task/getTaskPriorityList?pageNo=1&pageSize=20')
      .set('Cookie', cookie)
      .expect(200);
    expect(priorityList.body.data.total).toBe(5);

    // meta records in use cannot be deleted
    const usedTask = await request(server)
      .post('/task/createTask')
      .set('Cookie', cookie)
      .send({
        projectId,
        name: '占用元数据的任务',
        typeId: customTypeId,
        statusId: customStatusId,
        groupId: taskGroupId,
        priorityId: 'P9',
      })
      .expect(200);
    const usedTaskId = (usedTask.body as Envelope<{ id: string }>).data.id;
    const delGroupUsed = await request(server)
      .post('/task/delTaskGroup')
      .set('Cookie', cookie)
      .send({ id: taskGroupId, projectId })
      .expect(200);
    expect(delGroupUsed.body).toMatchObject({ code: 50, message: '该分组下包含任务，无法删除' });
    const delTypeUsed = await request(server)
      .post('/task/delTaskType')
      .set('Cookie', cookie)
      .send({ id: customTypeId, projectId })
      .expect(200);
    expect(delTypeUsed.body).toMatchObject({ code: 50, message: '该类型已被使用，无法删除' });
    const delStatusUsed = await request(server)
      .post('/task/delTaskStatus')
      .set('Cookie', cookie)
      .send({ id: customStatusId, projectId })
      .expect(200);
    expect(delStatusUsed.body).toMatchObject({ code: 50, message: '该状态下含有任务，无法删除' });
    const delPriorityUsed = await request(server)
      .post('/task/delTaskPriority')
      .set('Cookie', cookie)
      .send({ id: 'P9' })
      .expect(200);
    expect(delPriorityUsed.body).toMatchObject({
      code: 59,
      message: '该优先级已被使用，无法删除',
    });

    // delete the tasks then the meta rows
    await request(server)
      .post('/task/delTask')
      .set('Cookie', cookie)
      .send({ id: usedTaskId, projectId })
      .expect(200);
    await request(server)
      .post('/task/delTask')
      .set('Cookie', cookie)
      .send({ id: childId, projectId })
      .expect(200);
    const delTaskRes = await request(server)
      .post('/task/delTask')
      .set('Cookie', cookie)
      .send({ id: taskId, projectId })
      .expect(200);
    expect(delTaskRes.body).toMatchObject({ code: 0, data: null });

    await request(server)
      .post('/task/delTaskGroup')
      .set('Cookie', cookie)
      .send({ id: taskGroupId, projectId })
      .expect(200);
    await request(server)
      .post('/task/delTaskType')
      .set('Cookie', cookie)
      .send({ id: customTypeId, projectId })
      .expect(200);
    await request(server)
      .post('/task/delTaskStatus')
      .set('Cookie', cookie)
      .send({ id: customStatusId, projectId })
      .expect(200);
    await request(server)
      .post('/task/delTaskPriority')
      .set('Cookie', cookie)
      .send({ id: 'P9' })
      .expect(200);
  });

  // ------------------------------ test-case domain ------------------------------

  it('test-case lifecycle, actors, locks and list/detail shapes', async () => {
    const server = app.getHttpServer();
    const jwt = app.get(JwtService);
    await dataSource.query(
      `INSERT IGNORE INTO user (id, username, nickname, password, six, status, phone, email, role, is_update, created_at, updated_at)
       VALUES ('999999', 'e2e999999', 'e2e999999', 'x', 0, 1, 13900009999, 'e2e999999@test.local', 'USER', 0, NOW(), NOW())`,
    );

    // seeded case (read-only)
    const seedDetail = await request(server)
      .get(`/test-case/getCaseDetail?id=1&projectId=${SEED_PROJECT_ID}`)
      .set('Cookie', cookie)
      .expect(200);
    const seedBody = seedDetail.body as Envelope<Record<string, unknown>>;
    expect(seedBody.code).toBe(0);
    expect(seedBody.data).toMatchObject({
      id: '1',
      name: '第一个测试用例',
      description: '',
      progress: 50,
      status: 'DRAFT',
      actorIds: ['100175'],
      creatorId: '100175',
      creatorName: 'wktline',
      creatorAvatar: AVATAR,
      editorId: '',
      editorName: '',
      editorAvatar: '',
    });
    expect(JSON.parse(String(seedBody.data.value))).toHaveProperty('data');

    const seedList = await request(server)
      .post('/test-case/getCaseList')
      .set('Cookie', cookie)
      .send({ projectId: SEED_PROJECT_ID, pageNo: 1, pageSize: 10 })
      .expect(200);
    const seedListBody = seedList.body as Envelope<{ list: Record<string, unknown>[]; total: number }>;
    expect(seedListBody.code).toBe(0);
    expect(seedListBody.data.total).toBe(1);
    expect(seedListBody.data.list[0]).toMatchObject({
      id: '1',
      name: '第一个测试用例',
      description: '',
      progress: 50,
      status: 'DRAFT',
      actorIds: ['100175'],
      creatorName: 'wktline',
    });
    expect(seedListBody.data.list[0]).not.toHaveProperty('value');
    expect(String(seedListBody.data.list[0].createdAt)).toMatch(
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/,
    );

    // temp project
    const groupRes = await request(server)
      .post('/project/createProjectGroup')
      .set('Cookie', cookie)
      .send({ name: '测试分组-e2e-tc', description: '用例测试分组' })
      .expect(200);
    const groupId = (groupRes.body as Envelope<{ id: string }>).data.id;
    const projectRes = await request(server)
      .post('/project/createProject')
      .set('Cookie', cookie)
      .send({ name: '测试项目-e2e-tc', description: '用例测试项目', groupId })
      .expect(200);
    const projectId = (projectRes.body as Envelope<{ id: string }>).data.id;

    const created = await request(server)
      .post('/test-case/createCase')
      .set('Cookie', cookie)
      .send({ projectId, name: '用例-e2e', description: '用例描述' })
      .expect(200);
    expect(created.body).toMatchObject({ code: 0, data: null });

    const rows: { id: string; creator_id: string; actor_ids: unknown; status: string; progress: number }[] =
      await dataSource.query(
        'SELECT id, creator_id, actor_ids, status, progress FROM test_case WHERE project_id = ?',
        [projectId],
      );
    expect(rows).toHaveLength(1);
    const caseId = rows[0].id;
    expect(rows[0].creator_id).toBe('100175');
    expect(rows[0].status).toBe('DRAFT');
    expect(Number(rows[0].progress)).toBe(0);
    const actorIdsRaw = Array.isArray(rows[0].actor_ids)
      ? rows[0].actor_ids
      : JSON.parse(String(rows[0].actor_ids));
    expect(actorIdsRaw).toEqual(['100175']);

    const detail = await request(server)
      .get(`/test-case/getCaseDetail?id=${caseId}&projectId=${projectId}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(detail.body.data).toMatchObject({
      id: caseId,
      name: '用例-e2e',
      description: '用例描述',
      value: '',
      progress: 0,
      status: 'DRAFT',
      creatorId: '100175',
      creatorName: 'wktline',
      actorIds: ['100175'],
      editorId: '',
      editorName: '',
    });

    // locks
    const lock = await request(server)
      .post('/test-case/addCaseLock')
      .set('Cookie', cookie)
      .send({ Id: caseId })
      .expect(200);
    expect(lock.body).toMatchObject({ code: 0, data: null });
    const lockedDetail = await request(server)
      .get(`/test-case/getCaseDetail?id=${caseId}&projectId=${projectId}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(lockedDetail.body.data).toMatchObject({
      editorId: '100175',
      editorName: 'wktline',
      editorAvatar: AVATAR,
    });

    const otherToken = await jwt.signAsync({ uid: '999999', username: 'e2e999999', avatar: '', role: 'USER' });
    const otherCookie = `__wkt_tk__=${otherToken}`;
    const lockedByOther = await request(server)
      .post('/test-case/addCaseLock')
      .set('Cookie', otherCookie)
      .send({ Id: caseId })
      .expect(200);
    expect(lockedByOther.body).toMatchObject({ code: 50, message: '当前用例正在编辑中' });

    await request(server)
      .post('/test-case/delCaseLock')
      .set('Cookie', cookie)
      .send({ Id: caseId })
      .expect(200);
    const notActorLock = await request(server)
      .post('/test-case/addCaseLock')
      .set('Cookie', otherCookie)
      .send({ Id: caseId })
      .expect(200);
    expect(notActorLock.body).toMatchObject({ code: 50, message: '无权修改' });

    // actors: add merges instead of replacing (BUGFIX)
    await request(server)
      .post('/test-case/addCaseActors')
      .set('Cookie', cookie)
      .send({ Id: caseId, projectId, actorIds: ['999999'] })
      .expect(200);
    const afterAddActors = await request(server)
      .get(`/test-case/getCaseDetail?id=${caseId}&projectId=${projectId}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(afterAddActors.body.data.actorIds).toEqual(['100175', '999999']);

    const otherLock = await request(server)
      .post('/test-case/addCaseLock')
      .set('Cookie', otherCookie)
      .send({ Id: caseId })
      .expect(200);
    expect(otherLock.body).toMatchObject({ code: 0, data: null });
    const otherDetail = await request(server)
      .get(`/test-case/getCaseDetail?id=${caseId}&projectId=${projectId}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(otherDetail.body.data).toMatchObject({
      editorId: '999999',
      editorName: 'e2e999999',
    });

    const delByOwnerWhileOtherEditing = await request(server)
      .post('/test-case/delCaseLock')
      .set('Cookie', cookie)
      .send({ Id: caseId })
      .expect(200);
    expect(delByOwnerWhileOtherEditing.body).toMatchObject({
      code: 50,
      message: '需等待他人编辑完毕',
    });
    await request(server)
      .post('/test-case/delCaseLock')
      .set('Cookie', otherCookie)
      .send({ Id: caseId })
      .expect(200);

    await request(server)
      .post('/test-case/delCaseActors')
      .set('Cookie', cookie)
      .send({ Id: caseId, projectId, actorIds: ['999999'] })
      .expect(200);
    const afterDelActors = await request(server)
      .get(`/test-case/getCaseDetail?id=${caseId}&projectId=${projectId}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(afterDelActors.body.data.actorIds).toEqual(['100175']);

    // update
    const valuePayload = JSON.stringify({ data: { text: 'x' } });
    const updated = await request(server)
      .post('/test-case/updateCase')
      .set('Cookie', cookie)
      .send({
        id: caseId,
        projectId,
        name: '用例-e2e-改',
        status: 'TESTING',
        progress: 30,
        description: '新描述',
        value: valuePayload,
      })
      .expect(200);
    expect(updated.body).toMatchObject({ code: 0, data: null });
    const updatedDetail = await request(server)
      .get(`/test-case/getCaseDetail?id=${caseId}&projectId=${projectId}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(updatedDetail.body.data).toMatchObject({
      name: '用例-e2e-改',
      status: 'TESTING',
      progress: 30,
      description: '新描述',
    });
    expect(JSON.parse(String(updatedDetail.body.data.value))).toEqual({ data: { text: 'x' } });

    // outsider is rejected before touching the case
    const outsiderToken = await jwt.signAsync({ uid: '777777', username: 'out', avatar: '', role: 'USER' });
    const outsiderUpdate = await request(server)
      .post('/test-case/updateCase')
      .set('Cookie', `__wkt_tk__=${outsiderToken}`)
      .send({ id: caseId, projectId, value: valuePayload })
      .expect(200);
    expect(outsiderUpdate.body).toMatchObject({ code: 50, message: '非本项目成员无权更新' });

    const list = await request(server)
      .post('/test-case/getCaseList')
      .set('Cookie', cookie)
      .send({ projectId, pageNo: 1, pageSize: 10 })
      .expect(200);
    expect(list.body.data.total).toBe(1);
    expect(list.body.data.list[0]).toMatchObject({
      id: caseId,
      name: '用例-e2e-改',
      description: '新描述',
      progress: 30,
      status: 'TESTING',
    });

    const deleted = await request(server)
      .post('/test-case/dekCase')
      .set('Cookie', cookie)
      .send({ Id: caseId, projectId })
      .expect(200);
    expect(deleted.body).toMatchObject({ code: 0, data: null });
    const listAfter = await request(server)
      .post('/test-case/getCaseList')
      .set('Cookie', cookie)
      .send({ projectId, pageNo: 1, pageSize: 10 })
      .expect(200);
    expect(listAfter.body.data.total).toBe(0);
  });

  it('user admin endpoints: create/update/delete placeholder and role guard', async () => {
    const server = app.getHttpServer();
    const jwt = app.get(JwtService);

    const created = await request(server)
      .post('/user/createUser')
      .set('Cookie', cookie)
      .send({
        username: 'e2ecreate',
        nickname: 'e2ecreate',
        phone: 13700001111,
        email: 'e2ecreate@test.local',
        avatar: 'https://example.com/a.png',
        role: 'USER',
        status: 0,
      })
      .expect(200);
    expect(created.body).toMatchObject({ code: 0, data: null });
    const rows: { id: string; status: number }[] = await dataSource.query(
      "SELECT id, status FROM user WHERE email = 'e2ecreate@test.local'",
    );
    expect(rows).toHaveLength(1);
    const userId = rows[0].id;
    expect(userId).toMatch(/^[a-f0-9]{32}$/);

    const updated = await request(server)
      .post('/user/updateUserInfo')
      .set('Cookie', cookie)
      .send({ id: userId, nickname: '新昵称', status: 1 })
      .expect(200);
    expect(updated.body).toEqual({
      code: 0,
      message: '更新成功',
      data: null,
      success: true,
    });
    const afterUpdate: { nickname: string; status: number }[] = await dataSource.query(
      'SELECT nickname, status FROM user WHERE id = ?',
      [userId],
    );
    expect(afterUpdate[0]).toEqual({ nickname: '新昵称', status: 1 });

    const userToken = await jwt.signAsync({ uid: '888888', username: 'u', avatar: '', role: 'USER' });
    const forbidden = await request(server)
      .post('/user/updateUserInfo')
      .set('Cookie', `__wkt_tk__=${userToken}`)
      .send({ id: userId, nickname: '不该成功' })
      .expect(200);
    expect(forbidden.body).toMatchObject({ code: 403, message: '权限不足' });

    const delPlaceholder = await request(server)
      .post('/user/delUserById')
      .set('Cookie', cookie)
      .send({ id: userId })
      .expect(200);
    expect(delPlaceholder.body).toMatchObject({ code: 50, message: '测试阶段不可删除' });
  });
});

function formatDateCell(value: Date | string | null): string {
  if (value === null) return '';
  if (typeof value === 'string') return value.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

# Wktline Server · NestJS

Wktline 项目管理平台后端。由 GoFrame v2 版本（`umlink/wktline-server`）重构为 NestJS 12，
**91 个业务接口全部保留**（原 Go API 路径与 Nest 路由逐条比对无差异），前端无需改动。

- 技术栈：NestJS 12（ESM）+ TypeORM 1.1（`mysql2`）+ MySQL 8 + `@nestjs/jwt` + class-validator + Vitest 4
- 规模：9 个模块、91 个接口路径（97 条路由条目，含 6 个兼容旧 `cmd.go` 方法的别名）、20 张表 / 177 列
- 运行端口：`9002`；前端通过 `/wkt-api` 代理访问

## 功能模块与入口

| 模块 | 目录 | 对外接口 |
|---|---|---|
| 登录/鉴权 | `src/modules/auth` | `POST /login`（JWT + `__wkt_tk__` Cookie）、`POST /auth`（占位，返回 10002） |
| 用户 | `src/modules/user` | `GET /user/getUseInfo`（原拼写保留）、`GET /user/getUserInfoById?id=`、`GET/POST /user/getUserList`、`POST /user/createUser`、`POST /user/updateUserInfo`（成功文案"更新成功"）、`POST /user/delUserById`（固定返回"测试阶段不可删除"） |
| 文件上传 | `src/modules/upload` | `POST /common/upload`（multipart 字段 `file`，上限 200MB） |
| 站内消息 | `src/modules/message` | `GET /message/getMsgList`、`POST /message/getMsgDetail`、`POST /message/readMsg`、`POST /message/getMsgUnreadCount`、`POST /message/addMsg`（58 未实现） |
| 工时面板 | `src/modules/work-panel` | `POST /work-panel/{addUser,delUser,getLaborHourLogs,getLaborHourByUserId,getUserList}` |
| 项目 | `src/modules/project` | 项目/分组/成员/邀请共 18 个（`/project/*`）；概览 7 个（`/project/overview/{getStatistics,getTaskStatusStat,getTaskTypeStat,getUserLaborHourStat,getUserTaskCountStat,getUserTaskStatusStat,getUserTaskTypeStat}`） |
| 任务 | `src/modules/task` | 37 个：任务 7、参与人 3、附件 3、工时 4、操作日志 3、任务分组 4、类型 4、状态 5、优先级 4 |
| 测试用例 | `src/modules/test-case` | 9 个（`/test-case/*`，保留路径 `dekCase`） |
| 连通性 | `src/modules/test` | `GET /test`（原逻辑即返回 58） |

权限体系：JWT（header `Token` → query `Token` → cookie `__wkt_tk__`，HS256，30 天）；`@Roles` 控制系统管理员接口；
`ProjectRoleGuard` 复刻 `AuthProject`（项目内非 `USER` 角色或系统管理员可操作项目级配置）；任务/用例类写操作复刻 `CheckUpdateForProjectUserAuth`。

## 目录结构

```
src/
  main.ts                 NestFactory、CORS、JSON/urlencoded 200MB、静态托管 /upload/
  app.module.ts           ConfigModule、TypeOrmModule、JwtModule、全局 Filter/Interceptor/Guard/Pipe
  config/configuration.ts 读取 config/config.yaml（可用 WKT_CONFIG 覆盖路径）
  common/                 errors/biz.exception.ts、filters/all-exceptions.filter.ts、interceptors/transform.interceptor.ts、
                          guards/{jwt-auth,roles,project-role}.guard.ts、utils/{serializer,ids,project-auth}.ts
  database/entities.ts    20 张表的 TypeORM 实体（由 DDL 生成；synchronize:false）
  modules/                上表 9 个领域模块
test/app.e2e-spec.ts      28 个端到端用例（真实 MySQL）
BUGFIX.md / DEVIATIONS.md 修复项与差异说明
```

## 快速开始

要求：Node.js ≥ 22（实测 v22.23.4）、npm 11+、MySQL 8（实测 8.0.12）。

```bash
# 1. 建库并导入表结构+初始数据（dump 不随仓库提供）
#    CREATE DATABASE wktline DEFAULT CHARACTER SET utf8mb4;
#    示例导出文件：wktline-table-data-structure.sql（20 张表）

# 2. 配置：复制示例并填入自己的库
cp config/config.example.yaml config/config.yaml

# 3. 安装、构建、启动
npm install
npm run build
npm run start:prod          # node dist/main.js，监听 0.0.0.0:9002
# 开发：npm run start:dev
```

`config/config.yaml` 关键项：

| 配置 | 默认 | 说明 |
|---|---|---|
| `server.address` | `:9002` | 监听地址 |
| `server.clientMaxBodySize` | `200MB` | 上传文件大小上限（解析为字节传给 multer） |
| `database.{host,port,username,password,database}` | `127.0.0.1:3306 root/root wktline` | MySQL |
| `jwtConfig.*` | `__wkt_tk__` / `Token` / `wkt` / 30 天 | Cookie 名、Token 名、前缀、有效期 |
| `upload.baseUrl` | `/wkt-api` | 返回 URL 的浏览器前缀（`/wkt-api/upload/<md5>.<ext>`） |
| `upload.dir` | `./upload` | `files/` 对外静态托管，`tmp/` 为上传临时目录 |

### 默认账号

前端登录页输入 **`wktline / 123456`**。前端提交前会做 `MD5(password + 'zfl')`，
后端按收到的值直接比对数据库 `user.password`（当前库值为 `36ec880a9c3104fff593ed09ae8d2649`）。
因此直接用 curl/Postman 调 `/login` 时应传这个哈希值，而不是明文 `123456`。

## 接口约定

- 成功：`{"code":0,"message":"success","data":...,"success":true}`（`/user/updateUserInfo` 的 message 为 `"更新成功"`）
- 失败：HTTP 仍 200，`{"code":...,"message":"...","data":null,"success":false}`
  常用码：`50` 通用业务失败、`51` 校验失败、`53` 用户名或密码错误/非法参数、`58` 未实现、`59` 不支持，以及业务码 `5001`（邀请码非法/满员）、`2001`（已加入项目）、`10002`（用户不存在）
- 时间输出：`timestamp/datetime` → 本地时区 `YYYY-MM-DD HH:mm:ss`；`date` 列 → `YYYY-MM-DD`（如任务 `startTime/endTime`、工时 `date`）
- 分页参数与响应：`pageNo`（默认 1）、`pageSize`（默认 10，工时面板 20）；响应 `{list,pageNo,pageSize,total}`（个别接口为数组）
- 文件上传：`upload/tmp` 收文 → 计算 MD5 → 按 `resource.hash` 去重（命中直接返回旧记录）→ 未命中 `rename` 到 `upload/files/<md5>.<ext>` → `resource.url = <baseUrl>/upload/<md5>.<ext>`、`bucket_hash = md5`
- 静态目录：`upload/files` 挂载到 `/upload/`，`upload/tmp` 不对外
- 原 Go 接口中的 6 个方法不一致处同时提供别名：
  `GET /project/getProjectList`、`GET /project/getInviteList`、`GET /task/addTaskPriority`、`GET /task/updateTaskPriority`、`GET /task/delTaskPriority`、`POST /user/getUserList`

## 验证与测试

```bash
npm run build        # nest build
npm run test:e2e     # vitest，28 个用例，连真实 MySQL（会创建并清理测试数据，保留种子数据）
npm run lint         # oxlint：0 error / 19 warning(no-base-to-string)
```

28 个 e2e 覆盖：启动与建连、`/test`、登录失败 53/成功+Cookie、401、用户信息/按 id/列表筛选、本地上传去重与静态访问、
消息列表/未读数/详情/已读/权限、工时面板 3 接口、项目详情/列表/概览统计/项目-分组-成员-邀请全流程（含枚举角色与越权 403）、
任务详情/列表筛选排序分页/子任务/区间/参与者/工时/附件/日志/CRUD 与元数据（分组/类型/状态/优先级）保护、
测试用例全流程（锁/参与者/更新/删除）、用户管理接口与角色守卫。

## 已知差异

- 相对 Go 版修复的 18 类问题见 [BUGFIX.md](./BUGFIX.md)（如 `priorityId` 丢失、删工时不减反加、`getCaseList` 分页参数错位、`addCaseActors` 覆盖原参与者、`sortKey` 注入等）
- 有意保留的旧行为与差异见 [DEVIATIONS.md](./DEVIATIONS.md)（如 `childrenNum` 恒 0、硬删不级联、消息标题沿用旧文案、本地存储替代七牛、移除 gcache/Redis 死代码等）
- 原 GoFrame 自动生成的 `/swagger` 与 `/api.json` **未迁移**（前端 `yarn genapi` 依赖 `/api.json`，当前不可用）
- 未做新旧服务实时 A/B diff（本机无 Go 环境）；一致性依据为逐行对照 Go 源码 + 28 个 e2e

## 来源与致谢

原始项目：[umlink/wktline-server](https://github.com/umlink/wktline-server)（GoFrame）及配套 [umlink/wktline-client](https://github.com/umlink/wktline-client)。
本项目为 NestJS 重构版本，原项目版权归原作者所有；原仓库未附 LICENSE，公开前请确认授权。

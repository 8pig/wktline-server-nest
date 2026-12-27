# BUGFIX —— 相对 GoFrame 旧实现的修正清单

每条都在源码中带有 `BUGFIX` 注释。

| # | 位置 | 旧行为 | 现行为 |
|---|------|--------|--------|
| 1 | `database/entities.ts` (`Resource`) | DDL 只有 `UNIQUE KEY id`，无 PRIMARY KEY | TypeORM 要求主键，标 `@PrimaryColumn` |
| 2 | `message.message.service.ts` | `getMsgList` 按 `m.type` 过滤，该列不存在（真实列 `msg_type`） | 改为 `m.msg_type` |
| 3 | `project-overview.service.ts` | `getUserTaskStatusStat` 查询不存在的 `u.userName` | 改为 `u.username AS userName` |
| 4 | `task-meta.service.ts` | `getTaskTypeList` 关键词过滤不存在的 `group_name`；且命中缓存时忽略分页 | 改按 `name LIKE`；不缓存 |
| 5 | `task.service.ts` | `getTaskList` 丢弃了 `creatorId`/`actorId` 过滤条件；`sortKey` 直接拼进 `ORDER BY`（注入风险）；两个 goroutine 共享 `err` | 两个过滤生效；`sortKey` 白名单；串行查询 |
| 6 | `task.service.ts` | `updateTask` 更新后异步生成日志，并发读写 `err`，失败被吞 | 同步顺序生成（失败仅告警，不影响更新成功） |
| 7 | `project.service.ts` | `updateProject` 未传 `ownerId` 时对 `*in.OwnerId` 解引用 panic | `ownerId` 缺省时跳过负责人变更，其余字段照常更新 |
| 8 | `user.service.ts` / `auth.controller.ts` | 用户不存在时解引用 nil 指针（`/auth` 为占位） | 返回 `10002 用户不存在`；`/auth` 占位同样返回 10002 |
| 9 | `task.service.ts` | `createTask` 的 `priorityId` 没有对应列，静默丢失（恒为 P3） | 写入 `priority`（也兼容旧请求字段名） |
| 10 | `task-labor-hour.service.ts` | 删除工时时 `Decrement("labor_hour", -hour)`，实际是**增加**工时 | 正确减去工时 |
| 11 | `task-labor-hour.service.ts` | 添加工时的 3 个 goroutine 共享 `err`（竞争） | 同一事务串行执行 |
| 12 | `task-actor.service.ts` | `delTaskActor` 过滤创建者/执行者只为发消息，删除时用的是未过滤列表 | 删除也使用过滤后的列表（创建者/执行者受保护） |
| 13 | `test-case.service.ts` | `createCase` 未写 NOT NULL 的 `creator_id`/`actor_ids`（严格模式下必失败） | 写入创建人、`actor_ids=[创建人]`、`status=DRAFT` |
| 14 | `test-case.service.ts` | `addCaseActors` 把 `actor_ids` 覆盖成“仅新增的人” | 合并保留已有参与人 |
| 15 | `test-case.controller`(旧) → `test-case.service.ts` | `getCaseList` 把 `pageSize` 误传为 `pageNo`；列表/详情 SQL 漏选 `description` | 正确分页；返回真实 `description` |
| 16 | `upload` | 先上传七牛再查 MD5 去重；后缀未过滤路径字符；中文文件名乱码 | 先 MD5 去重再落盘；后缀清理；按 UTF-8 还原中文文件名 |
| 17 | 路由绑定 | `cmd.go` 与 OpenAPI/前端的方法多处不一致 | 以**前端/OpenAPI 为准**，同时为旧 `cmd.go` 方法保留别名（见 DEVIATIONS） |
| 18 | 全局 | `gcache` 1 小时进程缓存无失效（用户/项目/类型/状态/优先级读到旧数据）；Redis 只有一处只读死代码 | 去掉所有进程内缓存；去掉 Redis 读取 |

## 有意保留的旧“怪癖”（未改）

- `GET /test`、`POST /message/addMsg` 仍返回 `58 Not Implemented`（旧 handler 本身未实现）。
- `POST /project/delProject`、`POST /task/delTask`、`POST /test-case/dekCase` 只硬删主表，不级联子表（与原逻辑一致）。
- `POST /user/delUserById` 固定返回 `50 测试阶段不可删除`。
- `POST /project/updateProject` 项目不存在时静默成功（事务空提交）；`OmitEmptyData` 语义保留：空字符串/0 不覆盖列。
- `OmitEmptyData` 也导致无法用空字符串清空字段（如任务描述、项目描述）——保持旧行为。
- 邀请码 `max_invite_count` 为空时按 0 处理，导致 `joinedCount >= 0` 直接提示达到上限——保持旧行为。
- `POST /project/invite`：`maxInviteCount` 为 0 时按 NULL 写入，再读为 0。
- 任务更新时，描述变更生成的站内消息标题仍是 **“任务结束时间变更通知”**（旧代码复制粘贴错误，保持契约）。
- 任务详情/列表的 `childrenNum` 恒为 0（旧 service 从未计算，前端未使用）。
- 面板接口 `getLaborHourLogs` 接受 `startTime/endTime` 但不参与过滤（旧实现未把时间传给查询）。
- 概览统计的 `overTimeDoneCount/overTimeNoDoneCount` 忽略日期与分组过滤；`groupCount` 在传 `groupId` 时为 1。
- 概览接口 `getUserLaborHourStat` / `getUserTaskCountStat` 返回字段名是中文 `工时` / `任务数`（前端图表直接按此取值）。
- `getCaseDetail` 传入不存在的 id 时返回全零对象（旧代码不报错）。

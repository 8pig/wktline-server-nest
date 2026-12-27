# DEVIATIONS —— 与旧实现的差异说明

均为实现层面差异，**前端调用契约（路径、字段名、响应包裹、主要错误码/文案）保持不变**。

## 1. 路由方法兼容

旧 `cmd.go` 手动绑定与 OpenAPI/前端生成的方法不一致，本实现以前端/OpenAPI 为准，并为旧方法提供别名：

| 路径 | 前端/OpenAPI | 旧 cmd.go | 现支持 |
|---|---|---|---|
| `/project/getProjectList` | POST | GET | GET + POST |
| `/project/getInviteList` | POST | GET | GET + POST |
| `/task/addTaskPriority` | POST | GET | GET + POST |
| `/task/updateTaskPriority` | POST | GET | GET + POST |
| `/task/delTaskPriority` | POST | GET | GET + POST |
| `/user/getUserList` | GET | POST | GET + POST |
| `/project/genInviteCode`、`/project/delInviteCode` | POST | GET（`AuthProject` 组） | 仅 POST（与前端/OpenAPI 一致） |

## 2. 认证与鉴权

- JWT 由 `gf-jwt` 改为 `@nestjs/jwt`，密钥、`HS256`、30 天有效期、claims（`uid/username/avatar/role`）与旧版一致；Token 读取顺序 `header Token` → `query Token` → `cookie __wkt_tk__` 不变。
- 新签发的 token claims 中 `uid` 为字符串（旧为 int64），旧 token 是否可用取决于签名/claims，建议重新登录。
- 401/403 响应体统一为完整包裹 `{ code, message, data: null, success: false }`；旧 `gf-jwt` 的 Unauthorized 分支只输出 `{code,message}`。HTTP 状态恒 200（与旧业务错误一致）。
- `AuthProject` 的 projectId 来源扩展为 `body.projectId` 或 `query.projectId`（旧 `GetForm` 对 JSON body 可能取不到而跳过校验）。`projectId` 缺省时仍按旧行为放行。
- 旧 `AuthProject` 在部分分支可能调用两次 `Middleware.Next()`；现只执行一次。

## 3. 参数校验与错误码

- 校验实现由 GoFrame `v` tag 改为 class-validator；仅在旧代码定义了自定义文案的地方保留相同文案（如 `项目id不能为空`、`开始时间格式错误 YYYY-MM-DD` 等）。
- 其余默认校验文案为 class-validator 英文/中文消息，与 GoFrame 默认文案不完全逐字相同；错误码统一 `51`。
- 同一字段多条规则时只返回第一条消息（与旧 gvalid 单字段单提示接近）。
- 部分 `Update*Req` 的必填约束按实际可调用性放宽（如 `UpdateTestCaseReq.value` 改为可选）。
- JSON 字段解析：`test_case.value` 仍以 JSON 字符串返回（经 `JSON.stringify`），但内部存储为对象，空白格式与 MySQL 原始文本可能不同（语义等价）。

## 4. 时间/数值格式

- 所有响应经统一序列化：`timestamp/datetime` → 本地时区 `YYYY-MM-DD HH:mm:ss`；`date` → `YYYY-MM-DD`（沿用前端的 `dayjs(startTime, 'YYYY-MM-DD')` 预期）。
- 登录 `expire` 为 ISO 字符串（旧 `time.Time` 为 RFC3339），前端仅作字符串展示/存储。
- 概览 `getStatistics` 的 `laborHour/planHour` 不再被 `gconv.Int` 截断为整数；`getUserLaborHourStat` 不再整除小时（数值更准确，前端图表仍接收 number）。
- `getTaskDetail`/`getTaskList` 的 `planHour/laborHour` 仍按旧 DTO 定义为整数（截断小数）。
- decimal 列由 TypeORM transformer 转为 `number`；bigint 列读取为字符串（旧 Go int64 在 DTO 中本来也输出为字符串字段）。

## 5. 上传

- 七牛云改本地存储：`upload.dir` 下 `files/` 对外静态托管于 `/upload/`，`tmp/` 不对外；返回 URL 前缀由 `upload.baseUrl` 控制（默认 `/wkt-api`，与前端代理前缀一致）。
- 数据库 `resource.bucket_hash` 写入 MD5（旧为七牛 etag）；`resource.hash` 仍为 MD5，去重逻辑不变。
- 旧七牛资源记录与 URL 不动；不删除磁盘文件（与旧版不删七牛文件一致）。
- 已存在的七牛链接继续可访问（取决于原 CDN）。

## 6. 缓存 / 异步任务

- 旧 `gcache`（用户信息/项目详情/任务类型/状态/优先级，1 小时）全部移除，读库实时数据；因此数据更新后立即可见，不再有旧缓存导致的陈旧读取。
- 旧异步 goroutine 生产站内消息/操作日志的地方改为**请求内同步**完成：`addProjectUserByIds`、`delProjectUserByIds`、`addTaskActor`、`delTaskActor`，以及任务更新的日志/消息生成。调用返回时数据已落库。

## 7. 其他

- 旧 `GET /test/testConnect` 等不存在于运行路由，仅 `GET /test`（返回 58）。
- 旧 `POST /user/updateUserInfo` 成功返回 `{code:0,message:"更新成功",data:null,success:true}`，已精确复刻。
- 旧 `POST /user/createUser` 生成的 id 为 GoFrame guid（32 位），新实现为 32 位 hex，长度/类型一致。
- 旧 `POST /test-case/addCaseActors` 的 `actor_ids` 覆盖缺陷已修（见 BUGFIX）。
- 没有实现 Swagger `/swagger` 与 `/api.json`（旧 GoFrame 自动生成文档）；如需可在 Nest 引入 `@nestjs/swagger`。
- `hack/config.yaml`、GoFrame 生成代码、`resource/` 等 GoFrame 工具链内容不再需要。

# 艾孚光电科技有限公司管理系统

第一阶段后端。当前包含 Docker 化 FastAPI 工程底座、最小用户认证、合同与产品明细人工录入、鉴权附件存储，以及合同确认后的订单快照生成。

## 技术栈

- Python 3.12、FastAPI、SQLAlchemy 2.x、Pydantic Settings
- PostgreSQL 17、Alembic、Pytest
- Docker、Docker Compose

## 前置依赖

本机仅需安装 Docker（包含 Docker Compose 插件）。服务器建议使用受支持的 Linux 发行版和最新稳定版 Docker Engine。

## 首次启动

```bash
cp .env.example .env
# 仅供本地开发；部署前必须替换密码和密钥
docker compose -f compose.yaml -f compose.dev.yaml up -d --build
docker compose -f compose.yaml -f compose.dev.yaml ps -a
curl http://localhost:8000/api/v1/health
curl http://localhost:8000/api/v1/health/db
```

启动顺序由 Compose 健康条件保证：`db` 健康后运行 `migrate`，迁移成功退出后才启动 `backend`。开发覆盖配置会挂载本地源码、启用热更新，并将 PostgreSQL 映射到本机 `5432`；基础 `compose.yaml` 不公开数据库端口。

API 地址：

- `GET /`：应用状态和当前环境
- `GET /api/v1/health`：API 进程健康状态
- `GET /api/v1/health/db`：实际执行 `SELECT 1`
- `GET /docs`：开发环境接口文档

## 用户、认证与数据范围

当前只有两类用户：

- `system_admin`：可以查看和操作全部合同与订单，可删除草稿，可确认合同，可取消已确认合同。
- `employee`：只能查看和操作自己创建的合同、附件及对应订单；不能取消已确认合同。

数据范围由后端在每个接口中强制执行。本阶段没有 `permissions`、`user_permissions` 或可视化权限配置，也不提供员工自定义数据范围。后续可在 `app/modules/auth` 的认证依赖之上增加独立的权限策略层，无需改变现有用户表和业务 API。

登录使用 Argon2id 密码哈希和 JWT Access Token。Token 包含用户 ID、类型、签发/过期时间和 `jti`，受保护请求每次都会查询数据库并检查账号状态。已停用用户持有未过期 Token 也无法继续访问。本阶段没有 Refresh Token 或服务端会话；退出登录由客户端删除 Access Token。

## 初始化用户

先在本地 `.env` 或部署平台的秘密变量中填写 `INITIAL_ADMIN_*` 和 `INITIAL_EMPLOYEE_*`，密码至少 12 位并满足强度要求。不要使用 `.env.example` 中的占位值。

```bash
make bootstrap-users

# 等价命令
docker compose -f compose.yaml -f compose.dev.yaml run --rm backend \
  python -m app.scripts.bootstrap_users
```

脚本是幂等的：用户存在时跳过，不会重置密码，输出仅包含创建/跳过状态和规范化后的用户名。应用启动和 Alembic 迁移都不会自动创建用户。

## 认证示例

```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"employee","password":"<your-password>"}'

curl http://localhost:8000/api/v1/auth/me \
  -H 'Authorization: Bearer <access-token>'

curl -X POST http://localhost:8000/api/v1/auth/change-password \
  -H 'Authorization: Bearer <access-token>' \
  -H 'Content-Type: application/json' \
  -d '{"current_password":"<current-password>","new_password":"<new-strong-password>"}'
```

## 合同录入与订单生成

创建合同草稿：

```bash
curl -X POST http://localhost:8000/api/v1/contracts \
  -H 'Authorization: Bearer <access-token>' \
  -H 'Content-Type: application/json' \
  -d '{
    "contract_number":"EF-EXAMPLE-001",
    "customer_name":"示例客户",
    "signing_status":"double_signed",
    "payment_method":"monthly_30",
    "contract_total":"300.00"
  }'
```

添加产品明细：

```bash
curl -X POST http://localhost:8000/api/v1/contracts/<contract-id>/items \
  -H 'Authorization: Bearer <access-token>' \
  -H 'Content-Type: application/json' \
  -d '{
    "product_name":"示例光电产品",
    "model":"EF-100",
    "specification":"示例规格",
    "quantity":"2.000",
    "untaxed_unit_price":"60.00",
    "taxed_unit_price":"75.00",
    "line_total":"150.00",
    "sort_order":1
  }'
```

上传附件：

```bash
curl -X POST http://localhost:8000/api/v1/contracts/<contract-id>/attachments \
  -H 'Authorization: Bearer <access-token>' \
  -F 'attachment_type=contract_original' \
  -F 'file=@/path/to/example-contract.pdf;type=application/pdf'
```

合同详情返回 `items_total`、`contract_total` 和 `amount_mismatch`。草稿允许两者不一致；确认时如果金额不一致，必须显式确认差异：

```bash
curl -X POST http://localhost:8000/api/v1/contracts/<contract-id>/confirm \
  -H 'Authorization: Bearer <access-token>' \
  -H 'Content-Type: application/json' \
  -d '{"acknowledge_amount_mismatch":true}'
```

金额一致时可传 `false`。确认操作在一个数据库事务中把合同改为 `confirmed`，生成唯一订单，并把当时的全部产品明细复制为订单快照。订单只读，不提供手工新增、修改或删除接口。

合同状态规则：

- `draft`：可修改基本信息，管理明细和附件，也可物理删除。
- `confirmed`：基本信息和明细不可编辑，不可重复确认或物理删除；员工不能删除附件。
- `cancelled`：只读并保留历史，对应订单同步变为 `cancelled`。只有系统管理员可取消已确认合同。

## 业务 API

- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/change-password`
- `POST/GET /api/v1/contracts`
- `GET/PATCH/DELETE /api/v1/contracts/{contract_id}`
- `POST /api/v1/contracts/{contract_id}/confirm`
- `POST /api/v1/contracts/{contract_id}/cancel`
- `POST/PATCH/DELETE /api/v1/contracts/{contract_id}/items[/{item_id}]`
- `POST /api/v1/contracts/{contract_id}/attachments`
- `GET /api/v1/contracts/{contract_id}/attachments/{attachment_id}/download`
- `DELETE /api/v1/contracts/{contract_id}/attachments/{attachment_id}`
- `GET /api/v1/orders`
- `GET /api/v1/orders/{order_id}`

合同列表支持分页、编号/客户搜索、状态、签署状态、付款方式、创建时间和排序；订单列表支持分页、编号/客户搜索及状态筛选。准确请求参数以 `/docs` 为准。

## 附件存储与备份

当前附件使用 `LocalStorage` 封装的本地文件存储，容器内根目录默认为 `/app/uploads`，由 `contract_uploads_data` 命名卷持久化。支持 PDF、JPG/JPEG 和 PNG，会同时校验扩展名、MIME 和文件头，使用 UUID 磁盘文件名并保存 SHA-256。文件不通过静态路径公开，下载必须经过认证和数据范围检查。

数据库备份和附件卷必须作为同一恢复点管理。在停止写入或完成应用级一致性控制后，可备份命名卷：

```bash
docker run --rm \
  -v ef-management_contract_uploads_data:/source:ro \
  -v "$PWD":/backup \
  alpine tar czf /backup/contract-uploads.tar.gz -C /source .
```

卷名会随 Compose 项目名变化，先用 `docker volume ls` 确认实际名称。`docker compose down` 不会删除卷；不要在未备份时执行 `down -v`。未来替换 MinIO 时只需实现同等的 storage service 接口。

## 环境变量

复制 `.env.example` 为 `.env` 后按环境修改。应用支持：

- 应用：`APP_NAME`、`APP_ENV`、`APP_DEBUG`、`APP_HOST`、`APP_PORT`、`APP_SECRET_KEY`、`API_V1_PREFIX`、`DOCS_ENABLED`、`ACCESS_TOKEN_EXPIRE_MINUTES`
- 初始用户：`INITIAL_ADMIN_USERNAME`、`INITIAL_ADMIN_NAME`、`INITIAL_ADMIN_PASSWORD`、`INITIAL_EMPLOYEE_USERNAME`、`INITIAL_EMPLOYEE_NAME`、`INITIAL_EMPLOYEE_PASSWORD`
- 附件：`UPLOAD_DIR`、`MAX_UPLOAD_SIZE_MB`
- 数据库：`POSTGRES_HOST`、`POSTGRES_PORT`、`POSTGRES_HOST_PORT`、`POSTGRES_DB`、`POSTGRES_USER`、`POSTGRES_PASSWORD`、`DATABASE_URL`

`APP_ENV` 仅允许 `development`、`testing`、`production`。`DATABASE_URL` 非空时优先使用，否则由数据库连接所需的 `POSTGRES_*` 拼接。`POSTGRES_HOST_PORT` 只控制开发环境映射到宿主机的端口，不参与容器内数据库连接。生产环境禁止 debug，且缺失 `APP_SECRET_KEY`、使用示例密钥或示例数据库密码时会拒绝启动。生产环境默认关闭文档，可通过 `DOCS_ENABLED=true` 明确开启。

`.env` 和 `.env.production` 均被 Git 忽略。服务器使用生产文件时，同时让 Compose 用它做变量插值并让服务加载它：

```bash
APP_ENV_FILE=.env.production \
  docker compose --env-file .env.production -f compose.yaml up -d --build
```

不使用文件时，可由部署平台直接向容器注入同名环境变量，或在服务器专用 Compose 覆盖文件的 `environment` 中引用服务器环境变量。不要把密钥写入镜像、Compose 文件、日志或版本库。

## 日常命令

```bash
make up                 # 构建并启动开发环境
make down               # 停止服务，保留数据库卷
make build              # 构建镜像
make logs               # 持续查看日志
make ps                 # 查看全部容器（包括已退出的 migrate）
make shell              # 进入运行中的 backend
make test               # 在一次性容器中运行测试
make migrate            # 升级到最新迁移
make bootstrap-users    # 幂等初始化管理员和员工
make migration name="add column"
make clean              # 停止并移除本项目构建镜像，保留数据库卷
```

也可以直接运行：

```bash
docker compose -f compose.yaml -f compose.dev.yaml logs -f
docker compose -f compose.yaml -f compose.dev.yaml down
docker compose -f compose.yaml -f compose.dev.yaml run --rm backend pytest
```

测试通过 FastAPI 依赖覆盖使用独立 SQLite 内存数据库和临时上传目录，通过真实 API 覆盖认证、数据范围、合同、附件和订单流程，不连接开发或生产数据库。

## 数据库迁移

应用启动时不会调用 `create_all`。所有结构变更必须由 Alembic 管理：

```bash
# 在 backend 容器内或 backend 目录的 Python 环境中
alembic upgrade head
alembic current
alembic downgrade -1
alembic revision --autogenerate -m "message"
```

创建自动迁移前先导入新模型，使其注册到 `Base.metadata`。生成后必须人工审阅 upgrade/downgrade，再执行升级。`20260729_0001` 创建 `system_metadata`；`20260730_0002` 创建用户、合同、附件和订单表。

## 当前明确不包含

本阶段不包含 OCR、生产管理、原材料领用、成品入库、发货、退货与补货、开票、收款、逾期提醒、采购、前端、Nginx、Redis、Celery 或 MinIO，也没有完整的细粒度权限系统。

## Linux 部署

1. 安装 Docker Engine 和 Compose 插件，拉取代码并切换到已审核版本。
2. 创建权限受限的 `.env.production`，设置 `APP_ENV=production`、`APP_DEBUG=false`、强随机密钥和数据库密码；不要使用示例值。
3. 可从 `compose.yaml` 派生服务器覆盖文件来配置 TLS 入口、镜像仓库和备份策略。数据库端口保持不公开。
4. 执行 `APP_ENV_FILE=.env.production docker compose --env-file .env.production -f compose.yaml up -d --build`，再检查 `docker compose -f compose.yaml ps -a` 和健康接口。

容器使用非 root 用户运行，入口脚本通过 `exec` 启动 Uvicorn，使 SIGTERM 直接传递给服务器并优雅退出。这里选择 Uvicorn 而非 FastAPI CLI，以减少生产镜像中的命令封装层，行为与建议启动方式等价。

## PostgreSQL 备份与恢复

备份文件应放在受控目录并加密保存：

```bash
docker compose -f compose.yaml exec -T db sh -c \
  'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > ef-management.dump

docker compose -f compose.yaml exec -T db sh -c \
  'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' \
  < ef-management.dump
```

执行恢复前先验证目标环境与备份文件，并安排停机窗口。删除数据库卷不是日常清理或备份方式。

## 常见问题

- Compose 报 `.env` 不存在：先执行 `cp .env.example .env`。
- 端口占用：修改 `.env` 中 `APP_PORT`（例如 `8001`）；开发数据库端口冲突时修改 `POSTGRES_HOST_PORT`（例如 `5433`），并使用修改后的应用端口访问 API。不要为解决宿主机端口冲突修改容器内连接使用的 `POSTGRES_PORT=5432`。
- `migrate` 退出非零：运行 `docker compose -f compose.yaml -f compose.dev.yaml logs migrate db`，先处理连接或迁移错误；backend 不会在迁移失败时启动。
- 数据库不健康：检查 `db` 日志、凭据与卷权限；`/health/db` 会返回 503，不会暴露连接字符串。
- 修改已有 PostgreSQL 凭据后仍认证失败：命名卷中的数据库已初始化。应恢复原凭据或经过备份后明确重建卷，不能仅修改 `.env`。
- 配置加载失败：错误会指出字段或约束；不要把完整 `.env` 粘贴到日志或工单。

## 项目结构

```text
.
├── backend/
│   ├── app/{api,core,db,modules,scripts}/
│   ├── alembic/versions/
│   ├── tests/
│   ├── Dockerfile
│   ├── alembic.ini
│   └── entrypoint.sh
├── compose.yaml
├── compose.dev.yaml
├── Makefile
├── .env.example
└── PR_BODY.md
```

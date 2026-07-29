# 艾孚光电科技有限公司管理系统

第一阶段后端工程底座。当前仅包含可部署的 API、数据库、迁移、日志、异常处理和测试基础设施，不包含合同、订单、生产、仓储、发货、财务、OCR 或前端业务。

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

## 环境变量

复制 `.env.example` 为 `.env` 后按环境修改。应用支持：

- 应用：`APP_NAME`、`APP_ENV`、`APP_DEBUG`、`APP_HOST`、`APP_PORT`、`APP_SECRET_KEY`、`API_V1_PREFIX`、`DOCS_ENABLED`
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
make migration name="add column"
make clean              # 停止并移除本项目构建镜像，保留数据库卷
```

也可以直接运行：

```bash
docker compose -f compose.yaml -f compose.dev.yaml logs -f
docker compose -f compose.yaml -f compose.dev.yaml down
docker compose -f compose.yaml -f compose.dev.yaml run --rm backend pytest
```

测试通过 FastAPI 依赖覆盖使用独立 SQLite 内存数据库，只验证轻量查询路径，不连接开发或生产数据库。

## 数据库迁移

应用启动时不会调用 `create_all`。所有结构变更必须由 Alembic 管理：

```bash
# 在 backend 容器内或 backend 目录的 Python 环境中
alembic upgrade head
alembic current
alembic downgrade -1
alembic revision --autogenerate -m "message"
```

创建自动迁移前先导入新模型，使其注册到 `Base.metadata`。生成后必须人工审阅 upgrade/downgrade，再执行升级。首条迁移创建 `system_metadata` 表，`key` 唯一，时间字段带时区。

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
│   ├── app/{api,core,db,modules}/
│   ├── alembic/versions/
│   ├── tests/
│   ├── Dockerfile
│   ├── alembic.ini
│   └── entrypoint.sh
├── compose.yaml
├── compose.dev.yaml
├── Makefile
└── .env.example
```

## 本次修改

- 初始化 FastAPI 模块化单体后端
- 增加 PostgreSQL 数据库
- 增加 SQLAlchemy 和 Alembic 迁移
- 增加 Dockerfile 与 Docker Compose
- 增加健康检查接口
- 增加统一异常处理和请求日志
- 增加 Pytest 基础测试
- 增加 README 和 Makefile

## Docker 服务

- db
- migrate
- backend

## 验证结果

- `docker compose -f compose.yaml -f compose.dev.yaml config`：通过。
- `docker compose -f compose.yaml -f compose.dev.yaml up -d --build`：镜像构建成功；db 健康，migrate 退出码为 0，backend 健康。
- `curl /`、`curl /api/v1/health`、`curl /api/v1/health/db`：均返回 200 和预期 JSON，并包含 `X-Request-ID`。
- 数据库停止期间 `/api/v1/health/db` 返回统一的 503；恢复后返回 200。
- `docker compose -f compose.yaml -f compose.dev.yaml run --rm backend pytest`：4 passed。
- `docker compose -f compose.yaml -f compose.dev.yaml run --rm backend alembic current`：`20260729_0001 (head)`。
- 写入 `system_metadata` 验证标记并重启 PostgreSQL 后再次查询：数据仍存在。
- 生产环境开启 debug：应用按预期拒绝启动，错误消息不回显 Secret。

## 当前范围

本次仅完成后端基础设施，没有实现任何正式业务模块。

## 风险和注意事项

- 生产部署必须替换示例密钥和数据库密码。
- 生产环境应由外部 TLS 入口代理，并建立定期备份策略。
- 验收机器的 8000/5432 已被其他项目占用，本地 `.env` 使用 8001/5433；这些本机值未提交，默认示例仍为 8000/5432。
- 当前 FastAPI TestClient 依赖发出一条上游弃用警告，不影响 4 项测试通过；后续升级依赖时应复查。
- 当前环境未安装 GitHub CLI；若无法通过其他方式创建 PR，需要安装并认证 `gh` 后执行创建命令。

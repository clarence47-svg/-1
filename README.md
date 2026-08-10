# 订单生产管理系统前端（第一阶段）

当前实现管理员登录、Dashboard、订单管理、技术准备和生产管理页。仓储、财务等其他业务模块只保留前端路由入口，并统一显示“功能开发中”。项目不包含后端服务，接口由浏览器端 MSW 模拟。

## 启动方式

```bash
npm install
npm run dev
```

浏览器访问 `http://localhost:5173`。

生产构建与预览：

```bash
npm run build
npm run preview
```

Mock 管理员账号：

- 用户名：`admin`
- 密码：`123456`

## 项目结构

```text
src/
├── api/                 # Axios 实例与前端接口调用
├── components/          # 通用状态、图表和业务 Drawer
├── layouts/             # 管理后台整体布局
├── mock/                # MSW 浏览器 Mock 与数据
├── pages/
│   ├── Dashboard/       # 管理员工作台
│   ├── FeatureComingSoon/ # 其他模块统一占位入口
│   ├── Login/           # 管理员登录页
│   ├── Orders/          # 订单全流程状态管理
│   ├── Production/      # 领料、生产、异常返工与入库申请
│   └── TechnicalPreparation/ # 技术准备列表与操作入口
├── router/              # 路由与登录保护
├── styles/              # 全局样式
├── types/               # API 与页面数据类型
├── utils/               # 鉴权存储和错误处理
└── main.tsx             # 应用入口
```

## 前端接口

### `POST /api/auth/login`

请求：

```json
{
  "username": "admin",
  "password": "123456"
}
```

成功响应：

```json
{
  "token": "mock-admin-token",
  "user": {
    "id": "U001",
    "name": "系统管理员",
    "role": "admin"
  }
}
```

账号错误返回 `401`：

```json
{
  "message": "用户名或密码错误"
}
```

### `GET /api/dashboard`

请求头：

```text
Authorization: Bearer mock-admin-token
```

响应：

```json
{
  "summary": {
    "pendingApproval": 8,
    "pendingTechnical": 5,
    "pendingMaterial": 7,
    "producing": 12,
    "pendingInbound": 6,
    "pendingOutbound": 9,
    "pendingReceivable": 15,
    "overdueReceivable": 4,
    "pendingInvoice": 8,
    "afterSales": 3
  },
  "reminders": [],
  "departmentSummary": [],
  "activities": []
}
```

完整字段类型位于 `src/types`，Mock 数据位于 `src/mock/handlers.ts`，页面组件不直接持有接口数据。

### 订单管理接口

- `GET /api/orders`：订单汇总状态列表，支持 `keyword`、`status`、`owner`、`startDate`、`endDate` 查询参数。
- `GET /api/orders/:id/order-records`：订单确认记录。
- `GET /api/orders/:id/technical-records`：技术确认记录。
- `GET /api/orders/:id/material-records`：分批领料记录。
- `GET /api/orders/:id/production-records`：分批生产记录。
- `GET /api/orders/:id/inbound-records`：分批入库记录。
- `GET /api/orders/:id/outbound-records`：分批发货记录。
- `GET /api/orders/:id/payment-records`：分次收款记录。
- `GET /api/orders/:id/invoice-records`：开票记录。
- `GET /api/orders/:id/after-sales`：售后任务记录。
- `GET /api/orders/:id/quantity-changes`：执行数量变更记录。

### 技术准备接口

- `GET /api/technical-preparations`：技术准备列表，支持 `keyword`、`status`、`owner`、`drawingStatus`、`startDate`、`endDate`、`page`、`pageSize`。
- `GET /api/orders/:id/technical-preparation`：订单技术概要和操作记录。
- `GET /api/orders/:id/materials`：材料清单。
- `POST /api/orders/:id/materials`：新增材料。
- `PATCH /api/materials/:id`：编辑或确认材料。
- `DELETE /api/materials/:id`：删除材料。
- `GET /api/orders/:id/drawings`：图纸清单。
- `POST /api/orders/:id/drawings`：上传、替换或确认图纸。
- `POST /api/orders/:id/technical-supplement-request`：要求补充技术资料。
- `POST /api/orders/:id/technical-confirm`：完成技术确认并生成新版本。
- `GET /api/orders/:id/technical-versions`：读取历史技术版本。

### 生产管理接口

- `GET /api/production/orders`：生产订单列表，支持 `keyword`、`category`、`materialStatus`、`productionStatus`、`hasException`、`owner`、`startDate`、`endDate`、`page`、`pageSize`。
- `GET /api/production/orders/:orderId`：生产订单概要和前端权限字段。
- `GET /api/orders/:id/material-records`：生产管理领料申请记录；请求携带 `X-Production-Management: true`。
- `POST /api/orders/:id/material-applications`：按技术准备中的 `materialId` 登记领料；库存充足时 Mock 自动出库并登记领取，库存不足返回 `409` 和“原料不足，无法领取”。
- 原料审批和仓库出库操作预留给后续“入库/仓库管理”模块，生产管理页不显示审批按钮。
- `GET /api/orders/:id/production-records`：生产批次记录；请求携带 `X-Production-Management: true`。
- `POST /api/orders/:id/production-records`：新建生产批次。
- `POST /api/production-records/:id/start`：开始生产批次。
- `POST /api/production-records/:id/record`：登记批次累计完成数量。
- `POST /api/production-records/:id/complete`：完成生产批次。
- `POST /api/production-records/:id/pause`：暂停生产批次。
- `POST /api/production-records/:id/resume`：继续生产批次。
- `GET /api/orders/:id/production-exceptions`：读取生产异常记录。
- `POST /api/orders/:id/production-exceptions`：新增生产异常。
- `GET /api/orders/:id/rework-records`：读取返工记录。
- `POST /api/orders/:id/rework-records`：创建返工任务。
- `GET /api/orders/:id/inbound-applications`：读取入库申请汇总和记录。
- `POST /api/orders/:id/inbound-applications`：提交入库申请。

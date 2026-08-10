import { delay, http, HttpResponse } from 'msw'
import type { LoginRequest, LoginResponse } from '../types/auth'
import type { DashboardResponse } from '../types/dashboard'
import type { OrderOverallStatus, OrderStageKey, OrdersResponse } from '../types/orders'
import { getMockStageRecords, orders, quantityChangesByOrder } from './orderData'
import { getProductionBatchRecords, getProductionMaterialRecords, productionHandlers } from './production'
import { shippingHandlers } from './shipping'
import { technicalPreparationHandlers } from './technicalPreparation'
import { warehouseHandlers } from './warehouse'

const dashboardData: DashboardResponse = {
  summary: {
    pendingApproval: 8,
    pendingTechnical: 5,
    pendingMaterial: 7,
    producing: 12,
    pendingInbound: 6,
    pendingOutbound: 9,
    pendingReceivable: 15,
    overdueReceivable: 4,
    pendingInvoice: 8,
    afterSales: 3,
  },
  reminders: [
    {
      id: 'R001',
      priority: 'high',
      category: 'finance',
      orderNo: 'DD202608001',
      type: '收款逾期',
      content: '已逾期3天，剩余未收款 ¥30,000',
      owner: '财务',
      time: '今天 09:20',
      action: '查看',
    },
    {
      id: 'R002',
      priority: 'medium',
      category: 'warehouse',
      orderNo: 'DD202608005',
      type: '待入库',
      content: '已生产80件，已入库50件，待入库30件',
      owner: '仓库',
      time: '今天 10:05',
      action: '查看',
    },
    {
      id: 'R003',
      priority: 'medium',
      category: 'warehouse',
      orderNo: 'DD202608008',
      type: '待发货',
      content: '已入库100件，已发货50件',
      owner: '仓库',
      time: '今天 11:15',
      action: '查看',
    },
    {
      id: 'R004',
      priority: 'high',
      category: 'approval',
      orderNo: 'DD202608012',
      type: '出货审批',
      content: '仓库已提交出货申请',
      owner: '管理员',
      time: '今天 13:40',
      action: '审批',
    },
    {
      id: 'R005',
      priority: 'low',
      category: 'production',
      orderNo: 'DD202608016',
      type: '生产进度',
      content: '第1批次已完成，等待质检确认',
      owner: '生产',
      time: '昨天 17:30',
      action: '查看',
    },
    {
      id: 'R006',
      priority: 'medium',
      category: 'afterSales',
      orderNo: 'DD202607026',
      type: '售后处理',
      content: '客户反馈3件产品外观异常，等待责任部门处理',
      owner: '售后',
      time: '昨天 15:10',
      action: '查看',
    },
  ],
  departmentSummary: [
    { department: '销售', pending: 12, abnormal: 1 },
    { department: '技术', pending: 7, abnormal: 1 },
    { department: '生产', pending: 18, abnormal: 3 },
    { department: '仓库', pending: 15, abnormal: 2 },
    { department: '财务', pending: 23, abnormal: 4 },
  ],
  activities: [
    {
      id: 'A001',
      orderNo: 'DD001',
      content: '完成第2批入库 30件',
      time: '14:32',
      tone: 'green',
    },
    {
      id: 'A002',
      orderNo: 'DD005',
      content: '财务登记收款 ¥10,000',
      time: '13:48',
      tone: 'blue',
    },
    {
      id: 'A003',
      orderNo: 'DD008',
      content: '管理员批准出货申请',
      time: '11:26',
      tone: 'orange',
    },
    {
      id: 'A004',
      orderNo: 'DD012',
      content: '执行数量由100调整为110',
      time: '09:15',
      tone: 'gray',
    },
  ],
}

const resourceStageMap: Record<string, OrderStageKey> = {
  'order-records': 'order',
  'technical-records': 'technical',
  'material-records': 'material',
  'production-records': 'production',
  'inbound-records': 'inbound',
  'outbound-records': 'outbound',
  'payment-records': 'payment',
  'invoice-records': 'invoice',
  'after-sales': 'afterSales',
}

const isAuthorized = (request: Request): boolean =>
  request.headers.get('Authorization') === 'Bearer mock-admin-token'

export const handlers = [
  http.post<never, LoginRequest, LoginResponse | { message: string }>(
    '/api/auth/login',
    async ({ request }) => {
      await delay(650)
      const payload = await request.json()

      if (payload.username !== 'admin' || payload.password !== '123456') {
        return HttpResponse.json(
          { message: '用户名或密码错误' },
          { status: 401 },
        )
      }

      return HttpResponse.json({
        token: 'mock-admin-token',
        user: {
          id: 'U001',
          name: '系统管理员',
          role: 'admin',
        },
      })
    },
  ),
  http.get('/api/dashboard', async ({ request }) => {
    await delay(700)

    if (!isAuthorized(request)) {
      return HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })
    }

    return HttpResponse.json(dashboardData)
  }),
  http.get('/api/orders', async ({ request }) => {
    await delay(650)

    if (!isAuthorized(request)) {
      return HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })
    }

    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const status = url.searchParams.get('status') as OrderOverallStatus | null
    const owner = url.searchParams.get('owner')
    const startDate = url.searchParams.get('startDate')
    const endDate = url.searchParams.get('endDate')

    const items = orders.filter((order) => {
      const matchesKeyword = !keyword || [order.orderNo, order.customerName, order.contractNo]
        .some((value) => value.toLowerCase().includes(keyword))
      const matchesStatus = !status || order.overallStatus === status
      const matchesOwner = !owner || order.salesOwner === owner
      const orderDate = order.createdAt.slice(0, 10)
      const matchesStartDate = !startDate || orderDate >= startDate
      const matchesEndDate = !endDate || orderDate <= endDate

      return matchesKeyword && matchesStatus && matchesOwner && matchesStartDate && matchesEndDate
    })

    const response: OrdersResponse = {
      summary: {
        all: orders.length,
        pending: orders.filter((order) => order.overallStatus === 'pending').length,
        partial: orders.filter((order) => order.overallStatus === 'partial').length,
        completed: orders.filter((order) => order.overallStatus === 'completed').length,
      },
      items,
    }

    return HttpResponse.json(response)
  }),
  ...warehouseHandlers,
  ...productionHandlers,
  ...technicalPreparationHandlers,
  ...shippingHandlers,
  http.get('/api/orders/:id/:resource', async ({ params, request }) => {
    await delay(420)

    if (!isAuthorized(request)) {
      return HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })
    }

    const orderId = String(params.id)
    const resource = String(params.resource)

    if (request.headers.get('X-Production-Management') === 'true') {
      const productionRecords = resource === 'material-records'
        ? getProductionMaterialRecords(orderId)
        : resource === 'production-records' ? getProductionBatchRecords(orderId) : undefined

      if (productionRecords) {
        return HttpResponse.json(productionRecords)
      }
    }

    if (resource === 'quantity-changes') {
      const order = orders.find((item) => item.id === orderId)

      if (!order) {
        return HttpResponse.json({ message: '订单不存在' }, { status: 404 })
      }

      return HttpResponse.json({
        orderId,
        orderNo: order.orderNo,
        records: quantityChangesByOrder[orderId] ?? [],
      })
    }

    const stageKey = resourceStageMap[resource]
    const records = stageKey ? getMockStageRecords(orderId, stageKey) : undefined

    if (!records) {
      return HttpResponse.json({ message: '订单环节记录不存在' }, { status: 404 })
    }

    return HttpResponse.json(records)
  }),
]

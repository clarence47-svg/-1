import { delay, http, HttpResponse } from 'msw'
import type { LoginRequest, LoginResponse } from '../types/auth'
import type { DashboardResponse } from '../types/dashboard'
import type { CreateOrderPayload, OrderListItem, OrderOverallStatus, OrderStageKey, OrdersResponse } from '../types/orders'
import { getContractDetailByNo, getMockStageRecords, orders, quantityChangesByOrder } from './orderData'
import { invoiceHandlers } from './invoices'
import { getProductionBatchRecords, getProductionMaterialRecords, productionHandlers } from './production'
import { receivableHandlers } from './receivables'
import { shippingHandlers } from './shipping'
import { technicalPreparationHandlers } from './technicalPreparation'
import { afterSalesHandlers } from './afterSales'
import { warehouseHandlers } from './warehouse'
import { personnelAttendanceHandlers } from './personnelAttendance'
import { salaryHandlers } from './salary'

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
      orderNo: 'HT202608001',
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
      orderNo: 'HT202608005',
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
      orderNo: 'HT202608008',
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
      orderNo: 'HT202608012',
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
      orderNo: 'HT202608016',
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
      orderNo: 'HT202607026',
      type: '售后处理',
      content: '客户反馈3件产品外观异常，等待责任部门处理',
      owner: '售后',
      time: '昨天 15:10',
      action: '查看',
      sourceLabel: '售后返修',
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
      orderNo: 'HT202608001',
      content: '完成第2批入库 30件',
      time: '14:32',
      tone: 'green',
    },
    {
      id: 'A002',
      orderNo: 'HT202608005',
      content: '财务登记收款 ¥10,000',
      time: '13:48',
      tone: 'blue',
    },
    {
      id: 'A003',
      orderNo: 'HT202608008',
      content: '管理员批准出货申请',
      time: '11:26',
      tone: 'orange',
    },
    {
      id: 'A004',
      orderNo: 'HT202608012',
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
  http.post('/api/orders', async ({ request }) => {
    await delay(480)

    if (!isAuthorized(request)) {
      return HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })
    }

    const payload = await request.json() as CreateOrderPayload
    const contractNo = payload.contractNo?.trim()
    if (!contractNo || !payload.buyerName?.trim() || !payload.settlementMethod?.trim() || !payload.deliveryDate) {
      return HttpResponse.json({ message: '请完整填写订单基础信息' }, { status: 400 })
    }
    if (orders.some((order) => order.contractNo === contractNo)) {
      return HttpResponse.json({ message: '合同编号已存在' }, { status: 409 })
    }
    if (!payload.products?.length || payload.products.some((product) => !product.nameModel?.trim() || !product.specification?.trim() || product.unitPrice <= 0 || product.quantity <= 0 || product.amount <= 0)) {
      return HttpResponse.json({ message: '请完整填写至少一个产品明细' }, { status: 400 })
    }

    const createdAt = new Date().toISOString().slice(0, 16).replace('T', ' ')
    const totalQuantity = payload.products.reduce((total, product) => total + product.quantity, 0)
    const productName = payload.products.map((product) => product.nameModel.trim()).join('、')
    const newOrder: OrderListItem = {
      id: `O${String(orders.length + 1).padStart(3, '0')}`,
      orderNo: contractNo,
      contractNo,
      customerName: payload.buyerName.trim(),
      productName,
      contractQuantity: totalQuantity,
      executionQuantity: totalQuantity,
      salesOwner: '系统管理员',
      createdAt,
      deliveryDate: payload.deliveryDate,
      overallStatus: 'pending',
      updatedAt: createdAt,
      products: payload.products.map((product, index) => ({ ...product, id: `OP${Date.now()}-${index + 1}` })),
      totalPrice: payload.totalPrice,
      settlementMethod: payload.settlementMethod.trim(),
      stages: {
        order: { status: 'pending', updatedAt: createdAt },
        technical: { status: 'pending', updatedAt: null },
        material: { status: 'pending', updatedAt: null },
        production: { status: 'pending', updatedAt: null },
        inbound: { status: 'pending', updatedAt: null },
        outbound: { status: 'pending', updatedAt: null },
        payment: { status: 'pending', updatedAt: null },
        invoice: { status: 'pending', updatedAt: null },
        afterSales: { status: 'pending', updatedAt: null },
      },
    }
    orders.unshift(newOrder)
    return HttpResponse.json(newOrder, { status: 201 })
  }),
  http.get('/api/contracts/:contractNo', async ({ params, request }) => {
    await delay(320)

    if (!isAuthorized(request)) {
      return HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })
    }

    const detail = getContractDetailByNo(decodeURIComponent(String(params.contractNo)))
    if (!detail) {
      return HttpResponse.json({ message: '合同详细信息不存在' }, { status: 404 })
    }

    return HttpResponse.json(detail)
  }),
  ...warehouseHandlers,
  ...productionHandlers,
  ...technicalPreparationHandlers,
  ...shippingHandlers,
  ...receivableHandlers,
  ...invoiceHandlers,
  ...afterSalesHandlers,
  ...personnelAttendanceHandlers,
  ...salaryHandlers,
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

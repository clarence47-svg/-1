import { delay, http, HttpResponse } from 'msw'
import type {
  CreateInvoiceRecordPayload,
  InvoiceActivity,
  InvoiceDetail,
  InvoiceOrderListItem,
  InvoiceOrdersResponse,
  InvoiceRecord,
  InvoiceStatus,
  InvoiceSummary,
  InvoiceTab,
  PaymentStatus,
  ReverseInvoicePayload,
  UpdateInvoiceDraftPayload,
  VoidInvoicePayload,
} from '../types/invoices'

interface InvoiceOrderState {
  id: string
  orderNo: string
  customerName: string
  productName: string
  invoiceAmount: number
  paymentStatus: PaymentStatus
  workflowStatus: null
}

const invoiceOrders: InvoiceOrderState[] = [
  {
    id: 'O001', orderNo: 'HT202608001', customerName: '广州市星河设备有限公司', productName: '智能装配工作台',
    invoiceAmount: 50000, paymentStatus: 'partial', workflowStatus: null,
  },
  {
    id: 'O002', orderNo: 'HT202608005', customerName: '佛山市华南智造有限公司', productName: '精密控制柜',
    invoiceAmount: 120000, paymentStatus: 'partial', workflowStatus: null,
  },
  {
    id: 'O003', orderNo: 'HT202608008', customerName: '深圳市远拓自动化有限公司', productName: '自动化输送单元',
    invoiceAmount: 80000, paymentStatus: 'unpaid', workflowStatus: null,
  },
  {
    id: 'O004', orderNo: 'HT202608012', customerName: '东莞市启明工业科技有限公司', productName: '工装夹具套件',
    invoiceAmount: 45000, paymentStatus: 'paid', workflowStatus: null,
  },
  {
    id: 'O005', orderNo: 'HT202607026', customerName: '珠海市新锐机电有限公司', productName: '电气控制模块',
    invoiceAmount: 100000, paymentStatus: 'partial', workflowStatus: null,
  },
  {
    id: 'O006', orderNo: 'HT202607018', customerName: '中山市汇达装备有限公司', productName: '视觉检测工作站',
    invoiceAmount: 260000, paymentStatus: 'paid', workflowStatus: null,
  },
  {
    id: 'O007', orderNo: 'HT202608016', customerName: '惠州市科锐制造有限公司', productName: '伺服压装设备',
    invoiceAmount: 68000, paymentStatus: 'unpaid', workflowStatus: null,
  },
  {
    id: 'O008', orderNo: 'HT202608021', customerName: '江门市恒力机械有限公司', productName: '非标测试治具',
    invoiceAmount: 32000, paymentStatus: 'partial', workflowStatus: null,
  },
  {
    id: 'O009', orderNo: 'HT202608025', customerName: '佛山市联创自动化有限公司', productName: '智能检测治具',
    invoiceAmount: 90000, paymentStatus: 'unpaid', workflowStatus: null,
  },
  {
    id: 'O010', orderNo: 'HT202607011', customerName: '深圳市鼎盛工业有限公司', productName: '高精度定位平台',
    invoiceAmount: 150000, paymentStatus: 'paid', workflowStatus: null,
  },
]

const invoiceRecords: InvoiceRecord[] = [
  { id: 'IR001', invoiceNo: 'INV001', orderId: 'O001', recordKind: 'invoice', relatedRecordId: null, amount: 30000, invoiceType: 'vat_special', invoiceTitle: '广州市星河设备有限公司', taxId: '91440101MA5A8X2D3P', invoiceDate: '2026-08-01', invoiceNumber: '04412819', invoiceCode: '4400261130', itemName: '智能装配工作台', taxRate: 13, totalWithTax: 30000, attachment: { uid: 'F001', name: 'INV001-星河设备专票.pdf', size: 286400, type: 'application/pdf' }, operator: '张三', remark: '首批开票', status: 'issued', createdAt: '2026-08-01 10:20', updatedAt: '2026-08-01 11:10', issuedAt: '2026-08-01 11:10', issuedBy: '张三', voidedAt: null, voidedBy: null, voidReason: '', reversedAt: null, reversedBy: null, reverseReason: '' },
  { id: 'IR002', invoiceNo: 'INV002', orderId: 'O001', recordKind: 'invoice', relatedRecordId: null, amount: 10000, invoiceType: 'vat_special', invoiceTitle: '广州市星河设备有限公司', taxId: '91440101MA5A8X2D3P', invoiceDate: '2026-08-10', invoiceNumber: '04412901', invoiceCode: '4400261130', itemName: '智能装配工作台', taxRate: 13, totalWithTax: 10000, attachment: null, operator: '张三', remark: '待确认开具', status: 'draft', createdAt: '2026-08-10 09:25', updatedAt: '2026-08-10 09:25', issuedAt: null, issuedBy: null, voidedAt: null, voidedBy: null, voidReason: '', reversedAt: null, reversedBy: null, reverseReason: '' },
  { id: 'IR003', invoiceNo: 'INV003', orderId: 'O002', recordKind: 'invoice', relatedRecordId: null, amount: 30000, invoiceType: 'vat_special', invoiceTitle: '佛山市华南智造有限公司', taxId: '', invoiceDate: '2026-08-02', invoiceNumber: '08210036', invoiceCode: '4400256300', itemName: '精密控制柜', taxRate: 13, totalWithTax: 30000, attachment: { uid: 'F003', name: 'INV003-作废联.pdf', size: 198400, type: 'application/pdf' }, operator: '李四', remark: '', status: 'voided', createdAt: '2026-08-02 14:10', updatedAt: '2026-08-03 09:20', issuedAt: '2026-08-02 14:35', issuedBy: '李四', voidedAt: '2026-08-03 09:20', voidedBy: '李四', voidReason: '客户税号信息有误', reversedAt: null, reversedBy: null, reverseReason: '' },
  { id: 'IR004', invoiceNo: 'INV004', orderId: 'O004', recordKind: 'invoice', relatedRecordId: null, amount: 45000, invoiceType: 'vat_normal', invoiceTitle: '东莞市启明工业科技有限公司', taxId: '91441900MA4W8P6R2M', invoiceDate: '2026-08-05', invoiceNumber: '30188912', invoiceCode: '044002600111', itemName: '工装夹具套件', taxRate: 13, totalWithTax: 45000, attachment: { uid: 'F004', name: 'INV004-启明工业.pdf', size: 254600, type: 'application/pdf' }, operator: '王敏', remark: '全额开票', status: 'issued', createdAt: '2026-08-05 15:40', updatedAt: '2026-08-05 16:00', issuedAt: '2026-08-05 16:00', issuedBy: '王敏', voidedAt: null, voidedBy: null, voidReason: '', reversedAt: null, reversedBy: null, reverseReason: '' },
  { id: 'IR005', invoiceNo: 'INV005', orderId: 'O005', recordKind: 'invoice', relatedRecordId: null, amount: 20000, invoiceType: 'vat_special', invoiceTitle: '珠海市新锐机电有限公司', taxId: '91440400MA4U7N5C8X', invoiceDate: '2026-08-01', invoiceNumber: '77201831', invoiceCode: '4400242210', itemName: '电气控制模块', taxRate: 13, totalWithTax: 20000, attachment: { uid: 'F005', name: 'INV005-新锐第一批.pdf', size: 210300, type: 'application/pdf' }, operator: '李四', remark: '第一批', status: 'issued', createdAt: '2026-08-01 09:15', updatedAt: '2026-08-01 09:40', issuedAt: '2026-08-01 09:40', issuedBy: '李四', voidedAt: null, voidedBy: null, voidReason: '', reversedAt: null, reversedBy: null, reverseReason: '' },
  { id: 'IR006', invoiceNo: 'INV006', orderId: 'O005', recordKind: 'invoice', relatedRecordId: null, amount: 30000, invoiceType: 'vat_special', invoiceTitle: '珠海市新锐机电有限公司', taxId: '91440400MA4U7N5C8X', invoiceDate: '2026-08-05', invoiceNumber: '77201866', invoiceCode: '4400242210', itemName: '电气控制模块', taxRate: 13, totalWithTax: 30000, attachment: { uid: 'F006', name: 'INV006-新锐第二批.pdf', size: 229800, type: 'application/pdf' }, operator: '李四', remark: '第二批', status: 'issued', createdAt: '2026-08-05 10:50', updatedAt: '2026-08-05 11:12', issuedAt: '2026-08-05 11:12', issuedBy: '王敏', voidedAt: null, voidedBy: null, voidReason: '', reversedAt: null, reversedBy: null, reverseReason: '' },
  { id: 'IR007', invoiceNo: 'INV007', orderId: 'O005', recordKind: 'invoice', relatedRecordId: null, amount: 30000, invoiceType: 'electronic', invoiceTitle: '珠海市新锐机电有限公司', taxId: '91440400MA4U7N5C8X', invoiceDate: '2026-08-09', invoiceNumber: '24400000002699112345', invoiceCode: '', itemName: '电气控制模块', taxRate: 13, totalWithTax: 30000, attachment: { uid: 'F007', name: 'INV007-新锐第三批.pdf', size: 188200, type: 'application/pdf' }, operator: '张三', remark: '第三批', status: 'issued', createdAt: '2026-08-09 14:20', updatedAt: '2026-08-09 14:45', issuedAt: '2026-08-09 14:45', issuedBy: '张三', voidedAt: null, voidedBy: null, voidReason: '', reversedAt: null, reversedBy: null, reverseReason: '' },
  { id: 'IR008', invoiceNo: 'INV008', orderId: 'O006', recordKind: 'invoice', relatedRecordId: null, amount: 260000, invoiceType: 'vat_special', invoiceTitle: '中山市汇达装备有限公司', taxId: '91442000MA4X9D3H7K', invoiceDate: '2026-07-25', invoiceNumber: '61900382', invoiceCode: '4400250190', itemName: '视觉检测工作站', taxRate: 13, totalWithTax: 260000, attachment: { uid: 'F008', name: 'INV008-汇达装备.pdf', size: 322500, type: 'application/pdf' }, operator: '王敏', remark: '全额开票', status: 'issued', createdAt: '2026-07-25 14:10', updatedAt: '2026-07-25 14:32', issuedAt: '2026-07-25 14:32', issuedBy: '王敏', voidedAt: null, voidedBy: null, voidReason: '', reversedAt: null, reversedBy: null, reverseReason: '' },
  { id: 'IR009', invoiceNo: 'INV009', orderId: 'O008', recordKind: 'invoice', relatedRecordId: null, amount: 30000, invoiceType: 'electronic', invoiceTitle: '江门市恒力机械有限公司', taxId: '91440703MA4Y2T6E8N', invoiceDate: '2026-07-30', invoiceNumber: '24400000002677160521', invoiceCode: '', itemName: '非标测试治具', taxRate: 13, totalWithTax: 30000, attachment: { uid: 'F009', name: 'INV009-恒力机械.pdf', size: 176300, type: 'application/pdf' }, operator: '赵宁', remark: '', status: 'issued', createdAt: '2026-07-30 11:40', updatedAt: '2026-08-02 10:20', issuedAt: '2026-07-30 13:15', issuedBy: '赵宁', voidedAt: null, voidedBy: null, voidReason: '', reversedAt: '2026-08-02 10:20', reversedBy: '赵宁', reverseReason: '部分项目名称调整' },
  { id: 'IR010', invoiceNo: 'REV001', orderId: 'O008', recordKind: 'reversal', relatedRecordId: 'IR009', amount: -15000, invoiceType: 'electronic', invoiceTitle: '江门市恒力机械有限公司', taxId: '91440703MA4Y2T6E8N', invoiceDate: '2026-08-02', invoiceNumber: 'RC24400000002677160521', invoiceCode: '', itemName: '关联 INV009 红冲', taxRate: 13, totalWithTax: -15000, attachment: { uid: 'F010', name: 'REV001-红冲凭证.pdf', size: 143900, type: 'application/pdf' }, operator: '赵宁', remark: '保留剩余 15,000 元有效开票', status: 'reversed', createdAt: '2026-08-02 10:20', updatedAt: '2026-08-02 10:20', issuedAt: '2026-08-02 10:20', issuedBy: '赵宁', voidedAt: null, voidedBy: null, voidReason: '', reversedAt: '2026-08-02 10:20', reversedBy: '赵宁', reverseReason: '部分项目名称调整' },
  { id: 'IR011', invoiceNo: 'INV010', orderId: 'O009', recordKind: 'invoice', relatedRecordId: null, amount: 20000, invoiceType: 'vat_normal', invoiceTitle: '', taxId: '', invoiceDate: '2026-08-10', invoiceNumber: '', invoiceCode: '', itemName: '机器人安全围栏', taxRate: 13, totalWithTax: 20000, attachment: null, operator: '赵宁', remark: '待确认开具', status: 'draft', createdAt: '2026-08-10 16:35', updatedAt: '2026-08-10 16:35', issuedAt: null, issuedBy: null, voidedAt: null, voidedBy: null, voidReason: '', reversedAt: null, reversedBy: null, reverseReason: '' },
  { id: 'IR012', invoiceNo: 'INV011', orderId: 'O010', recordKind: 'invoice', relatedRecordId: null, amount: 100000, invoiceType: 'vat_special', invoiceTitle: '深圳市鼎盛工业有限公司', taxId: '91440300MA5D8M2B6R', invoiceDate: '2026-07-22', invoiceNumber: '38091622', invoiceCode: '4400247730', itemName: '高精度定位平台', taxRate: 13, totalWithTax: 100000, attachment: { uid: 'F012', name: 'INV011-鼎盛工业.pdf', size: 287900, type: 'application/pdf' }, operator: '李四', remark: '首期开票', status: 'issued', createdAt: '2026-07-22 10:10', updatedAt: '2026-07-22 10:45', issuedAt: '2026-07-22 10:45', issuedBy: '李四', voidedAt: null, voidedBy: null, voidReason: '', reversedAt: null, reversedBy: null, reverseReason: '' },
]

const invoiceActivities: InvoiceActivity[] = [
  { id: 'IA001', orderId: 'O001', time: '2026-08-10 09:25', operator: '张三', action: '新增开票草稿', detail: '金额：¥ 10,000.00', tone: 'warning' },
  { id: 'IA002', orderId: 'O001', time: '2026-08-01 11:10', operator: '张三', action: '确认发票开具', detail: '发票号：04412819，金额：¥ 30,000.00', tone: 'success' },
  { id: 'IA003', orderId: 'O002', time: '2026-08-03 09:20', operator: '李四', action: '作废 INV003', detail: '原因：客户税号信息有误', tone: 'danger' },
  { id: 'IA005', orderId: 'O004', time: '2026-08-05 16:00', operator: '王敏', action: '确认发票开具', detail: '金额：¥ 45,000.00，已全部开票', tone: 'success' },
  { id: 'IA006', orderId: 'O005', time: '2026-08-09 14:45', operator: '张三', action: '确认发票开具', detail: '发票号：24400000002699112345，金额：¥ 30,000.00', tone: 'success' },
  { id: 'IA007', orderId: 'O006', time: '2026-07-25 14:32', operator: '王敏', action: '确认发票开具', detail: '金额：¥ 260,000.00，已全部开票', tone: 'success' },
  { id: 'IA008', orderId: 'O007', time: '2026-08-09 11:40', operator: '张三', action: '开票校验', detail: '金额校验已完成', tone: 'default' },
  { id: 'IA009', orderId: 'O008', time: '2026-08-02 10:20', operator: '赵宁', action: '红冲 INV009', detail: '金额：¥ 15,000.00，凭证：REV001-红冲凭证.pdf', tone: 'danger' },
  { id: 'IA010', orderId: 'O009', time: '2026-08-10 16:35', operator: '赵宁', action: '新增开票草稿', detail: '金额：¥ 20,000.00，待确认开具', tone: 'warning' },
  { id: 'IA011', orderId: 'O010', time: '2026-07-22 10:45', operator: '李四', action: '确认发票开具', detail: '金额：¥ 100,000.00', tone: 'success' },
]

const isAuthorized = (request: Request): boolean =>
  request.headers.get('Authorization') === 'Bearer mock-admin-token'

const unauthorized = () => HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })

const formatDateTime = (date: Date): string => {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(date)
  const value = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${value('year')}-${value('month')}-${value('day')} ${value('hour')}:${value('minute')}`
}

const formatAmount = (amount: number): string =>
  new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)

const getOrderRecords = (orderId: string): InvoiceRecord[] =>
  invoiceRecords.filter((record) => record.orderId === orderId)

const getInvoicedAmount = (orderId: string): number => Math.max(
  getOrderRecords(orderId)
    .filter((record) => record.status !== 'draft' && record.status !== 'voided')
    .reduce((sum, record) => sum + record.amount, 0),
  0,
)

const getAmountStatus = (invoiceAmount: number, invoicedAmount: number): InvoiceStatus => {
  if (invoicedAmount >= invoiceAmount) return 'invoiced'
  if (invoicedAmount > 0) return 'partial'
  return 'unissued'
}

const buildOrderItem = (order: InvoiceOrderState): InvoiceOrderListItem => {
  const invoicedAmount = getInvoicedAmount(order.id)
  const latestInvoiceAt = getOrderRecords(order.id)
    .filter((record) => Boolean(record.issuedAt))
    .sort((left, right) => (right.issuedAt ?? '').localeCompare(left.issuedAt ?? ''))[0]?.issuedAt ?? null
  return {
    id: order.id,
    orderNo: order.orderNo,
    customerName: order.customerName,
    productName: order.productName,
    invoiceAmount: order.invoiceAmount,
    invoicedAmount,
    remainingInvoiceAmount: Math.max(order.invoiceAmount - invoicedAmount, 0),
    invoiceStatus: order.workflowStatus ?? getAmountStatus(order.invoiceAmount, invoicedAmount),
    latestInvoiceAt,
  }
}

const getSummary = (): InvoiceSummary => {
  const items = invoiceOrders.map(buildOrderItem)
  return {
    unissuedOrderCount: items.filter((item) => item.invoiceStatus === 'unissued').length,
    partialOrderCount: items.filter((item) => item.invoiceStatus === 'partial').length,
    invoicedOrderCount: items.filter((item) => item.invoiceStatus === 'invoiced').length,
  }
}

const matchesTab = (item: InvoiceOrderListItem, tab: InvoiceTab | null): boolean => {
  if (!tab || tab === 'all') return true
  if (tab === 'pending') return item.remainingInvoiceAmount > 0
  return item.invoiceStatus === tab
}

const addActivity = (
  orderId: string,
  operator: string,
  action: string,
  detail: string,
  tone: InvoiceActivity['tone'],
): void => {
  invoiceActivities.unshift({
    id: `IA${String(invoiceActivities.length + 1).padStart(3, '0')}`,
    orderId,
    time: formatDateTime(new Date()),
    operator,
    action,
    detail,
    tone,
  })
}

const findOrder = (orderId: string): InvoiceOrderState | undefined =>
  invoiceOrders.find((order) => order.id === orderId)

const findRecord = (recordId: string): InvoiceRecord | undefined =>
  invoiceRecords.find((record) => record.id === recordId)

const getNextRecordSerial = (): number => Math.max(
  0,
  ...invoiceRecords.map((record) => Number(record.id.replace(/\D/g, '')) || 0),
) + 1

const getNextInvoiceSerial = (): number => Math.max(
  0,
  ...invoiceRecords
    .filter((record) => record.recordKind === 'invoice')
    .map((record) => Number(record.invoiceNo.replace(/\D/g, '')) || 0),
) + 1

const getReversedAmount = (recordId: string): number => Math.abs(
  invoiceRecords
    .filter((record) => record.recordKind === 'reversal' && record.relatedRecordId === recordId)
    .reduce((sum, record) => sum + record.amount, 0),
)

const toDetail = (order: InvoiceOrderState): InvoiceDetail => ({
  ...buildOrderItem(order),
  paymentStatus: order.paymentStatus,
})

export const invoiceHandlers = [
  http.get('/api/invoices/summary', async ({ request }) => {
    await delay(340)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(getSummary())
  }),
  http.get('/api/invoices/orders', async ({ request }) => {
    await delay(460)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const invoiceStatus = url.searchParams.get('invoiceStatus') as InvoiceStatus | null
    const startDate = url.searchParams.get('startDate')
    const endDate = url.searchParams.get('endDate')
    const tab = url.searchParams.get('tab') as InvoiceTab | null
    const page = Number(url.searchParams.get('page') ?? 1)
    const pageSize = Number(url.searchParams.get('pageSize') ?? 8)
    const filtered = invoiceOrders.map(buildOrderItem).filter((item) => {
      const matchesKeyword = !keyword || [item.orderNo, item.customerName]
        .some((value) => value.toLowerCase().includes(keyword))
      const invoiceDate = item.latestInvoiceAt?.slice(0, 10) ?? null
      return matchesKeyword
        && (!invoiceStatus || item.invoiceStatus === invoiceStatus)
        && (!startDate || Boolean(invoiceDate && invoiceDate >= startDate))
        && (!endDate || Boolean(invoiceDate && invoiceDate <= endDate))
        && matchesTab(item, tab)
    })
    const start = (page - 1) * pageSize
    const response: InvoiceOrdersResponse = {
      items: filtered.slice(start, start + pageSize),
      total: filtered.length,
      page,
      pageSize,
    }
    return HttpResponse.json(response)
  }),
  http.get('/api/orders/:id/invoice', async ({ params, request }) => {
    await delay(300)
    if (!isAuthorized(request)) return unauthorized()
    const order = findOrder(String(params.id))
    return order
      ? HttpResponse.json(toDetail(order))
      : HttpResponse.json({ message: '开票订单不存在' }, { status: 404 })
  }),
  http.get('/api/orders/:id/invoice-records', async ({ params, request }) => {
    await delay(280)
    if (!isAuthorized(request)) return unauthorized()
    const records = getOrderRecords(String(params.id))
      .slice()
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    return HttpResponse.json(records)
  }),
  http.post('/api/orders/:id/invoice-records', async ({ params, request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    const order = findOrder(orderId)
    if (!order) return HttpResponse.json({ message: '开票订单不存在' }, { status: 404 })
    const payload = await request.json() as CreateInvoiceRecordPayload
    const remainingAmount = buildOrderItem(order).remainingInvoiceAmount
    if (!payload.amount || payload.amount <= 0) {
      return HttpResponse.json({ message: '本次开票金额必须大于 0' }, { status: 400 })
    }
    if (payload.amount > remainingAmount) {
      return HttpResponse.json({ message: `本次开票金额不能超过剩余待开金额 ¥ ${formatAmount(remainingAmount)}` }, { status: 400 })
    }
    if (payload.status === 'issued' && !payload.invoiceNumber.trim()) {
      return HttpResponse.json({ message: '确认开具时必须填写发票号码' }, { status: 400 })
    }
    const now = formatDateTime(new Date())
    const recordSerial = getNextRecordSerial()
    const invoiceSerial = getNextInvoiceSerial()
    const record: InvoiceRecord = {
      id: `IR${String(recordSerial).padStart(3, '0')}`,
      invoiceNo: `INV${String(invoiceSerial).padStart(3, '0')}`,
      orderId,
      recordKind: 'invoice',
      relatedRecordId: null,
      amount: payload.amount,
      invoiceType: payload.invoiceType,
      invoiceTitle: payload.invoiceTitle,
      taxId: payload.taxId,
      invoiceDate: payload.invoiceDate,
      invoiceNumber: payload.invoiceNumber,
      invoiceCode: payload.invoiceCode,
      itemName: payload.itemName,
      taxRate: payload.taxRate,
      totalWithTax: payload.totalWithTax,
      attachment: payload.attachment,
      operator: payload.operator,
      remark: payload.remark,
      status: payload.status,
      createdAt: now,
      updatedAt: now,
      issuedAt: payload.status === 'issued' ? now : null,
      issuedBy: payload.status === 'issued' ? payload.operator : null,
      voidedAt: null,
      voidedBy: null,
      voidReason: '',
      reversedAt: null,
      reversedBy: null,
      reverseReason: '',
    }
    invoiceRecords.unshift(record)
    if (payload.status === 'issued' && payload.remark.startsWith('快捷登记：')) {
      order.workflowStatus = null
    }
    const action = payload.status === 'issued' ? '新增并确认发票开具' : '新增开票草稿'
    const completedText = payload.status === 'issued'
      && getInvoicedAmount(orderId) >= order.invoiceAmount ? '，已全部开票' : ''
    addActivity(orderId, payload.operator, action, `金额：¥ ${formatAmount(payload.amount)}${completedText}`, payload.status === 'issued' ? 'success' : 'warning')
    return HttpResponse.json(record, { status: 201 })
  }),
  http.patch('/api/invoice-records/:id', async ({ params, request }) => {
    await delay(360)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '发票记录不存在' }, { status: 404 })
    if (record.status !== 'draft') return HttpResponse.json({ message: '只有草稿可以编辑' }, { status: 400 })
    const payload = await request.json() as UpdateInvoiceDraftPayload
    const order = findOrder(record.orderId)
    if (!order) return HttpResponse.json({ message: '开票订单不存在' }, { status: 404 })
    if (!payload.amount || payload.amount <= 0 || payload.amount > buildOrderItem(order).remainingInvoiceAmount) {
      return HttpResponse.json({ message: `开票金额不能超过剩余待开金额 ¥ ${formatAmount(buildOrderItem(order).remainingInvoiceAmount)}` }, { status: 400 })
    }
    Object.assign(record, payload, { updatedAt: formatDateTime(new Date()) })
    addActivity(record.orderId, payload.operator, '编辑开票草稿', `${record.invoiceNo}，金额：¥ ${formatAmount(record.amount)}`, 'default')
    return HttpResponse.json(record)
  }),
  http.delete('/api/invoice-records/:id', async ({ params, request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const index = invoiceRecords.findIndex((record) => record.id === String(params.id))
    if (index < 0) return HttpResponse.json({ message: '发票记录不存在' }, { status: 404 })
    const record = invoiceRecords[index]
    if (record.status !== 'draft') return HttpResponse.json({ message: '只有草稿可以删除' }, { status: 400 })
    invoiceRecords.splice(index, 1)
    addActivity(record.orderId, '系统管理员', '删除开票草稿', `${record.invoiceNo}，金额：¥ ${formatAmount(record.amount)}`, 'default')
    return new HttpResponse(null, { status: 204 })
  }),
  http.post('/api/invoice-records/:id/issue', async ({ params, request }) => {
    await delay(400)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '发票记录不存在' }, { status: 404 })
    if (record.status !== 'draft') return HttpResponse.json({ message: '只有草稿可以确认开具' }, { status: 400 })
    if (!record.invoiceNumber.trim()) return HttpResponse.json({ message: '请先补充发票号码再确认开具' }, { status: 400 })
    const order = findOrder(record.orderId)
    if (!order) return HttpResponse.json({ message: '开票订单不存在' }, { status: 404 })
    const remainingAmount = buildOrderItem(order).remainingInvoiceAmount
    if (record.amount > remainingAmount) {
      return HttpResponse.json({ message: `草稿金额超过当前剩余待开金额 ¥ ${formatAmount(remainingAmount)}` }, { status: 400 })
    }
    const now = formatDateTime(new Date())
    record.status = 'issued'
    record.issuedAt = now
    record.issuedBy = '系统管理员'
    record.updatedAt = now
    const completedText = getInvoicedAmount(order.id) >= order.invoiceAmount ? '，已全部开票' : ''
    addActivity(order.id, '系统管理员', '确认发票开具', `${record.invoiceNo}，金额：¥ ${formatAmount(record.amount)}${completedText}`, 'success')
    return HttpResponse.json(record)
  }),
  http.post('/api/invoice-records/:id/void', async ({ params, request }) => {
    await delay(400)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '发票记录不存在' }, { status: 404 })
    if (record.status !== 'issued') return HttpResponse.json({ message: '只有已开具发票可以作废' }, { status: 400 })
    if (getReversedAmount(record.id) > 0) return HttpResponse.json({ message: '该发票已有红冲记录，不能再作废' }, { status: 400 })
    const payload = await request.json() as VoidInvoicePayload
    if (!payload.reason) return HttpResponse.json({ message: '请填写作废原因' }, { status: 400 })
    record.status = 'voided'
    record.voidedAt = `${payload.operationDate} 12:00`
    record.voidedBy = payload.operator
    record.voidReason = payload.reason
    record.remark = payload.remark || record.remark
    record.updatedAt = formatDateTime(new Date())
    addActivity(record.orderId, payload.operator, `作废 ${record.invoiceNo}`, `金额：¥ ${formatAmount(record.amount)}，原因：${payload.reason}`, 'danger')
    return HttpResponse.json(record)
  }),
  http.post('/api/invoice-records/:id/reverse', async ({ params, request }) => {
    await delay(430)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '发票记录不存在' }, { status: 404 })
    if (record.recordKind !== 'invoice' || record.status !== 'issued') {
      return HttpResponse.json({ message: '只有有效已开具发票可以红冲' }, { status: 400 })
    }
    const payload = await request.json() as ReverseInvoicePayload
    const reversibleAmount = record.amount - getReversedAmount(record.id)
    if (!payload.amount || payload.amount <= 0 || payload.amount > reversibleAmount) {
      return HttpResponse.json({ message: `红冲金额不能超过当前可红冲金额 ¥ ${formatAmount(reversibleAmount)}` }, { status: 400 })
    }
    const now = formatDateTime(new Date())
    const reverseCount = invoiceRecords.filter((item) => item.recordKind === 'reversal').length + 1
    const reverseRecord: InvoiceRecord = {
      id: `IR${String(getNextRecordSerial()).padStart(3, '0')}`,
      invoiceNo: `REV${String(reverseCount).padStart(3, '0')}`,
      orderId: record.orderId,
      recordKind: 'reversal',
      relatedRecordId: record.id,
      amount: -payload.amount,
      invoiceType: record.invoiceType,
      invoiceTitle: record.invoiceTitle,
      taxId: record.taxId,
      invoiceDate: payload.reverseDate,
      invoiceNumber: `RC-${record.invoiceNumber || record.invoiceNo}`,
      invoiceCode: record.invoiceCode,
      itemName: `关联 ${record.invoiceNo} 红冲`,
      taxRate: record.taxRate,
      totalWithTax: -payload.amount,
      attachment: payload.voucher,
      operator: payload.operator,
      remark: payload.remark,
      status: 'reversed',
      createdAt: now,
      updatedAt: now,
      issuedAt: now,
      issuedBy: payload.operator,
      voidedAt: null,
      voidedBy: null,
      voidReason: '',
      reversedAt: `${payload.reverseDate} 12:00`,
      reversedBy: payload.operator,
      reverseReason: payload.reason,
    }
    invoiceRecords.unshift(reverseRecord)
    record.reversedAt = reverseRecord.reversedAt
    record.reversedBy = payload.operator
    record.reverseReason = payload.reason
    record.updatedAt = now
    if (payload.amount >= reversibleAmount) record.status = 'reversed'
    addActivity(record.orderId, payload.operator, `红冲 ${record.invoiceNo}`, `金额：¥ ${formatAmount(payload.amount)}${payload.voucher ? `，凭证：${payload.voucher.name}` : ''}`, 'danger')
    return HttpResponse.json(reverseRecord, { status: 201 })
  }),
  http.get('/api/orders/:id/invoice-activities', async ({ params, request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const items = invoiceActivities
      .filter((activity) => activity.orderId === String(params.id))
      .slice()
      .sort((left, right) => right.time.localeCompare(left.time))
    return HttpResponse.json(items)
  }),
]

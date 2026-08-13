import { delay, http, HttpResponse } from 'msw'
import type {
  CollectionReminder,
  CreateCollectionReminderPayload,
  CreatePaymentRecordPayload,
  DueStatus,
  InvoiceStatus,
  PaymentActivity,
  PaymentRecord,
  PaymentStatus,
  ReceivableDueDateRevision,
  ReceivableDetail,
  ReceivableOrderListItem,
  ReceivableOrdersResponse,
  ReceivableSummary,
  ReceivableTab,
  UpdatePaymentRecordPayload,
} from '../types/receivables'
import { getReceivableAfterSalesDueInfo } from './afterSales'
import { getReceivableShippingInfo } from './shipping'

interface ReceivableOrderState {
  id: string
  orderNo: string
  customerName: string
  productName: string
  orderAmount: number
  receivableAmount: number
  dueDate: string
  financeOwner: string
  invoiceStatus: InvoiceStatus
}

const receivableOrders: ReceivableOrderState[] = [
  { id: 'O001', orderNo: 'HT202608001', customerName: '广州市星河设备有限公司', productName: '智能装配工作台', orderAmount: 50000, receivableAmount: 50000, dueDate: '2026-08-20', financeOwner: '张三', invoiceStatus: 'unissued' },
  { id: 'O002', orderNo: 'HT202608005', customerName: '佛山市华南智造有限公司', productName: '精密控制柜', orderAmount: 120000, receivableAmount: 120000, dueDate: '2026-08-08', financeOwner: '李四', invoiceStatus: 'partial' },
  { id: 'O003', orderNo: 'HT202608008', customerName: '深圳市远拓自动化有限公司', productName: '自动化输送单元', orderAmount: 80000, receivableAmount: 80000, dueDate: '2026-08-14', financeOwner: '张三', invoiceStatus: 'unissued' },
  { id: 'O004', orderNo: 'HT202608012', customerName: '东莞市启明工业科技有限公司', productName: '工装夹具套件', orderAmount: 45000, receivableAmount: 45000, dueDate: '2026-08-06', financeOwner: '王敏', invoiceStatus: 'unissued' },
  { id: 'O005', orderNo: 'HT202607026', customerName: '珠海市新锐机电有限公司', productName: '电气控制模块', orderAmount: 100000, receivableAmount: 100000, dueDate: '2026-08-09', financeOwner: '李四', invoiceStatus: 'partial' },
  { id: 'O006', orderNo: 'HT202607018', customerName: '中山市汇达装备有限公司', productName: '视觉检测工作站', orderAmount: 260000, receivableAmount: 260000, dueDate: '2026-07-30', financeOwner: '王敏', invoiceStatus: 'invoiced' },
  { id: 'O007', orderNo: 'HT202608016', customerName: '惠州市科锐制造有限公司', productName: '伺服压装设备', orderAmount: 68000, receivableAmount: 68000, dueDate: '2026-08-30', financeOwner: '张三', invoiceStatus: 'unissued' },
  { id: 'O008', orderNo: 'HT202608021', customerName: '江门市恒力机械有限公司', productName: '非标测试治具', orderAmount: 32000, receivableAmount: 32000, dueDate: '2026-08-03', financeOwner: '赵宁', invoiceStatus: 'unissued' },
  { id: 'O009', orderNo: 'HT202608025', customerName: '佛山市联创自动化有限公司', productName: '智能检测治具', orderAmount: 90000, receivableAmount: 90000, dueDate: '2026-08-16', financeOwner: '赵宁', invoiceStatus: 'unissued' },
  { id: 'O010', orderNo: 'HT202607011', customerName: '深圳市鼎盛工业有限公司', productName: '高精度定位平台', orderAmount: 150000, receivableAmount: 150000, dueDate: '2026-07-25', financeOwner: '李四', invoiceStatus: 'partial' },
]

const paymentRecords: PaymentRecord[] = [
  { id: 'P001', paymentNo: 'PAY001', orderId: 'O001', amount: 20000, paymentDate: '2026-08-01', payerName: '广州市星河设备有限公司', paymentMethod: 'bank_transfer', transactionNo: '20260801001', receivingAccount: '中国银行 6216 **** 8801', voucher: { uid: 'V001', name: '星河设备首付款.pdf', size: 284500, type: 'application/pdf' }, operator: '张三', remark: '订单首笔收款', status: 'confirmed', createdAt: '2026-08-01 10:20', confirmedAt: '2026-08-01 11:05', confirmedBy: '李四', cancelledAt: null, cancelledBy: null },
  { id: 'P002', paymentNo: 'PAY002', orderId: 'O001', amount: 10000, paymentDate: '2026-08-09', payerName: '广州市星河设备有限公司', paymentMethod: 'bank_transfer', transactionNo: '20260809018', receivingAccount: '中国银行 6216 **** 8801', voucher: { uid: 'V002', name: '星河设备付款回单-0809.pdf', size: 192300, type: 'application/pdf' }, operator: '张三', remark: '等待银行到账确认', status: 'pending', createdAt: '2026-08-09 14:20', confirmedAt: null, confirmedBy: null, cancelledAt: null, cancelledBy: null },
  { id: 'P003', paymentNo: 'PAY003', orderId: 'O002', amount: 50000, paymentDate: '2026-07-28', payerName: '佛山市华南智造有限公司', paymentMethod: 'bank_transfer', transactionNo: '20260728006', receivingAccount: '招商银行 7559 **** 3022', voucher: { uid: 'V003', name: '华南智造付款凭证.jpg', size: 326800, type: 'image/jpeg' }, operator: '李四', remark: '', status: 'confirmed', createdAt: '2026-07-28 16:10', confirmedAt: '2026-07-28 16:35', confirmedBy: '王敏', cancelledAt: null, cancelledBy: null },
  { id: 'P004', paymentNo: 'PAY004', orderId: 'O004', amount: 45000, paymentDate: '2026-08-05', payerName: '东莞市启明工业科技有限公司', paymentMethod: 'bank_transfer', transactionNo: '20260805023', receivingAccount: '中国银行 6216 **** 8801', voucher: { uid: 'V004', name: '启明工业尾款.pdf', size: 245600, type: 'application/pdf' }, operator: '王敏', remark: '全额到账', status: 'confirmed', createdAt: '2026-08-05 15:40', confirmedAt: '2026-08-05 16:02', confirmedBy: '王敏', cancelledAt: null, cancelledBy: null },
  { id: 'P005', paymentNo: 'PAY005', orderId: 'O005', amount: 20000, paymentDate: '2026-08-01', payerName: '珠海市新锐机电有限公司', paymentMethod: 'bank_transfer', transactionNo: '20260801031', receivingAccount: '招商银行 7559 **** 3022', voucher: { uid: 'V005', name: '新锐机电第一期.pdf', size: 186000, type: 'application/pdf' }, operator: '李四', remark: '第1次收款', status: 'confirmed', createdAt: '2026-08-01 09:15', confirmedAt: '2026-08-01 09:40', confirmedBy: '王敏', cancelledAt: null, cancelledBy: null },
  { id: 'P006', paymentNo: 'PAY006', orderId: 'O005', amount: 30000, paymentDate: '2026-08-05', payerName: '珠海市新锐机电有限公司', paymentMethod: 'bank_transfer', transactionNo: '20260805042', receivingAccount: '招商银行 7559 **** 3022', voucher: { uid: 'V006', name: '新锐机电第二期.pdf', size: 201400, type: 'application/pdf' }, operator: '李四', remark: '第2次收款', status: 'confirmed', createdAt: '2026-08-05 10:50', confirmedAt: '2026-08-05 11:12', confirmedBy: '王敏', cancelledAt: null, cancelledBy: null },
  { id: 'P007', paymentNo: 'PAY007', orderId: 'O005', amount: 30000, paymentDate: '2026-08-08', payerName: '珠海市新锐机电有限公司', paymentMethod: 'cheque', transactionNo: 'CHQ2026080809', receivingAccount: '财务票据账户', voucher: { uid: 'V007', name: '新锐机电支票扫描件.jpg', size: 435600, type: 'image/jpeg' }, operator: '张三', remark: '第3次收款', status: 'confirmed', createdAt: '2026-08-08 13:25', confirmedAt: '2026-08-08 15:10', confirmedBy: '李四', cancelledAt: null, cancelledBy: null },
  { id: 'P008', paymentNo: 'PAY008', orderId: 'O005', amount: 10000, paymentDate: '2026-08-09', payerName: '珠海市新锐机电有限公司', paymentMethod: 'bank_transfer', transactionNo: '20260809041', receivingAccount: '招商银行 7559 **** 3022', voucher: { uid: 'V008', name: '新锐机电第三期补款.pdf', size: 174500, type: 'application/pdf' }, operator: '张三', remark: '待确认', status: 'pending', createdAt: '2026-08-09 16:35', confirmedAt: null, confirmedBy: null, cancelledAt: null, cancelledBy: null },
  { id: 'P009', paymentNo: 'PAY009', orderId: 'O006', amount: 260000, paymentDate: '2026-07-25', payerName: '中山市汇达装备有限公司', paymentMethod: 'bank_transfer', transactionNo: '20260725003', receivingAccount: '中国银行 6216 **** 8801', voucher: { uid: 'V009', name: '汇达装备全款.pdf', size: 329400, type: 'application/pdf' }, operator: '王敏', remark: '全额收款', status: 'confirmed', createdAt: '2026-07-25 14:10', confirmedAt: '2026-07-25 14:32', confirmedBy: '王敏', cancelledAt: null, cancelledBy: null },
  { id: 'P010', paymentNo: 'PAY010', orderId: 'O008', amount: 15000, paymentDate: '2026-07-30', payerName: '江门市恒力机械有限公司', paymentMethod: 'bank_transfer', transactionNo: '20260730027', receivingAccount: '中国银行 6216 **** 8801', voucher: { uid: 'V010', name: '恒力机械首款.pdf', size: 162200, type: 'application/pdf' }, operator: '赵宁', remark: '', status: 'confirmed', createdAt: '2026-07-30 11:40', confirmedAt: '2026-07-30 13:15', confirmedBy: '李四', cancelledAt: null, cancelledBy: null },
  { id: 'P011', paymentNo: 'PAY011', orderId: 'O009', amount: 30000, paymentDate: '2026-08-09', payerName: '广州市朗越科技有限公司', paymentMethod: 'bank_transfer', transactionNo: '20260809066', receivingAccount: '中国银行 6216 **** 8801', voucher: { uid: 'V011', name: '朗越科技付款回单.pdf', size: 203100, type: 'application/pdf' }, operator: '赵宁', remark: '银行流水待核对', status: 'pending', createdAt: '2026-08-09 17:05', confirmedAt: null, confirmedBy: null, cancelledAt: null, cancelledBy: null },
  { id: 'P012', paymentNo: 'PAY012', orderId: 'O010', amount: 150000, paymentDate: '2026-07-22', payerName: '深圳市鼎盛工业有限公司', paymentMethod: 'bank_transfer', transactionNo: '20260722012', receivingAccount: '招商银行 7559 **** 3022', voucher: { uid: 'V012', name: '鼎盛工业全款凭证.pdf', size: 290800, type: 'application/pdf' }, operator: '李四', remark: '', status: 'confirmed', createdAt: '2026-07-22 10:10', confirmedAt: '2026-07-22 10:45', confirmedBy: '王敏', cancelledAt: null, cancelledBy: null },
]

const collectionReminders: CollectionReminder[] = [
  { id: 'C001', orderId: 'O002', method: 'phone', contactName: '周经理', contactedAt: '2026-08-09 14:20', content: '沟通逾期款项的付款安排', customerFeedback: '预计本周五付款', nextFollowUpDate: '2026-08-12', operator: '张三', remark: '', createdAt: '2026-08-09 14:20' },
  { id: 'C002', orderId: 'O002', method: 'wechat', contactName: '周经理', contactedAt: '2026-08-05 10:30', content: '到期前提醒付款', customerFeedback: '财务正在审批', nextFollowUpDate: '2026-08-09', operator: '李四', remark: '', createdAt: '2026-08-05 10:30' },
  { id: 'C003', orderId: 'O003', method: 'email', contactName: '陈主管', contactedAt: '2026-08-08 15:10', content: '发送到期提醒及收款账户信息', customerFeedback: '已转交财务安排', nextFollowUpDate: '2026-08-13', operator: '张三', remark: '', createdAt: '2026-08-08 15:10' },
  { id: 'C004', orderId: 'O005', method: 'phone', contactName: '黄总', contactedAt: '2026-08-10 09:10', content: '跟进剩余尾款', customerFeedback: '已安排支付一万元，余款下周支付', nextFollowUpDate: '2026-08-14', operator: '张三', remark: '', createdAt: '2026-08-10 09:10' },
  { id: 'C005', orderId: 'O008', method: 'wechat', contactName: '梁女士', contactedAt: '2026-08-09 11:20', content: '跟进已逾期尾款', customerFeedback: '等待项目验收流程完成', nextFollowUpDate: '2026-08-11', operator: '赵宁', remark: '需销售协同跟进', createdAt: '2026-08-09 11:20' },
]

const paymentActivities: PaymentActivity[] = [
  { id: 'A001', orderId: 'O001', time: '2026-08-09 14:20', operator: '张三', action: '登记收款', detail: '金额：¥ 10,000.00，记录待确认', tone: 'warning' },
  { id: 'A002', orderId: 'O001', time: '2026-08-01 11:05', operator: '李四', action: '确认到账', detail: '金额：¥ 20,000.00', tone: 'success' },
  { id: 'A003', orderId: 'O001', time: '2026-08-01 10:20', operator: '张三', action: '登记收款', detail: '金额：¥ 20,000.00', tone: 'default' },
  { id: 'A004', orderId: 'O002', time: '2026-08-09 14:20', operator: '张三', action: '创建催款记录', detail: '电话催款，客户预计本周五付款', tone: 'danger' },
  { id: 'A005', orderId: 'O002', time: '2026-07-28 16:35', operator: '王敏', action: '确认到账', detail: '金额：¥ 50,000.00', tone: 'success' },
  { id: 'A006', orderId: 'O003', time: '2026-08-08 15:10', operator: '张三', action: '创建催款记录', detail: '邮件发送到期提醒', tone: 'warning' },
  { id: 'A007', orderId: 'O004', time: '2026-08-05 16:02', operator: '王敏', action: '确认到账', detail: '金额：¥ 45,000.00，已全部收款', tone: 'success' },
  { id: 'A008', orderId: 'O005', time: '2026-08-10 09:10', operator: '张三', action: '创建催款记录', detail: '电话跟进剩余尾款', tone: 'danger' },
  { id: 'A009', orderId: 'O005', time: '2026-08-09 16:35', operator: '张三', action: '登记收款', detail: '金额：¥ 10,000.00，记录待确认', tone: 'warning' },
  { id: 'A010', orderId: 'O006', time: '2026-07-25 14:32', operator: '王敏', action: '确认到账', detail: '金额：¥ 260,000.00，已满足收款条件', tone: 'success' },
  { id: 'A011', orderId: 'O008', time: '2026-08-09 11:20', operator: '赵宁', action: '创建催款记录', detail: '微信跟进已逾期尾款', tone: 'danger' },
  { id: 'A012', orderId: 'O009', time: '2026-08-09 17:05', operator: '赵宁', action: '登记收款', detail: '金额：¥ 30,000.00，记录待确认', tone: 'warning' },
  { id: 'A013', orderId: 'O010', time: '2026-07-22 10:45', operator: '王敏', action: '确认到账', detail: '金额：¥ 150,000.00，已全部收款', tone: 'success' },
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

const getOrderRecords = (orderId: string): PaymentRecord[] =>
  paymentRecords.filter((record) => record.orderId === orderId)

const getReceivedAmount = (orderId: string): number =>
  getOrderRecords(orderId)
    .filter((record) => record.status === 'confirmed')
    .reduce((sum, record) => sum + record.amount, 0)

const getPendingAmount = (orderId: string): number =>
  getOrderRecords(orderId)
    .filter((record) => record.status === 'pending')
    .reduce((sum, record) => sum + record.amount, 0)

const getPaymentStatus = (receivableAmount: number, receivedAmount: number): PaymentStatus => {
  if (receivedAmount >= receivableAmount) return 'paid'
  if (receivedAmount > 0) return 'partial'
  return 'unpaid'
}

const getDueMeta = (dueDate: string, outstandingAmount: number): {
  dueStatus: DueStatus
  dueDayCount: number
} => {
  if (outstandingAmount <= 0) return { dueStatus: 'not_due', dueDayCount: 0 }
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(`${dueDate}T00:00:00`)
  const dayDifference = Math.round((due.getTime() - today.getTime()) / 86400000)
  if (dayDifference < 0) return { dueStatus: 'overdue', dueDayCount: Math.abs(dayDifference) }
  if (dayDifference <= 7) return { dueStatus: 'due_soon', dueDayCount: dayDifference }
  return { dueStatus: 'not_due', dueDayCount: dayDifference }
}

const buildOrderItem = (order: ReceivableOrderState): ReceivableOrderListItem => {
  const receivedAmount = getReceivedAmount(order.id)
  const pendingAmount = getPendingAmount(order.id)
  const outstandingAmount = Math.max(order.receivableAmount - receivedAmount, 0)
  const afterSalesDueInfo = getReceivableAfterSalesDueInfo(order.id)
  const dueDateHistory: ReceivableDueDateRevision[] = [{
    sequence: 1,
    date: order.dueDate,
    source: 'contract',
    sourceNo: null,
    reason: '合同约定到期日期',
  }]
  let effectiveDueDate = order.dueDate
  afterSalesDueInfo.forEach((afterSales) => {
    if (afterSales.nextDeliveryDate <= effectiveDueDate) return
    effectiveDueDate = afterSales.nextDeliveryDate
    dueDateHistory.push({
      sequence: dueDateHistory.length + 1,
      date: afterSales.nextDeliveryDate,
      source: 'after_sales',
      sourceNo: afterSales.afterSalesNo,
      reason: `${afterSales.typeLabel}售后下次交付`,
    })
  })
  const extendedAfterSalesNos = new Set(dueDateHistory.map((revision) => revision.sourceNo).filter(Boolean))
  const linkedAfterSales = afterSalesDueInfo.map((afterSales) => ({
    ...afterSales,
    extendsDueDate: extendedAfterSalesNos.has(afterSales.afterSalesNo),
  }))
  const dueMeta = getDueMeta(effectiveDueDate, outstandingAmount)
  const shippingInfo = getReceivableShippingInfo(order.id, order.orderNo)
  const latestPaymentAt = getOrderRecords(order.id)
    .filter((record) => record.status !== 'cancelled')
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0]?.createdAt ?? null

  return {
    id: order.id,
    orderNo: order.orderNo,
    customerName: order.customerName,
    productName: order.productName,
    receivableAmount: order.receivableAmount,
    receivedAmount,
    pendingAmount,
    outstandingAmount,
    paymentStatus: getPaymentStatus(order.receivableAmount, receivedAmount),
    dueStatus: dueMeta.dueStatus,
    dueDate: effectiveDueDate,
    originalDueDate: order.dueDate,
    dueDateSequence: dueDateHistory.length,
    dueDateHistory,
    dueDayCount: dueMeta.dueDayCount,
    hasAfterSalesExtension: dueDateHistory.length > 1,
    linkedAfterSales,
    ...shippingInfo,
    latestPaymentAt,
    financeOwner: order.financeOwner,
    invoiceStatus: order.invoiceStatus,
  }
}

const getSummary = (): ReceivableSummary => {
  const items = receivableOrders.map(buildOrderItem)
  return {
    unpaidOrderCount: items.filter((item) => item.paymentStatus === 'unpaid').length,
    partialOrderCount: items.filter((item) => item.paymentStatus === 'partial').length,
    paidOrderCount: items.filter((item) => item.paymentStatus === 'paid').length,
    overdueOrderCount: items.filter((item) => item.dueStatus === 'overdue').length,
    notOverdueOrderCount: items.filter((item) => item.outstandingAmount > 0 && item.dueStatus !== 'overdue').length,
  }
}

const matchesTab = (item: ReceivableOrderListItem, tab: ReceivableTab | null): boolean => {
  if (!tab) return true
  if (tab === 'unpaid') return item.paymentStatus === 'unpaid'
  if (tab === 'partial') return item.paymentStatus === 'partial'
  if (tab === 'paid') return item.paymentStatus === 'paid'
  if (tab === 'overdue') return item.outstandingAmount > 0 && item.dueStatus === 'overdue'
  return item.outstandingAmount > 0 && item.dueStatus !== 'overdue'
}

const addActivity = (
  orderId: string,
  operator: string,
  action: string,
  detail: string,
  tone: PaymentActivity['tone'],
): void => {
  paymentActivities.unshift({
    id: `A${String(paymentActivities.length + 1).padStart(3, '0')}`,
    orderId,
    time: formatDateTime(new Date()),
    operator,
    action,
    detail,
    tone,
  })
}

const findRecord = (recordId: string): PaymentRecord | undefined =>
  paymentRecords.find((record) => record.id === recordId)

export const receivableHandlers = [
  http.get('/api/receivables/summary', async ({ request }) => {
    await delay(360)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(getSummary())
  }),
  http.get('/api/receivables/orders', async ({ request }) => {
    await delay(460)
    if (!isAuthorized(request)) return unauthorized()

    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const paymentStatus = url.searchParams.get('paymentStatus') as PaymentStatus | null
    const dueStatus = url.searchParams.get('dueStatus') as DueStatus | null
    const financeOwner = url.searchParams.get('financeOwner')
    const dueDateStart = url.searchParams.get('dueDateStart')
    const dueDateEnd = url.searchParams.get('dueDateEnd')
    const tab = url.searchParams.get('tab') as ReceivableTab | null
    const page = Number(url.searchParams.get('page') ?? 1)
    const pageSize = Number(url.searchParams.get('pageSize') ?? 8)

    const filtered = receivableOrders.map(buildOrderItem).filter((item) => {
      const matchesKeyword = !keyword || [item.orderNo, item.customerName, item.productName]
        .some((value) => value.toLowerCase().includes(keyword))
      return matchesKeyword
        && (!paymentStatus || item.paymentStatus === paymentStatus)
        && (!dueStatus || item.dueStatus === dueStatus)
        && (!financeOwner || item.financeOwner === financeOwner)
        && (!dueDateStart || item.dueDate >= dueDateStart)
        && (!dueDateEnd || item.dueDate <= dueDateEnd)
        && matchesTab(item, tab)
    })
    const start = (page - 1) * pageSize
    const response: ReceivableOrdersResponse = {
      items: filtered.slice(start, start + pageSize),
      total: filtered.length,
      page,
      pageSize,
    }
    return HttpResponse.json(response)
  }),
  http.get('/api/orders/:id/receivable', async ({ params, request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const order = receivableOrders.find((item) => item.id === String(params.id))
    if (!order) return HttpResponse.json({ message: '收款订单不存在' }, { status: 404 })
    const detail: ReceivableDetail = { ...buildOrderItem(order), orderAmount: order.orderAmount }
    return HttpResponse.json(detail)
  }),
  http.get('/api/orders/:id/payment-records', async ({ params, request }) => {
    await delay(280)
    if (!isAuthorized(request)) return unauthorized()
    const records = getOrderRecords(String(params.id))
      .slice()
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    return HttpResponse.json(records)
  }),
  http.post<{ id: string }, CreatePaymentRecordPayload>('/api/orders/:id/payment-records', async ({ params, request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    const order = receivableOrders.find((item) => item.id === orderId)
    if (!order) return HttpResponse.json({ message: '收款订单不存在' }, { status: 404 })
    const payload = await request.json()
    if (!payload.amount || payload.amount <= 0) {
      return HttpResponse.json({ message: '收款金额必须大于 0' }, { status: 400 })
    }
    const now = formatDateTime(new Date())
    const record: PaymentRecord = {
      id: `P${String(paymentRecords.length + 1).padStart(3, '0')}`,
      paymentNo: `PAY${String(paymentRecords.length + 1).padStart(3, '0')}`,
      orderId,
      ...payload,
      status: 'pending',
      createdAt: now,
      confirmedAt: null,
      confirmedBy: null,
      cancelledAt: null,
      cancelledBy: null,
    }
    paymentRecords.unshift(record)
    addActivity(orderId, payload.operator, '登记收款', `金额：¥ ${formatAmount(payload.amount)}，记录待确认`, 'warning')
    return HttpResponse.json(record, { status: 201 })
  }),
  http.patch<{ id: string }, UpdatePaymentRecordPayload>('/api/payment-records/:id', async ({ params, request }) => {
    await delay(380)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '收款记录不存在' }, { status: 404 })
    if (record.status !== 'pending') {
      return HttpResponse.json({ message: '只有待确认记录可以编辑' }, { status: 400 })
    }
    const payload = await request.json()
    Object.assign(record, payload)
    addActivity(record.orderId, record.operator, '编辑收款记录', `记录 ${record.paymentNo}，金额：¥ ${formatAmount(record.amount)}`, 'default')
    return HttpResponse.json(record)
  }),
  http.post('/api/payment-records/:id/confirm', async ({ params, request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '收款记录不存在' }, { status: 404 })
    if (record.status !== 'pending') {
      return HttpResponse.json({ message: '该记录当前不可确认' }, { status: 400 })
    }
    const now = formatDateTime(new Date())
    record.status = 'confirmed'
    record.confirmedAt = now
    record.confirmedBy = '系统管理员'
    const order = receivableOrders.find((item) => item.id === record.orderId)
    const receivedAmount = order ? getReceivedAmount(order.id) : 0
    const completedText = order && receivedAmount >= order.receivableAmount ? '，已全部收款' : ''
    addActivity(record.orderId, '系统管理员', '确认到账', `金额：¥ ${formatAmount(record.amount)}${completedText}`, 'success')
    return HttpResponse.json(record)
  }),
  http.post('/api/payment-records/:id/cancel', async ({ params, request }) => {
    await delay(360)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '收款记录不存在' }, { status: 404 })
    if (record.status !== 'pending') {
      return HttpResponse.json({ message: '只有待确认记录可以撤销' }, { status: 400 })
    }
    const now = formatDateTime(new Date())
    record.status = 'cancelled'
    record.cancelledAt = now
    record.cancelledBy = '系统管理员'
    addActivity(record.orderId, '系统管理员', '撤销收款记录', `记录 ${record.paymentNo}，金额：¥ ${formatAmount(record.amount)}`, 'default')
    return HttpResponse.json(record)
  }),
  http.get('/api/orders/:id/collection-reminders', async ({ params, request }) => {
    await delay(280)
    if (!isAuthorized(request)) return unauthorized()
    const items = collectionReminders
      .filter((item) => item.orderId === String(params.id))
      .slice()
      .sort((left, right) => right.contactedAt.localeCompare(left.contactedAt))
    return HttpResponse.json(items)
  }),
  http.post<{ id: string }, CreateCollectionReminderPayload>('/api/orders/:id/collection-reminders', async ({ params, request }) => {
    await delay(400)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    if (!receivableOrders.some((item) => item.id === orderId)) {
      return HttpResponse.json({ message: '收款订单不存在' }, { status: 404 })
    }
    const payload = await request.json()
    const reminder: CollectionReminder = {
      id: `C${String(collectionReminders.length + 1).padStart(3, '0')}`,
      orderId,
      ...payload,
      createdAt: formatDateTime(new Date()),
    }
    collectionReminders.unshift(reminder)
    addActivity(orderId, payload.operator, '创建催款记录', payload.customerFeedback || payload.content, 'warning')
    return HttpResponse.json(reminder, { status: 201 })
  }),
  http.get('/api/orders/:id/payment-activities', async ({ params, request }) => {
    await delay(280)
    if (!isAuthorized(request)) return unauthorized()
    const items = paymentActivities
      .filter((item) => item.orderId === String(params.id))
      .slice()
      .sort((left, right) => right.time.localeCompare(left.time))
    return HttpResponse.json(items)
  }),
]

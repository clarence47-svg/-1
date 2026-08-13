import { delay, http, HttpResponse } from 'msw'
import type {
  DrawingPayload,
  MaterialPayload,
  TechnicalActivity,
  TechnicalDrawing,
  TechnicalMaterial,
  TechnicalPreparationDetail,
  TechnicalPreparationListItem,
  TechnicalPreparationListResponse,
  TechnicalPreparationStatus,
  TechnicalSectionKey,
  TechnicalSectionStatus,
  TechnicalVersion,
} from '../types/technicalPreparation'
import type { AfterSalesType } from '../types/afterSales'
import {
  emitAfterSalesTechnicalConfirmed,
  getAfterSalesSourceLabel,
} from './afterSalesWorkflow'

interface TechnicalPreparationState extends TechnicalPreparationListItem {
  materialVersion: string
  drawingVersion: string
  activities: TechnicalActivity[]
}

const preparations: TechnicalPreparationState[] = [
  {
    id: 'O001',
    orderNo: 'HT202608001',
    customerName: '广州市星河设备有限公司',
    productName: '智能装配工作台',
    contractQuantity: 100,
    executionQuantity: 110,
    materialStatus: 'confirmed',
    materialUpdatedAt: '2026-08-09 11:10',
    drawingStatus: 'confirmed',
    drawingUpdatedAt: '2026-08-09 10:20',
    status: 'confirmed',
    technicalVersion: 'V2',
    owner: '张工',
    updatedAt: '2026-08-09 14:30',
    materialVersion: 'M2',
    drawingVersion: 'D2',
    activities: [
      { id: 'TA001', time: '2026-08-09 14:30', operator: '张工', content: '技术准备确认完成，进入生产管理' },
      { id: 'TA002', time: '2026-08-09 11:10', operator: '张工', content: '修改铝型材规格并完成确认' },
      { id: 'TA003', time: '2026-08-09 10:20', operator: '张工', content: '上传 drawing-v2.pdf' },
    ],
  },
  {
    id: 'O002',
    orderNo: 'HT202608005',
    customerName: '佛山市华南智造有限公司',
    productName: '精密控制柜',
    contractQuantity: 80,
    executionQuantity: 80,
    materialStatus: 'confirmed',
    materialUpdatedAt: '2026-08-08 16:20',
    drawingStatus: 'partial',
    drawingUpdatedAt: '2026-08-09 09:45',
    status: 'inProgress',
    technicalVersion: null,
    owner: '刘工',
    updatedAt: '2026-08-09 09:45',
    materialVersion: 'M1',
    drawingVersion: 'D0',
    activities: [
      { id: 'TA004', time: '2026-08-09 09:45', operator: '刘工', content: '上传柜体结构图，等待确认' },
      { id: 'TA005', time: '2026-08-08 16:20', operator: '刘工', content: '原材料清单确认完成' },
    ],
  },
  {
    id: 'O003',
    orderNo: 'HT202608008',
    customerName: '深圳市远拓自动化有限公司',
    productName: '自动化输送单元',
    contractQuantity: 100,
    executionQuantity: 100,
    materialStatus: 'confirmed',
    materialUpdatedAt: '2026-08-08 15:30',
    drawingStatus: 'pending',
    drawingUpdatedAt: '2026-08-09 10:15',
    status: 'pending',
    technicalVersion: null,
    owner: '王工',
    updatedAt: '2026-08-09 10:15',
    materialVersion: 'M1',
    drawingVersion: 'D0',
    activities: [
      { id: 'TA006', time: '2026-08-09 10:15', operator: '王工', content: '要求补充：图纸' },
      { id: 'TA007', time: '2026-08-08 15:30', operator: '王工', content: '确认原材料清单' },
    ],
  },
  {
    id: 'O004',
    orderNo: 'HT202608012',
    customerName: '东莞市启明工业科技有限公司',
    productName: '工装夹具套件',
    contractQuantity: 50,
    executionQuantity: 50,
    materialStatus: 'pending',
    materialUpdatedAt: null,
    drawingStatus: 'pending',
    drawingUpdatedAt: null,
    status: 'pending',
    technicalVersion: null,
    owner: '陈工',
    updatedAt: '2026-08-08 16:45',
    materialVersion: 'M0',
    drawingVersion: 'D0',
    activities: [
      { id: 'TA008', time: '2026-08-08 16:45', operator: '系统管理员', content: '订单进入技术准备' },
    ],
  },
  {
    id: 'O005',
    orderNo: 'HT202607026',
    customerName: '珠海市新锐机电有限公司',
    productName: '电气控制模块',
    contractQuantity: 60,
    executionQuantity: 60,
    materialStatus: 'pending',
    materialUpdatedAt: '2026-08-09 12:20',
    drawingStatus: 'confirmed',
    drawingUpdatedAt: '2026-07-21 15:40',
    status: 'pending',
    technicalVersion: 'V1',
    owner: '张工',
    updatedAt: '2026-08-09 12:20',
    materialVersion: 'M1',
    drawingVersion: 'D1',
    activities: [
      { id: 'TA009', time: '2026-08-09 12:20', operator: '张工', content: '修改连接器型号，等待技术确认' },
      { id: 'TA010', time: '2026-07-21 16:10', operator: '张工', content: '技术准备确认完成，进入生产管理' },
    ],
  },
  {
    id: 'O006',
    orderNo: 'HT202607018',
    customerName: '中山市汇达装备有限公司',
    productName: '视觉检测工作站',
    contractQuantity: 30,
    executionQuantity: 30,
    materialStatus: 'confirmed',
    materialUpdatedAt: '2026-07-14 14:20',
    drawingStatus: 'confirmed',
    drawingUpdatedAt: '2026-07-14 15:10',
    status: 'confirmed',
    technicalVersion: 'V1',
    owner: '刘工',
    updatedAt: '2026-07-14 15:30',
    materialVersion: 'M1',
    drawingVersion: 'D1',
    activities: [
      { id: 'TA011', time: '2026-07-14 15:30', operator: '刘工', content: '技术准备确认完成，进入生产管理' },
    ],
  },
  {
    id: 'O007',
    orderNo: 'HT202608016',
    customerName: '惠州市科锐制造有限公司',
    productName: '伺服压装设备',
    contractQuantity: 40,
    executionQuantity: 40,
    materialStatus: 'partial',
    materialUpdatedAt: '2026-08-09 08:40',
    drawingStatus: 'confirmed',
    drawingUpdatedAt: '2026-08-09 09:10',
    status: 'inProgress',
    technicalVersion: null,
    owner: '王工',
    updatedAt: '2026-08-09 09:25',
    materialVersion: 'M0',
    drawingVersion: 'D1',
    activities: [
      { id: 'TA012', time: '2026-08-09 09:25', operator: '王工', content: '更新原材料确认信息' },
      { id: 'TA013', time: '2026-08-09 09:10', operator: '王工', content: '确认总装图纸' },
    ],
  },
  {
    id: 'O008',
    orderNo: 'HT202608021',
    customerName: '江门市恒力机械有限公司',
    productName: '非标测试治具',
    contractQuantity: 25,
    executionQuantity: 25,
    materialStatus: 'pending',
    materialUpdatedAt: null,
    drawingStatus: 'pending',
    drawingUpdatedAt: null,
    status: 'pending',
    technicalVersion: null,
    owner: '陈工',
    updatedAt: '2026-08-09 08:55',
    materialVersion: 'M0',
    drawingVersion: 'D0',
    activities: [
      { id: 'TA014', time: '2026-08-09 08:55', operator: '系统管理员', content: '订单进入技术准备' },
    ],
  },
]

const materialsByOrder: Record<string, TechnicalMaterial[]> = {
  O001: [
    { id: 'TM001', orderId: 'O001', name: '工业铝型材', specification: '6063-T5 40×40', unit: '米', requiredQuantity: 186, remark: '主框架', owner: '张工', status: 'confirmed', updatedAt: '2026-08-09 11:10' },
    { id: 'TM002', orderId: 'O001', name: '冷轧钢板', specification: 'Q235 2.0mm', unit: '张', requiredQuantity: 24, remark: '防护罩', owner: '张工', status: 'confirmed', updatedAt: '2026-08-09 11:10' },
    { id: 'TM003', orderId: 'O001', name: '直线导轨', specification: 'HGR20-1200', unit: '套', requiredQuantity: 110, remark: '随执行数量调整', owner: '张工', status: 'confirmed', updatedAt: '2026-08-09 11:10' },
  ],
  O002: [
    { id: 'TM004', orderId: 'O002', name: '冷轧钢板', specification: 'Q235 1.5mm', unit: '张', requiredQuantity: 80, remark: '柜体', owner: '刘工', status: 'confirmed', updatedAt: '2026-08-08 16:20' },
    { id: 'TM005', orderId: 'O002', name: '安装导轨', specification: 'TH35-7.5', unit: '米', requiredQuantity: 96, remark: '', owner: '刘工', status: 'confirmed', updatedAt: '2026-08-08 16:20' },
  ],
  O003: [
    { id: 'TM006', orderId: 'O003', name: '铝合金型材', specification: '80×40', unit: '米', requiredQuantity: 240, remark: '输送线框架', owner: '王工', status: 'confirmed', updatedAt: '2026-08-08 15:30' },
  ],
  O004: [],
  O005: [
    { id: 'TM007', orderId: 'O005', name: '连接器', specification: 'M12-8P 屏蔽型', unit: '个', requiredQuantity: 120, remark: '型号已变更', owner: '张工', status: 'pending', updatedAt: '2026-08-09 12:20' },
    { id: 'TM008', orderId: 'O005', name: '控制板', specification: 'PCB-A17', unit: '块', requiredQuantity: 60, remark: '', owner: '张工', status: 'confirmed', updatedAt: '2026-07-21 14:30' },
  ],
  O006: [
    { id: 'TM009', orderId: 'O006', name: '工业相机', specification: '500万像素 GigE', unit: '台', requiredQuantity: 30, remark: '', owner: '刘工', status: 'confirmed', updatedAt: '2026-07-14 14:20' },
  ],
  O007: [
    { id: 'TM010', orderId: 'O007', name: '伺服电机', specification: '2kW 带抱闸', unit: '台', requiredQuantity: 40, remark: '', owner: '王工', status: 'confirmed', updatedAt: '2026-08-09 08:30' },
    { id: 'TM011', orderId: 'O007', name: '压力传感器', specification: '0-20kN', unit: '只', requiredQuantity: 40, remark: '待确认接口', owner: '王工', status: 'partial', updatedAt: '2026-08-09 08:40' },
  ],
  O008: [],
}

export const getMockTechnicalMaterials = (orderId: string): TechnicalMaterial[] | undefined =>
  materialsByOrder[orderId]

const drawingsByOrder: Record<string, TechnicalDrawing[]> = {
  O001: [
    { id: 'TD001', orderId: 'O001', name: 'drawing-v2.pdf', version: 'D2.0', uploadedAt: '2026-08-09 10:20', uploader: '张工', owner: '张工', status: 'confirmed', materialIds: ['TM001', 'TM002', 'TM003'] },
    { id: 'TD002', orderId: 'O001', name: '电气接线图-v1.pdf', version: 'D1.0', uploadedAt: '2026-08-02 11:30', uploader: '张工', owner: '张工', status: 'confirmed', materialIds: ['TM003'] },
  ],
  O002: [
    { id: 'TD003', orderId: 'O002', name: '控制柜结构图.pdf', version: 'D1.0', uploadedAt: '2026-08-09 09:45', uploader: '刘工', owner: '刘工', status: 'partial', materialIds: ['TM004', 'TM005'] },
  ],
  O003: [],
  O004: [],
  O005: [
    { id: 'TD004', orderId: 'O005', name: '控制模块总装图.pdf', version: 'D1.0', uploadedAt: '2026-07-21 15:40', uploader: '张工', owner: '张工', status: 'confirmed', materialIds: ['TM007', 'TM008'] },
  ],
  O006: [
    { id: 'TD005', orderId: 'O006', name: '视觉工作站方案图.pdf', version: 'D1.0', uploadedAt: '2026-07-14 15:10', uploader: '刘工', owner: '刘工', status: 'confirmed', materialIds: ['TM009'] },
  ],
  O007: [
    { id: 'TD006', orderId: 'O007', name: '伺服压装设备总装图.pdf', version: 'D1.0', uploadedAt: '2026-08-09 09:10', uploader: '王工', owner: '王工', status: 'confirmed', materialIds: ['TM010', 'TM011'] },
  ],
  O008: [],
}

const versionsByOrder: Record<string, TechnicalVersion[]> = {
  O001: [
    { id: 'TV001', orderId: 'O001', version: 'V1', confirmedBy: '张工', confirmedAt: '2026-08-02 14:10', materialVersion: 'M1', drawingVersion: 'D1' },
    { id: 'TV002', orderId: 'O001', version: 'V2', confirmedBy: '张工', confirmedAt: '2026-08-09 14:30', materialVersion: 'M2', drawingVersion: 'D2' },
  ],
  O002: [],
  O003: [],
  O004: [],
  O005: [
    { id: 'TV003', orderId: 'O005', version: 'V1', confirmedBy: '张工', confirmedAt: '2026-07-21 16:10', materialVersion: 'M1', drawingVersion: 'D1' },
  ],
  O006: [
    { id: 'TV004', orderId: 'O006', version: 'V1', confirmedBy: '刘工', confirmedAt: '2026-07-14 15:30', materialVersion: 'M1', drawingVersion: 'D1' },
  ],
  O007: [],
  O008: [],
}

let sequence = 200

const isAuthorized = (request: Request): boolean =>
  request.headers.get('Authorization') === 'Bearer mock-admin-token'

const unauthorized = () => HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })

const formatNow = (): string => {
  const date = new Date()
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const findPreparation = (orderId: string): TechnicalPreparationState | undefined =>
  preparations.find((item) => item.id === orderId)

export const getMockTechnicalPreparation = (orderId: string): TechnicalPreparationDetail | undefined => {
  const order = findPreparation(orderId)
  return order ? toDetail(order) : undefined
}

export const getMockTechnicalDrawings = (orderId: string): TechnicalDrawing[] | undefined =>
  drawingsByOrder[orderId]

export const getMockTechnicalVersions = (orderId: string): TechnicalVersion[] | undefined =>
  versionsByOrder[orderId]

export const returnTechnicalPreparationForConfirmation = (
  orderNo: string,
  reason: string,
): void => {
  const order = preparations.find((item) => item.orderNo === orderNo)
  if (!order) return
  const now = addActivity(order, `生产领料申请被驳回，返回技术确认：${reason}`)
  order.status = 'pending'
  order.materialStatus = 'pending'
  order.materialUpdatedAt = now
}

export const appendAfterSalesTechnicalPreparation = (payload: {
  afterSalesNo: string
  afterSalesType: AfterSalesType
  originalOrderId: string
  orderNo: string
  customerName: string
  productName: string
  quantity: number
  owner: string
  createdAt: string
}): string => {
  const taskId = `ASTECH-${payload.afterSalesNo}`
  if (findPreparation(taskId)) return taskId

  const original = findPreparation(payload.originalOrderId)
  const originalMaterials = materialsByOrder[payload.originalOrderId] ?? []
  const originalDrawings = drawingsByOrder[payload.originalOrderId] ?? []
  const originalVersions = versionsByOrder[payload.originalOrderId] ?? []
  const isRepair = payload.afterSalesType === 'repair'
  const sourceLabel = getAfterSalesSourceLabel(payload.afterSalesType, payload.afterSalesNo)
  const technicalVersion = original?.technicalVersion ?? originalVersions.at(-1)?.version ?? 'V1'
  const materialVersion = original?.materialVersion ?? originalVersions.at(-1)?.materialVersion ?? 'M1'
  const drawingVersion = original?.drawingVersion ?? originalVersions.at(-1)?.drawingVersion ?? 'D1'
  preparations.unshift({
    id: taskId,
    orderNo: payload.orderNo,
    customerName: payload.customerName,
    productName: payload.productName,
    contractQuantity: payload.quantity,
    executionQuantity: payload.quantity,
    materialStatus: 'pending',
    materialUpdatedAt: payload.createdAt,
    drawingStatus: 'pending',
    drawingUpdatedAt: payload.createdAt,
    status: 'pending',
    technicalVersion,
    owner: payload.owner,
    updatedAt: payload.createdAt,
    materialVersion,
    drawingVersion,
    sourceType: 'after_sales',
    sourceId: payload.afterSalesNo,
    sourceLabel,
    afterSalesType: payload.afterSalesType,
    originalOrderId: payload.originalOrderId,
    activities: [{
      id: `TA-${taskId}`,
      time: payload.createdAt,
      operator: '售后服务',
      content: isRepair
        ? '售后审批通过；复制原材料和图纸，等待技术人员确认'
        : '售后审批通过；复制原订单原材料和图纸，等待技术人员确认',
    }],
  })

  materialsByOrder[taskId] = originalMaterials.length ? originalMaterials.map((material, index) => ({
    ...material,
    id: `TM-${taskId}-${index + 1}`,
    orderId: taskId,
    requiredQuantity: material.requiredQuantity,
    status: 'pending',
    updatedAt: payload.createdAt,
  })) : [{
    id: `TM-${taskId}-1`,
    orderId: taskId,
    name: '成品维修用料',
    specification: '沿用原订单材料方案',
    unit: '套',
    requiredQuantity: payload.quantity,
    remark: isRepair ? '返修材料保持原订单方案不变' : '补货材料待重新确认',
    owner: payload.owner,
    status: 'pending',
    updatedAt: payload.createdAt,
  }]
  drawingsByOrder[taskId] = originalDrawings.length ? originalDrawings.map((drawing, index) => ({
    ...drawing,
    id: `TD-${taskId}-${index + 1}`,
    orderId: taskId,
    status: 'pending',
    materialIds: [],
  })) : [{
    id: `TD-${taskId}-1`,
    orderId: taskId,
    name: `${payload.productName}-原订单确认图纸.pdf`,
    version: drawingVersion,
    uploadedAt: payload.createdAt,
    uploader: payload.owner,
    owner: payload.owner,
    status: 'pending',
  }]
  versionsByOrder[taskId] = originalVersions.length ? originalVersions.map((version, index) => ({
    ...version,
    id: `TV-${taskId}-${index + 1}`,
    orderId: taskId,
  })) : [{
    id: `TV-${taskId}-ORIGINAL`,
    orderId: taskId,
    version: technicalVersion,
    confirmedBy: original?.owner ?? payload.owner,
    confirmedAt: original?.updatedAt ?? payload.createdAt,
    materialVersion,
    drawingVersion,
  }]
  return taskId
}

const addActivity = (order: TechnicalPreparationState, content: string): string => {
  const now = formatNow()
  sequence += 1
  order.updatedAt = now
  order.activities.unshift({ id: `TA${sequence}`, time: now, operator: order.owner, content })
  return now
}

const getSectionFields = (section: TechnicalSectionKey): {
  status: 'materialStatus' | 'drawingStatus'
  updatedAt: 'materialUpdatedAt' | 'drawingUpdatedAt'
} => {
  if (section === 'materials') {
    return { status: 'materialStatus', updatedAt: 'materialUpdatedAt' }
  }
  if (section === 'drawings') {
    return { status: 'drawingStatus', updatedAt: 'drawingUpdatedAt' }
  }
  return { status: 'drawingStatus', updatedAt: 'drawingUpdatedAt' }
}

const refreshPreparationStatus = (order: TechnicalPreparationState): void => {
  const materials = materialsByOrder[order.id] ?? []
  const drawings = drawingsByOrder[order.id] ?? []
  const materialConfirmed = materials.length > 0 && materials.every((item) => item.status === 'confirmed')
  const drawingConfirmed = drawings.length > 0 && drawings.every((item) => item.status === 'confirmed')
  if (materialConfirmed && drawingConfirmed) {
    order.status = 'inProgress'
    return
  }
  const hasPendingSection = !materials.length || !drawings.length
    || materials.some((item) => item.status === 'pending')
    || drawings.some((item) => item.status === 'pending')
  order.status = hasPendingSection ? 'pending' : 'inProgress'
}

const markSectionChanged = (
  order: TechnicalPreparationState,
  section: TechnicalSectionKey,
  content: string,
): string => {
  const fields = getSectionFields(section)
  const wasConfirmed = order.status === 'confirmed'
  const now = addActivity(order, content)
  order[fields.updatedAt] = now
  order[fields.status] = wasConfirmed ? 'pending' : 'partial'
  refreshPreparationStatus(order)
  return now
}

const setSectionStatus = (
  order: TechnicalPreparationState,
  section: TechnicalSectionKey,
  status: TechnicalSectionStatus,
  content: string,
): string => {
  const fields = getSectionFields(section)
  const now = addActivity(order, content)
  order[fields.updatedAt] = now
  order[fields.status] = status
  refreshPreparationStatus(order)
  return now
}

const toDetail = (order: TechnicalPreparationState): TechnicalPreparationDetail => ({
  id: order.id,
  orderNo: order.orderNo,
  customerName: order.customerName,
  productName: order.productName,
  contractQuantity: order.contractQuantity,
  executionQuantity: order.executionQuantity,
  status: order.status,
  technicalVersion: order.technicalVersion,
  owner: order.owner,
  materialVersion: order.materialVersion,
  drawingVersion: order.drawingVersion,
  materialStatus: order.materialStatus,
  materialUpdatedAt: order.materialUpdatedAt,
  drawingStatus: order.drawingStatus,
  drawingUpdatedAt: order.drawingUpdatedAt,
  activities: order.activities,
  sourceType: order.sourceType,
  sourceId: order.sourceId,
  sourceLabel: order.sourceLabel,
  afterSalesType: order.afterSalesType,
  originalOrderId: order.originalOrderId,
})

const toListItem = (order: TechnicalPreparationState): TechnicalPreparationListItem => ({
  id: order.id,
  orderNo: order.orderNo,
  customerName: order.customerName,
  productName: order.productName,
  contractQuantity: order.contractQuantity,
  executionQuantity: order.executionQuantity,
  materialStatus: order.materialStatus,
  materialUpdatedAt: order.materialUpdatedAt,
  drawingStatus: order.drawingStatus,
  drawingUpdatedAt: order.drawingUpdatedAt,
  status: order.status,
  technicalVersion: order.technicalVersion,
  owner: order.owner,
  updatedAt: order.updatedAt,
  sourceType: order.sourceType,
  sourceId: order.sourceId,
  sourceLabel: order.sourceLabel,
  afterSalesType: order.afterSalesType,
  originalOrderId: order.originalOrderId,
})

const refreshMaterialSummary = (order: TechnicalPreparationState): void => {
  const materials = materialsByOrder[order.id] ?? []
  if (!materials.length) {
    order.materialStatus = 'pending'
    return
  }
  if (materials.every((item) => item.status === 'confirmed')) {
    order.materialStatus = 'confirmed'
  } else {
    order.materialStatus = 'partial'
  }
  refreshPreparationStatus(order)
}

const refreshDrawingSummary = (order: TechnicalPreparationState): void => {
  const drawings = drawingsByOrder[order.id] ?? []
  if (!drawings.length) {
    order.drawingStatus = 'pending'
    return
  }
  if (drawings.every((item) => item.status === 'confirmed')) {
    order.drawingStatus = 'confirmed'
  } else {
    order.drawingStatus = 'partial'
  }
  refreshPreparationStatus(order)
}

export const technicalPreparationHandlers = [
  http.get('/api/technical-preparations', async ({ request }) => {
    await delay(520)
    if (!isAuthorized(request)) return unauthorized()

    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const status = url.searchParams.get('status') as TechnicalPreparationStatus | null
    const owner = url.searchParams.get('owner')
    const drawingStatus = url.searchParams.get('drawingStatus') as TechnicalSectionStatus | null
    const startDate = url.searchParams.get('startDate')
    const endDate = url.searchParams.get('endDate')
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1))
    const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') ?? 6))

    const filteredItems = preparations.filter((order) => {
      const matchesKeyword = !keyword || [order.orderNo, order.customerName, order.productName, order.sourceId ?? '', order.sourceLabel ?? '']
        .some((value) => value.toLowerCase().includes(keyword))
      const matchesStatus = !status || order.status === status
      const matchesOwner = !owner || order.owner === owner
      const matchesDrawing = !drawingStatus || order.drawingStatus === drawingStatus
      const updatedDate = order.updatedAt.slice(0, 10)
      const matchesStartDate = !startDate || updatedDate >= startDate
      const matchesEndDate = !endDate || updatedDate <= endDate
      return matchesKeyword && matchesStatus && matchesOwner && matchesDrawing
        && matchesStartDate && matchesEndDate
    })

    const startIndex = (page - 1) * pageSize
    const response: TechnicalPreparationListResponse = {
      summary: {
        pending: preparations.filter((item) => item.status === 'pending').length,
        inProgress: preparations.filter((item) => item.status === 'inProgress').length,
        confirmed: preparations.filter((item) => item.status === 'confirmed').length,
      },
      items: filteredItems.slice(startIndex, startIndex + pageSize).map(toListItem),
      total: filteredItems.length,
      page,
      pageSize,
    }
    return HttpResponse.json(response)
  }),

  http.get('/api/orders/:id/technical-preparation', async ({ params, request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const order = findPreparation(String(params.id))
    return order
      ? HttpResponse.json(toDetail(order))
      : HttpResponse.json({ message: '技术准备订单不存在' }, { status: 404 })
  }),

  http.get('/api/orders/:id/materials', async ({ params, request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    return findPreparation(orderId)
      ? HttpResponse.json(materialsByOrder[orderId] ?? [])
      : HttpResponse.json({ message: '技术准备订单不存在' }, { status: 404 })
  }),

  http.post('/api/orders/:id/materials', async ({ params, request }) => {
    await delay(300)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    const order = findPreparation(orderId)
    if (!order) return HttpResponse.json({ message: '技术准备订单不存在' }, { status: 404 })
    const payload = await request.json() as MaterialPayload
    const now = markSectionChanged(order, 'materials', `新增材料：${payload.name}`)
    sequence += 1
    const material: TechnicalMaterial = {
      id: `TM${sequence}`,
      orderId,
      name: payload.name,
      specification: payload.specification,
      unit: payload.unit,
      requiredQuantity: payload.requiredQuantity,
      remark: payload.remark,
      owner: payload.owner,
      status: payload.status ?? 'partial',
      updatedAt: now,
    }
    materialsByOrder[orderId] = [...(materialsByOrder[orderId] ?? []), material]
    refreshMaterialSummary(order)
    return HttpResponse.json(material, { status: 201 })
  }),

  http.patch('/api/materials/:id', async ({ params, request }) => {
    await delay(280)
    if (!isAuthorized(request)) return unauthorized()
    const materialId = String(params.id)
    const orderId = Object.keys(materialsByOrder).find((id) =>
      materialsByOrder[id].some((item) => item.id === materialId))
    const order = orderId ? findPreparation(orderId) : undefined
    const material = orderId
      ? materialsByOrder[orderId].find((item) => item.id === materialId)
      : undefined
    if (!order || !material) return HttpResponse.json({ message: '材料不存在' }, { status: 404 })
    const payload = await request.json() as Partial<MaterialPayload>
    const changedContent = ['name', 'specification', 'unit', 'requiredQuantity', 'remark', 'owner']
      .some((key) => key in payload)
    const now = changedContent
      ? markSectionChanged(order, 'materials', `编辑材料：${payload.name ?? material.name}`)
      : setSectionStatus(order, 'materials', 'confirmed', `确认材料：${material.name}`)
    Object.assign(material, payload, { updatedAt: now })
    if (changedContent) {
      material.status = 'partial'
    }
    refreshMaterialSummary(order)
    return HttpResponse.json(material)
  }),

  http.delete('/api/materials/:id', async ({ params, request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const materialId = String(params.id)
    const orderId = Object.keys(materialsByOrder).find((id) =>
      materialsByOrder[id].some((item) => item.id === materialId))
    const order = orderId ? findPreparation(orderId) : undefined
    const material = orderId
      ? materialsByOrder[orderId].find((item) => item.id === materialId)
      : undefined
    if (!orderId || !order || !material) {
      return HttpResponse.json({ message: '材料不存在' }, { status: 404 })
    }
    markSectionChanged(order, 'materials', `删除材料：${material.name}`)
    materialsByOrder[orderId] = materialsByOrder[orderId].filter((item) => item.id !== materialId)
    refreshMaterialSummary(order)
    return new HttpResponse(null, { status: 204 })
  }),

  http.get('/api/orders/:id/drawings', async ({ params, request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    return findPreparation(orderId)
      ? HttpResponse.json(drawingsByOrder[orderId] ?? [])
      : HttpResponse.json({ message: '技术准备订单不存在' }, { status: 404 })
  }),

  http.post('/api/orders/:id/drawings', async ({ params, request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    const order = findPreparation(orderId)
    if (!order) return HttpResponse.json({ message: '技术准备订单不存在' }, { status: 404 })
    const payload = await request.json() as DrawingPayload
    const drawings = drawingsByOrder[orderId] ?? []

    if (payload.action === 'confirm') {
      const drawing = drawings.find((item) => item.id === payload.drawingId)
      if (!drawing) return HttpResponse.json({ message: '图纸不存在' }, { status: 404 })
      const now = setSectionStatus(order, 'drawings', 'confirmed', `确认图纸：${drawing.name}`)
      drawing.status = 'confirmed'
      drawing.uploadedAt = drawing.uploadedAt || now
      refreshDrawingSummary(order)
      return HttpResponse.json(drawing)
    }

    if (!payload.name || !payload.version) {
      return HttpResponse.json({ message: '请填写完整图纸信息' }, { status: 400 })
    }
    const drawingOwner = payload.owner ?? order.owner

    if (payload.action === 'update') {
      const drawing = drawings.find((item) => item.id === payload.drawingId)
      if (!drawing) return HttpResponse.json({ message: '图纸不存在' }, { status: 404 })
      const now = markSectionChanged(order, 'drawings', `修改图纸：${payload.name}`)
      Object.assign(drawing, {
        name: payload.name,
        version: payload.version,
        owner: drawingOwner,
        materialIds: payload.materialIds ?? [],
        uploadedAt: now,
        status: 'partial',
      })
      refreshDrawingSummary(order)
      return HttpResponse.json(drawing)
    }

    const now = markSectionChanged(order, 'drawings', `上传图纸：${payload.name}`)
    sequence += 1
    const drawing: TechnicalDrawing = {
      id: `TD${sequence}`,
      orderId,
      name: payload.name,
      version: payload.version,
      uploader: drawingOwner,
      owner: drawingOwner,
      materialIds: payload.materialIds ?? [],
      uploadedAt: now,
      status: 'partial',
    }
    drawingsByOrder[orderId] = [...drawings, drawing]
    refreshDrawingSummary(order)
    return HttpResponse.json(drawing, { status: 201 })
  }),

  http.delete('/api/drawings/:id', async ({ params, request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const drawingId = String(params.id)
    const orderId = Object.keys(drawingsByOrder).find((id) => drawingsByOrder[id].some((item) => item.id === drawingId))
    const order = orderId ? findPreparation(orderId) : undefined
    const drawing = orderId ? drawingsByOrder[orderId].find((item) => item.id === drawingId) : undefined
    if (!orderId || !order || !drawing) return HttpResponse.json({ message: '图纸不存在' }, { status: 404 })
    markSectionChanged(order, 'drawings', `删除图纸：${drawing.name}`)
    drawingsByOrder[orderId] = drawingsByOrder[orderId].filter((item) => item.id !== drawingId)
    refreshDrawingSummary(order)
    return new HttpResponse(null, { status: 204 })
  }),

  http.post('/api/orders/:id/technical-confirm', async ({ params, request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    const order = findPreparation(orderId)
    if (!order) return HttpResponse.json({ message: '技术准备订单不存在' }, { status: 404 })
    const materials = materialsByOrder[orderId] ?? []
    const drawings = drawingsByOrder[orderId] ?? []
    const canConfirm = materials.length > 0
      && materials.every((item) => item.status === 'confirmed')
      && drawings.length > 0
      && drawings.every((item) => item.status === 'confirmed')
    if (!canConfirm) {
      return HttpResponse.json({ message: '请先确认原材料和图纸' }, { status: 400 })
    }

    const nextVersionNumber = (versionsByOrder[orderId]?.length ?? 0) + 1
    const versionName = `V${nextVersionNumber}`
    const now = addActivity(order, '技术准备确认完成，进入生产管理')
    order.status = 'confirmed'
    order.technicalVersion = versionName
    order.materialVersion = `M${nextVersionNumber}`
    order.drawingVersion = `D${nextVersionNumber}`
    order.materialStatus = 'confirmed'
    order.drawingStatus = 'confirmed'
    order.materialUpdatedAt = now
    order.drawingUpdatedAt = now
    materials.forEach((item) => { item.status = 'confirmed' })
    drawings.forEach((item) => { item.status = 'confirmed' })

    sequence += 1
    const version: TechnicalVersion = {
      id: `TV${sequence}`,
      orderId,
      version: versionName,
      confirmedBy: order.owner,
      confirmedAt: now,
      materialVersion: order.materialVersion,
      drawingVersion: order.drawingVersion,
    }
    versionsByOrder[orderId] = [...(versionsByOrder[orderId] ?? []), version]
    if (order.sourceType === 'after_sales' && order.sourceId && order.afterSalesType) {
      emitAfterSalesTechnicalConfirmed({
        technicalTaskId: order.id,
        productionTaskId: `ASPROD-${order.sourceId}`,
        afterSalesNo: order.sourceId,
        afterSalesType: order.afterSalesType,
        orderNo: order.orderNo,
        customerName: order.customerName,
        productName: order.productName,
        quantity: order.executionQuantity,
        technicalVersion: version.version,
        owner: order.owner,
        confirmedAt: now,
        detail: toDetail(order),
        materials: materials.map((item) => ({ ...item })),
        drawings: drawings.map((item) => ({ ...item })),
        versions: (versionsByOrder[orderId] ?? []).map((item) => ({ ...item })),
      })
    }
    return HttpResponse.json({ version, detail: toDetail(order) })
  }),

  http.get('/api/orders/:id/technical-versions', async ({ params, request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const orderId = String(params.id)
    return findPreparation(orderId)
      ? HttpResponse.json(versionsByOrder[orderId] ?? [])
      : HttpResponse.json({ message: '技术准备订单不存在' }, { status: 404 })
  }),
]

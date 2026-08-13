import { delay, http, HttpResponse } from 'msw'
import type {
  InboundConfirmPayload,
  InventoryAdjustmentPayload,
  InventoryStatus,
  MaterialApplicationActionPayload,
  MaterialInboundPayload,
  MaterialShortage,
  MaterialShortagePayload,
  TransactionType,
  WarehouseInboundApplication,
  WarehouseListResponse,
  WarehouseMaterial,
  WarehouseMaterialApplication,
  WarehouseMaterialBatch,
  WarehouseMaterialDetail,
  WarehouseOperationType,
  WarehouseProduct,
  WarehouseProductBatch,
  WarehouseProductDetail,
  WarehouseSummary,
  WarehouseSummaryFilter,
  WarehouseTask,
  WarehouseTaskRejectPayload,
  WarehouseTaskStatus,
  WarehouseTransaction,
} from '../types/warehouse'
import {
  emitAfterSalesInboundCompleted,
  emitAfterSalesMaterialDispatched,
  getAfterSalesSourceLabel,
  onAfterSalesMaterialApplication,
} from './afterSalesWorkflow'
import { emitWarehouseProductionRejected } from './productionWorkflow'

interface MaterialState extends WarehouseMaterial {
  batches: WarehouseMaterialBatch[]
}

interface ProductState extends WarehouseProduct {
  batches: WarehouseProductBatch[]
}

export interface ShippingInventorySnapshot {
  totalQuantity: number
  reservedQuantity: number
  availableQuantity: number
}

interface ShippingInventorySeed {
  id: string
  code: string
  name: string
  specification: string
  orderNo: string
  totalQuantity: number
  reservedQuantity: number
  cumulativeInboundQuantity: number
  updatedAt: string
}

interface ShippingInventoryResult {
  ok: boolean
  message?: string
  inventory?: ShippingInventorySnapshot
}

interface FinishedProductShipmentPayload {
  productId: string
  actualQuantity: number
  approvedQuantity: number
  orderNo: string
  shipmentNo: string
  operator: string
  operatedAt: string
  remark: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

interface AdjustmentTaskState {
  id: string
  businessNo: string
  objectType: 'material' | 'product'
  objectId: string
  objectName: string
  requestedQuantity: number
  applicant: string
  appliedAt: string
  status: WarehouseTaskStatus
  remark: string
}

const materialStates: MaterialState[] = [
  {
    id: 'MAT001', code: 'M001', name: '304不锈钢板', specification: '2mm', unit: '张', category: '板材',
    totalQuantity: 120, availableQuantity: 20, reservedQuantity: 100, status: 'warning', updatedAt: '2026-08-09 14:20', latestOperationType: 'materialOutbound', latestOperationAt: '2026-08-09 14:20',
    batches: [
      { id: 'MB001', batchNo: 'M20260801', inboundQuantity: 50, remainingQuantity: 50, inboundAt: '2026-08-01 09:20', location: 'A-01-02', operator: '李四', remark: '采购首批到货' },
      { id: 'MB002', batchNo: 'M20260805', inboundQuantity: 70, remainingQuantity: 70, inboundAt: '2026-08-05 15:40', location: 'A-01-03', operator: '黄静', remark: '' },
    ],
  },
  {
    id: 'MAT002', code: 'M002', name: '铝板 A001', specification: '6061-T6 3mm', unit: '张', category: '板材',
    totalQuantity: 45, availableQuantity: 15, reservedQuantity: 30, status: 'sufficient', updatedAt: '2026-08-09 16:05', latestOperationType: 'materialInbound', latestOperationAt: '2026-08-09 16:05',
    batches: [
      { id: 'MB003', batchNo: 'M20260803', inboundQuantity: 45, remainingQuantity: 45, inboundAt: '2026-08-03 10:30', location: 'A-02-01', operator: '李四', remark: '' },
    ],
  },
  {
    id: 'MAT003', code: 'M003', name: '直线导轨', specification: 'HGR20-1200', unit: '套', category: '标准件',
    totalQuantity: 12, availableQuantity: 0, reservedQuantity: 12, status: 'shortage', updatedAt: '2026-08-10 08:30', latestOperationType: 'materialOutbound', latestOperationAt: '2026-08-10 08:30',
    batches: [
      { id: 'MB004', batchNo: 'M20260728', inboundQuantity: 30, remainingQuantity: 12, inboundAt: '2026-07-28 11:10', location: 'B-03-04', operator: '林海', remark: '' },
    ],
  },
  {
    id: 'MAT004', code: 'M004', name: '伺服电机', specification: '750W 220V', unit: '台', category: '电气件',
    totalQuantity: 0, availableQuantity: 0, reservedQuantity: 0, status: 'shortage', updatedAt: '2026-08-08 17:10', latestOperationType: 'materialOutbound', latestOperationAt: '2026-08-08 17:10',
    batches: [],
  },
  {
    id: 'MAT005', code: 'M005', name: '铜芯控制线', specification: 'RVV 4×1.5mm²', unit: '米', category: '线材',
    totalQuantity: 260, availableQuantity: 220, reservedQuantity: 40, status: 'sufficient', updatedAt: '2026-08-09 11:40', latestOperationType: 'materialOutbound', latestOperationAt: '2026-08-09 11:40',
    batches: [
      { id: 'MB005', batchNo: 'M20260806', inboundQuantity: 300, remainingQuantity: 260, inboundAt: '2026-08-06 13:50', location: 'C-01-06', operator: '黄静', remark: '' },
    ],
  },
  {
    id: 'MAT006', code: 'M006', name: '工业铝型材', specification: '6063-T5 40×40', unit: '米', category: '型材',
    totalQuantity: 96, availableQuantity: 66, reservedQuantity: 30, status: 'sufficient', updatedAt: '2026-08-09 10:15', latestOperationType: 'materialOutbound', latestOperationAt: '2026-08-09 10:15',
    batches: [
      { id: 'MB006', batchNo: 'M20260730', inboundQuantity: 160, remainingQuantity: 96, inboundAt: '2026-07-30 09:10', location: 'A-04-02', operator: '李四', remark: '' },
    ],
  },
]

const productStates: ProductState[] = [
  {
    id: 'PROD001', code: 'P001', name: '智能装配工作台', specification: 'OPM-A100',
    totalQuantity: 70, availableQuantity: 55, reservedQuantity: 15, latestInboundAt: '2026-08-09 15:20', status: 'sufficient', updatedAt: '2026-08-09 16:40', latestOperationType: 'productOutbound', latestOperationAt: '2026-08-09 16:40',
    batches: [
      { id: 'PB001', productionOrderNo: 'HT202608001', productionBatchNo: 'P001', technicalVersion: 'V2', inboundQuantity: 30, remainingQuantity: 20, inboundAt: '2026-08-06 10:20', location: 'F-01-01', operator: '李四' },
      { id: 'PB002', productionOrderNo: 'HT202608001', productionBatchNo: 'P002', technicalVersion: 'V2', inboundQuantity: 50, remainingQuantity: 50, inboundAt: '2026-08-09 15:20', location: 'F-01-02', operator: '黄静' },
    ],
  },
  {
    id: 'PROD002', code: 'P002', name: '高速分拣模块', specification: 'SORT-90',
    totalQuantity: 50, availableQuantity: 30, reservedQuantity: 20, latestInboundAt: '2026-08-09 16:10', status: 'sufficient', updatedAt: '2026-08-09 16:10', latestOperationType: 'productInbound', latestOperationAt: '2026-08-09 16:10',
    batches: [
      { id: 'PB003', productionOrderNo: 'HT202608030', productionBatchNo: 'P001', technicalVersion: 'V1', inboundQuantity: 50, remainingQuantity: 50, inboundAt: '2026-08-09 16:10', location: 'F-02-01', operator: '黄静' },
    ],
  },
  {
    id: 'PROD003', code: 'P003', name: '视觉检测工作站', specification: 'VISION-30',
    totalQuantity: 18, availableQuantity: 18, reservedQuantity: 0, latestInboundAt: '2026-08-07 09:40', status: 'sufficient', updatedAt: '2026-08-07 09:40', latestOperationType: 'productInbound', latestOperationAt: '2026-08-07 09:40',
    batches: [
      { id: 'PB004', productionOrderNo: 'HT202607018', productionBatchNo: 'P001', technicalVersion: 'V1', inboundQuantity: 30, remainingQuantity: 18, inboundAt: '2026-08-07 09:40', location: 'F-03-01', operator: '林海' },
    ],
  },
  {
    id: 'PROD004', code: 'P004', name: '智能检测治具', specification: 'FIXTURE-60',
    totalQuantity: 0, availableQuantity: 0, reservedQuantity: 0, latestInboundAt: null, status: 'warning', updatedAt: '2026-08-08 14:30', latestOperationType: 'productOutbound', latestOperationAt: '2026-08-08 14:30',
    batches: [],
  },
]

const materialApplications: WarehouseMaterialApplication[] = [
  {
    id: 'WMA-AS202608004', applicationNo: 'LL-AS202608004', orderNo: 'HT202607026', productName: '电气控制模块', technicalVersion: 'V2',
    productionOwner: '张伟', applicant: '张伟', requestTime: '2026-08-11 10:20', status: 'pendingApproval', remark: '成品返修领料',
    sourceType: 'after_sales', sourceId: 'AS202608004', sourceLabel: '售后返修',
    requirements: [
      { id: 'REQ-AS202608004', materialId: 'MAT005', materialName: '铜芯控制线', specification: 'RVV 4×1.5mm²', unit: '米', requestedQuantity: 3, availableQuantity: 260, approvedQuantity: 0, dispatchedQuantity: 0 },
    ],
  },
  {
    id: 'WMA001', applicationNo: 'LL202608001', orderNo: 'HT202608025', productName: '智能检测治具', technicalVersion: 'V1',
    productionOwner: '李强', applicant: '李强', requestTime: '2026-08-09 10:20', status: 'pendingApproval', remark: '首批生产领料',
    requirements: [
      { id: 'REQ001', materialId: 'MAT002', materialName: '铝板 A001', specification: '6061-T6 3mm', unit: '张', requestedQuantity: 15, availableQuantity: 15, approvedQuantity: 0, dispatchedQuantity: 0 },
      { id: 'REQ002', materialId: 'MAT005', materialName: '铜芯控制线', specification: 'RVV 4×1.5mm²', unit: '米', requestedQuantity: 40, availableQuantity: 220, approvedQuantity: 0, dispatchedQuantity: 0 },
    ],
  },
  {
    id: 'WMA002', applicationNo: 'LL202608002', orderNo: 'HT202608032', productName: '伺服测试平台', technicalVersion: 'V1',
    productionOwner: '何斌', applicant: '何斌', requestTime: '2026-08-09 13:40', status: 'approved', remark: '第二次领料',
    requirements: [
      { id: 'REQ003', materialId: 'MAT001', materialName: '304不锈钢板', specification: '2mm', unit: '张', requestedQuantity: 40, availableQuantity: 80, approvedQuantity: 40, dispatchedQuantity: 0 },
    ],
  },
  {
    id: 'WMA003', applicationNo: 'LL202608003', orderNo: 'HT202608001', productName: '智能装配工作台', technicalVersion: 'V2',
    productionOwner: '张伟', applicant: '张伟', requestTime: '2026-08-10 08:20', status: 'pendingApproval', remark: '第三批生产补料',
    requirements: [
      { id: 'REQ004', materialId: 'MAT003', materialName: '直线导轨', specification: 'HGR20-1200', unit: '套', requestedQuantity: 20, availableQuantity: 0, approvedQuantity: 0, dispatchedQuantity: 0 },
    ],
  },
  {
    id: 'WMA004', applicationNo: 'LL202608004', orderNo: 'HT202608036', productName: '铝型材装配平台', technicalVersion: 'V1',
    productionOwner: '赵凯', applicant: '赵凯', requestTime: '2026-08-10 09:18', status: 'pendingApproval', remark: '第二批生产领料',
    requirements: [
      { id: 'REQ005', materialId: 'MAT006', materialName: '工业铝型材', specification: '6063-T5 40×40', unit: '米', requestedQuantity: 20, availableQuantity: 66, approvedQuantity: 0, dispatchedQuantity: 0 },
    ],
  },
]

const inboundApplications: WarehouseInboundApplication[] = [
  {
    id: 'WIA-AS202608005', applicationNo: 'RK-AS202608005', orderNo: 'HT202608005', productId: 'PROD007', productCode: 'P007',
    productName: '精密控制柜', productSpecification: '售后补货', productionBatchNo: 'P001', technicalVersion: 'V2',
    requestedQuantity: 8, cumulativeProducedQuantity: 8, cumulativeInboundQuantity: 0, applicant: '李强', appliedAt: '2026-08-11 10:05',
    status: 'pendingApproval', remark: '售后补货生产完成，等待成品入库', sourceType: 'after_sales', sourceId: 'AS202608005',
    sourceLabel: '售后补货', productionTaskId: 'ASPROD-AS202608005', customerName: '佛山市华南智造有限公司', owner: '李强',
  },
  {
    id: 'WIA001', applicationNo: 'RK202608001', orderNo: 'HT202608030', productId: 'PROD002', productCode: 'P002',
    productName: '高速分拣模块', productSpecification: 'SORT-90', productionBatchNo: 'P002', technicalVersion: 'V1',
    requestedQuantity: 40, cumulativeProducedQuantity: 90, cumulativeInboundQuantity: 50, applicant: '陈浩', appliedAt: '2026-08-09 14:10',
    status: 'pendingApproval', remark: '第二批成品入库',
  },
  {
    id: 'WIA002', applicationNo: 'RK202608002', orderNo: 'HT202608001', productId: 'PROD001', productCode: 'P001',
    productName: '智能装配工作台', productSpecification: 'OPM-A100', productionBatchNo: 'P003', technicalVersion: 'V2',
    requestedQuantity: 30, cumulativeProducedQuantity: 110, cumulativeInboundQuantity: 80, applicant: '张伟', appliedAt: '2026-08-10 09:05',
    status: 'approved', remark: '第三批成品等待实际入库',
  },
  {
    id: 'WIA003', applicationNo: 'RK202608003', orderNo: 'HT202607018', productId: 'PROD003', productCode: 'P003',
    productName: '视觉检测工作站', productSpecification: 'VISION-30', productionBatchNo: 'P002', technicalVersion: 'V1',
    requestedQuantity: 12, cumulativeProducedQuantity: 42, cumulativeInboundQuantity: 30, applicant: '孙杰', appliedAt: '2026-08-10 09:22',
    status: 'pendingApproval', remark: '返工完成后补充入库',
  },
]

const genericApprovalTasks: WarehouseTask[] = [
  {
    id: 'TASK-MIN001', businessNo: 'YLRK202608001', orderNo: null, type: 'materialInbound', operationType: 'materialInbound',
    objectName: '伺服电机', requestedQuantity: 20, applicant: '王敏', appliedAt: '2026-08-10 09:26', updatedAt: '2026-08-10 09:26',
    status: 'pendingApproval', relatedId: 'MIN001', materialId: 'MAT004', specification: '750W 220V', remark: '采购到货申请入库',
  },
  {
    id: 'TASK-MIN002', businessNo: 'YLRK202608002', orderNo: 'HT202608001', type: 'materialInbound', operationType: 'materialInbound',
    objectName: '直线导轨', requestedQuantity: 30, applicant: '王敏', appliedAt: '2026-08-10 09:24', updatedAt: '2026-08-10 09:24',
    status: 'pendingApproval', relatedId: 'MIN002', materialId: 'MAT003', specification: 'HGR20-1200', remark: '缺料补货到仓申请入库',
  },
  {
    id: 'TASK-POUT001', businessNo: 'CPFH202608001', orderNo: 'HT202608030', type: 'productOutbound', operationType: 'productOutbound',
    objectName: '高速分拣模块', requestedQuantity: 20, applicant: '销售部 · 周楠', appliedAt: '2026-08-10 09:28', updatedAt: '2026-08-10 09:28',
    status: 'pendingApproval', relatedId: 'POUT001', productId: 'PROD002', specification: 'SORT-90', remark: '客户首批发货申请',
  },
  {
    id: 'TASK-POUT002', businessNo: 'CPFH202608002', orderNo: 'HT202608001', type: 'productOutbound', operationType: 'productOutbound',
    objectName: '智能装配工作台', requestedQuantity: 15, applicant: '销售部 · 刘洋', appliedAt: '2026-08-10 09:30', updatedAt: '2026-08-10 09:30',
    status: 'pendingApproval', relatedId: 'POUT002', productId: 'PROD001', specification: 'OPM-A100', remark: '合同第二批发货申请',
  },
]

const shortages: MaterialShortage[] = [
  {
    id: 'SHORT001', shortageNo: 'QL202608001', materialId: 'MAT003', materialName: '直线导轨', specification: 'HGR20-1200',
    orderNo: 'HT202608001', missingQuantity: 20, reason: '现有库存已全部占用，无法满足本次领料', expectedArrivalAt: '2026-08-12 10:00',
    owner: '采购部 · 王敏', remark: '供应商已确认加急发货', createdAt: '2026-08-10 08:35', status: 'pending', sourceApplicationId: 'WMA003',
  },
  {
    id: 'SHORT002', shortageNo: 'QL202608002', materialId: 'MAT004', materialName: '伺服电机', specification: '750W 220V',
    orderNo: 'HT202608025', missingQuantity: 12, reason: '安全库存不足', expectedArrivalAt: '2026-08-13 15:00',
    owner: '采购部 · 王敏', remark: '', createdAt: '2026-08-09 17:20', status: 'pending',
  },
]

const adjustmentTasks: AdjustmentTaskState[] = [
  {
    id: 'ADJTASK001', businessNo: 'TZ202608001', objectType: 'material', objectId: 'MAT005', objectName: '铜芯控制线',
    requestedQuantity: -3, applicant: '黄静', appliedAt: '2026-08-10 09:10', status: 'processing', remark: '盘点发现尾料损耗，等待登记盘亏',
  },
]

let sequence = 20

const transactions: WarehouseTransaction[] = [
  { id: 'TX001', transactionNo: 'ST202608001', type: 'materialOutbound', objectType: 'material', objectId: 'MAT001', objectCode: 'M001', objectName: '304不锈钢板', specification: '2mm', quantityChange: -30, balanceAfter: 120, orderNo: 'HT202608001', businessNo: 'LL202607030', operator: '李四', operatedAt: '2026-08-09 14:20', remark: '生产领料出库' },
  { id: 'TX002', transactionNo: 'ST202608002', type: 'productInbound', objectType: 'product', objectId: 'PROD001', objectCode: 'P001', objectName: '智能装配工作台', specification: 'OPM-A100', quantityChange: 50, balanceAfter: 80, orderNo: 'HT202608001', businessNo: 'RK202607029', operator: '黄静', operatedAt: '2026-08-09 15:20', remark: '生产批次 P002 入库' },
  { id: 'TX003', transactionNo: 'ST202608003', type: 'productOutbound', objectType: 'product', objectId: 'PROD001', objectCode: 'P001', objectName: '智能装配工作台', specification: 'OPM-A100', quantityChange: -10, balanceAfter: 70, orderNo: 'HT202608001', businessNo: 'FH202608006', operator: '林海', operatedAt: '2026-08-09 16:40', remark: '发货完成，仓库自动记录' },
  { id: 'TX004', transactionNo: 'ST202608004', type: 'materialInbound', objectType: 'material', objectId: 'MAT005', objectCode: 'M005', objectName: '铜芯控制线', specification: 'RVV 4×1.5mm²', quantityChange: 300, balanceAfter: 300, orderNo: null, businessNo: 'M20260806', operator: '黄静', operatedAt: '2026-08-06 13:50', remark: '采购到货入库' },
  { id: 'TX005', transactionNo: 'ST202608005', type: 'materialOutbound', objectType: 'material', objectId: 'MAT005', objectCode: 'M005', objectName: '铜芯控制线', specification: 'RVV 4×1.5mm²', quantityChange: -40, balanceAfter: 260, orderNo: 'HT202608032', businessNo: 'LL202607028', operator: '李四', operatedAt: '2026-08-09 11:40', remark: '生产领料出库' },
  { id: 'TX006', transactionNo: 'ST202608006', type: 'productInbound', objectType: 'product', objectId: 'PROD002', objectCode: 'P002', objectName: '高速分拣模块', specification: 'SORT-90', quantityChange: 50, balanceAfter: 50, orderNo: 'HT202608030', businessNo: 'RK202608000', operator: '黄静', operatedAt: '2026-08-09 16:10', remark: '生产批次 P001 入库' },
]

const isAuthorized = (request: Request): boolean => request.headers.get('Authorization') === 'Bearer mock-admin-token'
const unauthorized = () => HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })

const now = (): string => {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const nextId = (prefix: string): string => {
  sequence += 1
  return `${prefix}${String(sequence).padStart(4, '0')}`
}

const refreshInventoryStatus = (total: number, available: number, hasShortage = false): InventoryStatus => {
  if (hasShortage) return 'shortage'
  if (total <= 0 || available < total * 0.2) return 'warning'
  return 'sufficient'
}

const findMaterial = (materialId: string): MaterialState | undefined => materialStates.find((item) => item.id === materialId)
const findProduct = (productId: string): ProductState | undefined => productStates.find((item) => item.id === productId)
const hasPendingMaterialShortage = (materialId: string): boolean => shortages.some((item) => item.materialId === materialId && item.status === 'pending')

export const appendWarehouseInboundApplication = (payload: {
  applicationNo: string
  orderNo: string
  productName: string
  productSpecification: string
  productionBatchNo: string
  technicalVersion: string
  requestedQuantity: number
  cumulativeProducedQuantity: number
  cumulativeInboundQuantity: number
  applicant: string
  appliedAt: string
  remark: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
  productionTaskId?: string
  customerName?: string
  owner?: string
}): void => {
  if (inboundApplications.some((application) => application.applicationNo === payload.applicationNo)) return

  let product = productStates.find((item) => item.name === payload.productName)
  if (!product) {
    const productIndex = productStates.length + 1
    const createdProduct: ProductState = {
      id: `PROD${String(productIndex).padStart(3, '0')}`,
      code: `P${String(productIndex).padStart(3, '0')}`,
      name: payload.productName,
      specification: payload.productSpecification,
      totalQuantity: 0,
      availableQuantity: 0,
      reservedQuantity: 0,
      latestInboundAt: null,
      status: 'warning',
      updatedAt: payload.appliedAt,
      latestOperationType: 'productInbound',
      latestOperationAt: payload.appliedAt,
      batches: [],
    }
    productStates.push(createdProduct)
    product = createdProduct
  }

  inboundApplications.unshift({
    id: `WIA-${payload.applicationNo}`,
    applicationNo: payload.applicationNo,
    orderNo: payload.orderNo,
    productId: product.id,
    productCode: product.code,
    productName: product.name,
    productSpecification: product.specification,
    productionBatchNo: payload.productionBatchNo,
    technicalVersion: payload.technicalVersion,
    requestedQuantity: payload.requestedQuantity,
    cumulativeProducedQuantity: payload.cumulativeProducedQuantity,
    cumulativeInboundQuantity: payload.cumulativeInboundQuantity,
    applicant: payload.applicant,
    appliedAt: payload.appliedAt,
    status: 'pendingApproval',
    remark: payload.remark,
    sourceType: payload.sourceType,
    sourceId: payload.sourceId,
    sourceLabel: payload.sourceLabel,
    productionTaskId: payload.productionTaskId,
    customerName: payload.customerName,
    owner: payload.owner,
  })
}

onAfterSalesMaterialApplication((event) => {
  const existing = materialApplications.find((item) => item.id === `W-${event.applicationId}`)
  if (existing) return
  materialApplications.unshift({
    id: `W-${event.applicationId}`,
    applicationNo: event.applicationNo,
    orderNo: event.orderNo,
    productName: event.productName,
    technicalVersion: event.technicalVersion,
    productionOwner: event.productionOwner,
    applicant: event.applicant,
    requestTime: event.appliedAt,
    status: 'pendingApproval',
    requirements: [{
      id: `WREQ-${event.applicationId}`,
      materialId: event.materialId,
      materialName: event.materialName,
      specification: event.materialSpecification,
      unit: event.materialUnit,
      requestedQuantity: event.requestedQuantity,
      availableQuantity: event.requestedQuantity,
      approvedQuantity: 0,
      dispatchedQuantity: 0,
    }],
    remark: event.remark,
    sourceType: 'after_sales',
    sourceId: event.afterSalesNo,
    sourceLabel: getAfterSalesSourceLabel(event.afterSalesType, event.afterSalesNo),
  })
})

const refreshMaterial = (material: MaterialState, updatedAt = now()): void => {
  material.availableQuantity = Math.max(0, material.totalQuantity - material.reservedQuantity)
  material.status = refreshInventoryStatus(material.totalQuantity, material.availableQuantity, hasPendingMaterialShortage(material.id))
  material.updatedAt = updatedAt
}

const refreshProduct = (product: ProductState, updatedAt = now()): void => {
  product.availableQuantity = Math.max(0, product.totalQuantity - product.reservedQuantity)
  product.status = refreshInventoryStatus(product.totalQuantity, product.availableQuantity)
  product.updatedAt = updatedAt
}

const syncRequirementAvailability = (): void => {
  materialApplications.forEach((application) => {
    application.requirements.forEach((requirement) => {
      requirement.availableQuantity = findMaterial(requirement.materialId)?.availableQuantity ?? 0
    })
  })
}

const addTransaction = (
  object: WarehouseMaterial | WarehouseProduct,
  objectType: 'material' | 'product',
  type: TransactionType,
  quantityChange: number,
  orderNo: string | null,
  businessNo: string | null,
  operator: string,
  operatedAt: string,
  remark: string,
  source?: { sourceType?: 'after_sales'; sourceId?: string; sourceLabel?: string },
): WarehouseTransaction => {
  const transaction: WarehouseTransaction = {
    id: nextId('TX'), transactionNo: `ST${operatedAt.slice(0, 10).replaceAll('-', '')}${String(sequence).padStart(3, '0')}`,
    type, objectType, objectId: object.id, objectCode: object.code, objectName: object.name, specification: object.specification,
    quantityChange, balanceAfter: object.totalQuantity, orderNo, businessNo, operator, operatedAt, remark,
    sourceType: source?.sourceType, sourceId: source?.sourceId, sourceLabel: source?.sourceLabel,
  }
  object.latestOperationType = type
  object.latestOperationAt = operatedAt
  transactions.unshift(transaction)
  return transaction
}

const consumeMaterialBatches = (material: MaterialState, quantity: number): void => {
  let remaining = quantity
  for (const batch of material.batches) {
    if (remaining <= 0) break
    const consumed = Math.min(batch.remainingQuantity, remaining)
    batch.remainingQuantity -= consumed
    remaining -= consumed
  }
}

const consumeProductBatches = (product: ProductState, quantity: number): void => {
  let remaining = quantity
  for (const batch of product.batches) {
    if (remaining <= 0) break
    const consumed = Math.min(batch.remainingQuantity, remaining)
    batch.remainingQuantity -= consumed
    remaining -= consumed
  }
}

const getShippingInventorySnapshot = (product: ProductState): ShippingInventorySnapshot => ({
  totalQuantity: product.totalQuantity,
  reservedQuantity: product.reservedQuantity,
  availableQuantity: product.availableQuantity,
})

export const ensureShippingProductInventory = (seed: ShippingInventorySeed): ShippingInventorySnapshot => {
  const existing = findProduct(seed.id)
  if (existing) return getShippingInventorySnapshot(existing)

  const product: ProductState = {
    id: seed.id,
    code: seed.code,
    name: seed.name,
    specification: seed.specification,
    totalQuantity: seed.totalQuantity,
    availableQuantity: Math.max(0, seed.totalQuantity - seed.reservedQuantity),
    reservedQuantity: seed.reservedQuantity,
    latestInboundAt: seed.cumulativeInboundQuantity > 0 ? seed.updatedAt : null,
    status: refreshInventoryStatus(seed.totalQuantity, Math.max(0, seed.totalQuantity - seed.reservedQuantity)),
    updatedAt: seed.updatedAt,
    latestOperationType: seed.cumulativeInboundQuantity > 0 ? 'productInbound' : 'productOutbound',
    latestOperationAt: seed.updatedAt,
    batches: seed.totalQuantity > 0 ? [{
      id: nextId('PB'),
      productionOrderNo: seed.orderNo,
      productionBatchNo: '历史汇总',
      technicalVersion: '-',
      inboundQuantity: seed.cumulativeInboundQuantity,
      remainingQuantity: seed.totalQuantity,
      inboundAt: seed.updatedAt,
      location: 'F-历史库存',
      operator: '系统初始化',
    }] : [],
  }
  productStates.push(product)
  return getShippingInventorySnapshot(product)
}

export const reserveFinishedProductInventory = (
  productId: string,
  quantity: number,
  operatedAt: string,
): ShippingInventoryResult => {
  const product = findProduct(productId)
  if (!product) return { ok: false, message: '成品库存档案不存在' }
  if (quantity <= 0) return { ok: false, message: '批准数量必须大于 0' }
  if (product.availableQuantity < quantity) return { ok: false, message: `成品可用库存仅剩 ${product.availableQuantity}` }
  product.reservedQuantity += quantity
  refreshProduct(product, operatedAt)
  return { ok: true, inventory: getShippingInventorySnapshot(product) }
}

export const releaseFinishedProductInventory = (
  productId: string,
  quantity: number,
  operatedAt: string,
): ShippingInventoryResult => {
  const product = findProduct(productId)
  if (!product) return { ok: false, message: '成品库存档案不存在' }
  product.reservedQuantity = Math.max(0, product.reservedQuantity - Math.max(0, quantity))
  refreshProduct(product, operatedAt)
  return { ok: true, inventory: getShippingInventorySnapshot(product) }
}

export const shipFinishedProductInventory = (payload: FinishedProductShipmentPayload): ShippingInventoryResult => {
  const product = findProduct(payload.productId)
  if (!product) return { ok: false, message: '成品库存档案不存在' }
  if (payload.actualQuantity <= 0) return { ok: false, message: '实际发货数量必须大于 0' }
  if (payload.actualQuantity > product.totalQuantity) return { ok: false, message: `成品库存总量仅剩 ${product.totalQuantity}` }
  if (payload.actualQuantity > payload.approvedQuantity + product.availableQuantity) {
    return { ok: false, message: '实际发货数量超过批准数量与当前可用库存之和' }
  }

  product.totalQuantity -= payload.actualQuantity
  product.reservedQuantity = Math.max(0, product.reservedQuantity - payload.approvedQuantity)
  consumeProductBatches(product, payload.actualQuantity)
  refreshProduct(product, payload.operatedAt)
  addTransaction(
    product,
    'product',
    'productOutbound',
    -payload.actualQuantity,
    payload.orderNo,
    payload.shipmentNo,
    payload.operator,
    payload.operatedAt,
    payload.remark || '发货确认完成，系统自动生成成品发货出库流水',
    payload,
  )
  return { ok: true, inventory: getShippingInventorySnapshot(product) }
}

export const getAvailableFinishedProductQuantity = (productName: string): number =>
  productStates.find((item) => item.name === productName)?.availableQuantity ?? 0

export const shipAfterSalesFinishedProduct = (payload: {
  productName: string
  quantity: number
  orderNo: string
  afterSalesNo: string
  operator: string
  operatedAt: string
  remark: string
}): ShippingInventoryResult => {
  const product = productStates.find((item) => item.name === payload.productName)
  if (!product) return { ok: false, message: '未找到对应成品库存档案' }
  if (payload.quantity <= 0) return { ok: false, message: '售后发货数量必须大于 0' }
  if (product.availableQuantity < payload.quantity) return { ok: false, message: `当前可用成品库存仅剩 ${product.availableQuantity}` }

  product.totalQuantity -= payload.quantity
  consumeProductBatches(product, payload.quantity)
  refreshProduct(product, payload.operatedAt)
  addTransaction(
    product,
    'product',
    'productOutbound',
    -payload.quantity,
    payload.orderNo,
    payload.afterSalesNo,
    payload.operator,
    payload.operatedAt,
    payload.remark || `售后补货发货 · ${payload.afterSalesNo}`,
    { sourceType: 'after_sales', sourceId: payload.afterSalesNo, sourceLabel: '售后补货' },
  )
  return { ok: true, inventory: getShippingInventorySnapshot(product) }
}

const refreshAutomaticShortages = (): void => {
  syncRequirementAvailability()
  materialApplications.filter((application) => application.status === 'pendingApproval').forEach((application) => {
    const insufficientRequirements = application.requirements.filter((requirement) => requirement.requestedQuantity > requirement.availableQuantity)
    if (insufficientRequirements.length === 0) return
    application.status = 'shortage'
    insufficientRequirements.forEach((requirement) => {
      const existing = shortages.find((item) => item.sourceApplicationId === application.id && item.materialId === requirement.materialId && item.status === 'pending')
      if (existing) return
      shortages.unshift({
        id: nextId('SHORT'), shortageNo: `QL${Date.now()}${requirement.id}`, materialId: requirement.materialId,
        materialName: requirement.materialName, specification: requirement.specification, orderNo: application.orderNo,
        missingQuantity: requirement.requestedQuantity - requirement.availableQuantity,
        reason: '技术准备需求数量超过仓库当前可用库存，系统自动登记缺料', expectedArrivalAt: '待采购确认',
        owner: '采购部', remark: `关联领料申请 ${application.applicationNo}`, createdAt: now(), status: 'pending', sourceApplicationId: application.id,
        sourceType: application.sourceType, sourceId: application.sourceId, sourceLabel: application.sourceLabel,
      })
      const material = findMaterial(requirement.materialId)
      if (material) refreshMaterial(material)
    })
  })
}

const buildAllApprovalTasks = (): WarehouseTask[] => {
  refreshAutomaticShortages()
  const materialTasks: WarehouseTask[] = materialApplications.map((application) => ({
    id: `TASK-${application.id}`, businessNo: application.applicationNo, orderNo: application.orderNo, type: 'materialApplication',
    operationType: 'materialOutbound',
    objectName: application.requirements.map((item) => item.materialName).join('、'),
    requestedQuantity: application.requirements.reduce((sum, item) => sum + item.requestedQuantity, 0),
    applicant: application.applicant, appliedAt: application.requestTime, updatedAt: application.requestTime, status: application.status,
    relatedId: application.id, materialId: application.requirements[0]?.materialId, remark: application.remark,
    sourceType: application.sourceType, sourceId: application.sourceId, sourceLabel: application.sourceLabel,
  }))
  const inboundTasks: WarehouseTask[] = inboundApplications.map((application) => ({
    id: `TASK-${application.id}`, businessNo: application.applicationNo, orderNo: application.orderNo, type: 'productInbound',
    operationType: 'productInbound',
    objectName: application.productName, requestedQuantity: application.requestedQuantity, applicant: application.applicant,
    appliedAt: application.appliedAt, updatedAt: application.appliedAt, status: application.status, relatedId: application.id,
    productId: application.productId, remark: application.remark,
    sourceType: application.sourceType, sourceId: application.sourceId, sourceLabel: application.sourceLabel,
  }))
  const genericTasks = genericApprovalTasks.map((task) => ({ ...task }))
  return [...materialTasks, ...inboundTasks, ...genericTasks]
    .sort((first, second) => second.appliedAt.localeCompare(first.appliedAt))
}

const buildTasks = (): WarehouseTask[] => buildAllApprovalTasks().filter((task) => task.status === 'pendingApproval')

const paginate = <T>(items: T[], page: number, pageSize: number): WarehouseListResponse<T> => {
  const start = (page - 1) * pageSize
  return { items: items.slice(start, start + pageSize), total: items.length, page, pageSize }
}

const getPageParams = (url: URL): { page: number; pageSize: number } => ({
  page: Math.max(1, Number(url.searchParams.get('page') ?? 1)),
  pageSize: Math.max(1, Number(url.searchParams.get('pageSize') ?? 8)),
})

const getMaterialDetail = (material: MaterialState): WarehouseMaterialDetail => ({
  ...material,
  batches: material.batches,
  recentTransactions: transactions.filter((item) => item.objectType === 'material' && item.objectId === material.id).slice(0, 5),
})

const getProductDetail = (product: ProductState): WarehouseProductDetail => ({
  ...product,
  batches: product.batches,
  recentTransactions: transactions.filter((item) => item.objectType === 'product' && item.objectId === product.id).slice(0, 5),
})

const matchesSummaryFilter = (task: WarehouseTask, filter: WarehouseSummaryFilter | null): boolean => {
  return !filter || filter === 'all' || task.operationType === filter
}

const approveApprovalTask = (taskId: string): WarehouseTask | { message: string; status: number } => {
  const task = buildAllApprovalTasks().find((item) => item.id === taskId)
  if (!task) return { message: '审批业务不存在', status: 404 }
  if (task.status !== 'pendingApproval') return { message: '该业务已处理，请刷新后查看', status: 409 }
  const operatedAt = now()
  const operator = '仓库 · 系统管理员'

  if (task.type === 'materialApplication') {
    const application = materialApplications.find((item) => item.id === task.relatedId)
    if (!application) return { message: '领料申请不存在', status: 404 }
    const insufficient = application.requirements.find((requirement) => {
      const material = findMaterial(requirement.materialId)
      return !material || material.availableQuantity < requirement.requestedQuantity
    })
    if (insufficient) return { message: `${insufficient.materialName} 库存不足，系统已登记缺料`, status: 409 }
    application.requirements.forEach((requirement) => {
      const material = findMaterial(requirement.materialId)
      if (!material) return
      requirement.approvedQuantity = requirement.requestedQuantity
      requirement.dispatchedQuantity = requirement.requestedQuantity
      material.totalQuantity -= requirement.requestedQuantity
      consumeMaterialBatches(material, requirement.requestedQuantity)
      refreshMaterial(material, operatedAt)
      addTransaction(material, 'material', 'materialOutbound', -requirement.requestedQuantity, application.orderNo, application.applicationNo, operator, operatedAt, '领料审批通过，原料确认出库', application)
    })
    application.status = 'completed'
    if (application.sourceType === 'after_sales' && application.sourceId) {
      emitAfterSalesMaterialDispatched({
        afterSalesNo: application.sourceId,
        applicationNo: application.applicationNo,
        operator,
        operatedAt,
      })
    }
  } else if (task.type === 'productInbound') {
    const application = inboundApplications.find((item) => item.id === task.relatedId)
    const product = application ? findProduct(application.productId) : undefined
    if (!application || !product) return { message: '成品入库申请不存在', status: 404 }
    product.totalQuantity += application.requestedQuantity
    product.batches.push({
      id: nextId('PB'), productionOrderNo: application.orderNo, productionBatchNo: application.productionBatchNo,
      technicalVersion: application.technicalVersion, inboundQuantity: application.requestedQuantity, remainingQuantity: application.requestedQuantity,
      inboundAt: operatedAt, location: 'F-待分配', operator,
      sourceType: application.sourceType, sourceId: application.sourceId, sourceLabel: application.sourceLabel,
    })
    product.latestInboundAt = operatedAt
    refreshProduct(product, operatedAt)
    addTransaction(product, 'product', 'productInbound', application.requestedQuantity, application.orderNo, application.applicationNo, operator, operatedAt, '成品入库审批通过，按申请数量确认入库', application)
    application.cumulativeInboundQuantity += application.requestedQuantity
    application.status = 'completed'
    if (application.sourceType === 'after_sales' && application.sourceId && application.productionTaskId) {
      emitAfterSalesInboundCompleted({
        productionTaskId: application.productionTaskId,
        afterSalesNo: application.sourceId,
        afterSalesType: application.sourceLabel?.includes('返修') ? 'repair' : 'replenishment',
        orderNo: application.orderNo,
        customerName: application.customerName ?? application.productName,
        productName: application.productName,
        productId: application.productId,
        productCode: application.productCode,
        productSpecification: application.productSpecification,
        quantity: application.requestedQuantity,
        technicalVersion: application.technicalVersion,
        owner: application.owner ?? application.applicant,
        completedAt: operatedAt,
      })
    }
  } else if (task.type === 'materialInbound') {
    const material = findMaterial(task.materialId ?? '')
    if (!material) return { message: '原材料不存在', status: 404 }
    material.totalQuantity += task.requestedQuantity
    material.batches.push({
      id: nextId('MB'), batchNo: task.businessNo, inboundQuantity: task.requestedQuantity, remainingQuantity: task.requestedQuantity,
      inboundAt: operatedAt, location: 'A-待分配', operator, remark: task.remark,
    })
    refreshMaterial(material, operatedAt)
    addTransaction(material, 'material', 'materialInbound', task.requestedQuantity, task.orderNo, task.businessNo, operator, operatedAt, '原料入库审批通过')
    shortages.filter((item) => item.materialId === material.id && item.status === 'pending' && material.availableQuantity >= item.missingQuantity)
      .forEach((item) => { item.status = 'completed' })
    refreshMaterial(material, operatedAt)
    const genericTask = genericApprovalTasks.find((item) => item.id === task.id)
    if (genericTask) genericTask.status = 'completed'
  } else if (task.type === 'productOutbound') {
    const product = findProduct(task.productId ?? '')
    if (!product) return { message: '成品不存在', status: 404 }
    if (product.totalQuantity < task.requestedQuantity) return { message: '成品库存不足，无法通过出库审批', status: 409 }
    product.totalQuantity -= task.requestedQuantity
    product.reservedQuantity = Math.max(0, product.reservedQuantity - task.requestedQuantity)
    consumeProductBatches(product, task.requestedQuantity)
    refreshProduct(product, operatedAt)
    addTransaction(product, 'product', 'productOutbound', -task.requestedQuantity, task.orderNo, task.businessNo, operator, operatedAt, '成品出库审批通过，发货库存已扣减')
    const genericTask = genericApprovalTasks.find((item) => item.id === task.id)
    if (genericTask) genericTask.status = 'completed'
  }

  syncRequirementAvailability()
  return { ...task, status: 'completed', updatedAt: operatedAt }
}

const rejectApprovalTask = (taskId: string, reason: string): WarehouseTask | { message: string; status: number } => {
  const task = buildAllApprovalTasks().find((item) => item.id === taskId)
  if (!task) return { message: '审批业务不存在', status: 404 }
  if (task.status !== 'pendingApproval') return { message: '该业务已处理，请刷新后查看', status: 409 }
  if (!reason.trim()) return { message: '请填写驳回原因', status: 400 }
  const rejectedAt = now()
  if (task.type === 'materialApplication') {
    const application = materialApplications.find((item) => item.id === task.relatedId)
    if (application) {
      application.status = 'rejected'
      emitWarehouseProductionRejected({
        stage: 'material',
        orderNo: application.orderNo,
        applicationNo: application.applicationNo,
        reason: reason.trim(),
        rejectedAt,
      })
    }
  } else if (task.type === 'productInbound') {
    const application = inboundApplications.find((item) => item.id === task.relatedId)
    if (application) {
      application.status = 'rejected'
      emitWarehouseProductionRejected({
        stage: 'inbound',
        orderNo: application.orderNo,
        applicationNo: application.applicationNo,
        reason: reason.trim(),
        rejectedAt,
      })
    }
  } else {
    const genericTask = genericApprovalTasks.find((item) => item.id === task.id)
    if (genericTask) {
      genericTask.status = 'rejected'
      genericTask.rejectionReason = reason.trim()
    }
  }
  return { ...task, status: 'rejected', rejectionReason: reason.trim(), updatedAt: rejectedAt }
}

const materialActionHandlers = materialApplications.flatMap((seedApplication) => [
  http.post(`/api/material-applications/${seedApplication.id}/approve`, async ({ request }) => {
    await delay(360)
    if (!isAuthorized(request)) return unauthorized()
    const application = materialApplications.find((item) => item.id === seedApplication.id)
    if (!application) return HttpResponse.json({ message: '领料申请不存在' }, { status: 404 })
    if (application.status !== 'pendingApproval' && application.status !== 'shortage') {
      return HttpResponse.json({ message: '当前状态不可审批' }, { status: 409 })
    }
    const payload = await request.json() as MaterialApplicationActionPayload | null
    const approvedQuantities = payload?.approvedQuantities
    const allocations = application.requirements.map((requirement) => {
      const material = findMaterial(requirement.materialId)
      const quantity = approvedQuantities?.[requirement.id] ?? requirement.requestedQuantity
      return { requirement, material, quantity }
    })
    const invalid = allocations.find(({ requirement, material, quantity }) =>
      !material || quantity < 0 || quantity > requirement.requestedQuantity || quantity > material.availableQuantity)
    if (invalid) return HttpResponse.json({ message: `${invalid.requirement.materialName} 可用库存不足，请使用部分批准或标记缺料` }, { status: 409 })
    if (!allocations.some((item) => item.quantity > 0)) {
      return HttpResponse.json({ message: '当前没有可批准的库存，请先标记缺料或完成材料入库' }, { status: 409 })
    }
    allocations.forEach(({ requirement, material, quantity }) => {
      if (!material) return
      requirement.approvedQuantity = quantity
      material.reservedQuantity += quantity
      refreshMaterial(material)
    })
    const fullApproved = application.requirements.every((item) => item.approvedQuantity === item.requestedQuantity)
    application.status = fullApproved ? 'approved' : 'partiallyApproved'
    syncRequirementAvailability()
    return HttpResponse.json(application)
  }),
  http.post(`/api/material-applications/${seedApplication.id}/reject`, async ({ request }) => {
    await delay(300)
    if (!isAuthorized(request)) return unauthorized()
    const application = materialApplications.find((item) => item.id === seedApplication.id)
    if (!application) return HttpResponse.json({ message: '领料申请不存在' }, { status: 404 })
    if (application.status !== 'pendingApproval' && application.status !== 'shortage') {
      return HttpResponse.json({ message: '当前状态不可驳回' }, { status: 409 })
    }
    application.status = 'rejected'
    emitWarehouseProductionRejected({
      stage: 'material',
      orderNo: application.orderNo,
      applicationNo: application.applicationNo,
      reason: '仓库驳回领料申请',
      rejectedAt: now(),
    })
    return HttpResponse.json(application)
  }),
  http.post(`/api/material-applications/${seedApplication.id}/dispatch`, async ({ request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const application = materialApplications.find((item) => item.id === seedApplication.id)
    if (!application) return HttpResponse.json({ message: '领料申请不存在' }, { status: 404 })
    if (!['approved', 'partiallyApproved'].includes(application.status)) {
      return HttpResponse.json({ message: '请先完成领料审批' }, { status: 409 })
    }
    const payload = await request.json() as MaterialApplicationActionPayload
    const dispatchQuantities = payload.dispatchQuantities ?? {}
    const operator = payload.operator?.trim() || '仓库 · 系统管理员'
    const operatedAt = now()
    const dispatches = application.requirements.map((requirement) => ({
      requirement,
      material: findMaterial(requirement.materialId),
      quantity: dispatchQuantities[requirement.id] ?? requirement.approvedQuantity - requirement.dispatchedQuantity,
    }))
    const invalid = dispatches.find(({ requirement, material, quantity }) =>
      !material || quantity < 0 || quantity > requirement.approvedQuantity - requirement.dispatchedQuantity || quantity > material.totalQuantity)
    if (invalid) return HttpResponse.json({ message: `${invalid.requirement.materialName} 出库数量无效` }, { status: 409 })
    if (!dispatches.some((item) => item.quantity > 0)) return HttpResponse.json({ message: '本次出库数量必须大于 0' }, { status: 400 })
    dispatches.forEach(({ requirement, material, quantity }) => {
      if (!material || quantity <= 0) return
      requirement.dispatchedQuantity += quantity
      material.totalQuantity -= quantity
      material.reservedQuantity = Math.max(0, material.reservedQuantity - quantity)
      consumeMaterialBatches(material, quantity)
      refreshMaterial(material, operatedAt)
      addTransaction(material, 'material', 'materialOutbound', -quantity, application.orderNo, application.applicationNo, operator, operatedAt, payload.remark || '生产领料出库')
    })
    const dispatchedAllApproved = application.requirements.every((item) => item.dispatchedQuantity >= item.approvedQuantity)
    if (dispatchedAllApproved) application.status = 'completed'
    syncRequirementAvailability()
    return HttpResponse.json(application)
  }),
])

const inboundActionHandlers = inboundApplications.flatMap((seedApplication) => [
  http.post(`/api/inbound-applications/${seedApplication.id}/approve`, async ({ request }) => {
    await delay(320)
    if (!isAuthorized(request)) return unauthorized()
    const application = inboundApplications.find((item) => item.id === seedApplication.id)
    if (!application) return HttpResponse.json({ message: '成品入库申请不存在' }, { status: 404 })
    if (application.status !== 'pendingApproval') return HttpResponse.json({ message: '当前状态不可审批' }, { status: 409 })
    application.status = 'approved'
    return HttpResponse.json(application)
  }),
  http.post(`/api/inbound-applications/${seedApplication.id}/reject`, async ({ request }) => {
    await delay(300)
    if (!isAuthorized(request)) return unauthorized()
    const application = inboundApplications.find((item) => item.id === seedApplication.id)
    if (!application) return HttpResponse.json({ message: '成品入库申请不存在' }, { status: 404 })
    if (application.status !== 'pendingApproval') return HttpResponse.json({ message: '当前状态不可驳回' }, { status: 409 })
    application.status = 'rejected'
    emitWarehouseProductionRejected({
      stage: 'inbound',
      orderNo: application.orderNo,
      applicationNo: application.applicationNo,
      reason: '仓库驳回入库申请',
      rejectedAt: now(),
    })
    return HttpResponse.json(application)
  }),
  http.post(`/api/inbound-applications/${seedApplication.id}/confirm`, async ({ request }) => {
    await delay(440)
    if (!isAuthorized(request)) return unauthorized()
    const application = inboundApplications.find((item) => item.id === seedApplication.id)
    if (!application) return HttpResponse.json({ message: '成品入库申请不存在' }, { status: 404 })
    if (application.status !== 'approved') return HttpResponse.json({ message: '请先审批通过入库申请' }, { status: 409 })
    const payload = await request.json() as InboundConfirmPayload
    if (payload.actualQuantity <= 0) return HttpResponse.json({ message: '实际入库数量必须大于 0' }, { status: 400 })
    if (payload.actualQuantity !== application.requestedQuantity && !payload.differenceReason?.trim()) {
      return HttpResponse.json({ message: '实际数量与申请数量不一致时必须填写差异原因' }, { status: 400 })
    }
    const product = findProduct(application.productId)
    if (!product) return HttpResponse.json({ message: '成品档案不存在' }, { status: 404 })
    product.totalQuantity += payload.actualQuantity
    product.availableQuantity += payload.actualQuantity
    product.latestInboundAt = payload.inboundAt
    product.batches.push({
      id: nextId('PB'), productionOrderNo: application.orderNo, productionBatchNo: application.productionBatchNo,
      technicalVersion: application.technicalVersion, inboundQuantity: payload.actualQuantity, remainingQuantity: payload.actualQuantity,
      inboundAt: payload.inboundAt, location: payload.location, operator: payload.operator,
      sourceType: application.sourceType, sourceId: application.sourceId, sourceLabel: application.sourceLabel,
    })
    refreshProduct(product, payload.inboundAt)
    const difference = payload.actualQuantity - application.requestedQuantity
    const differenceText = difference === 0 ? '' : `；申请 ${application.requestedQuantity}，实际 ${payload.actualQuantity}，差异 ${difference > 0 ? '+' : ''}${difference}，原因：${payload.differenceReason}`
    addTransaction(product, 'product', 'productInbound', payload.actualQuantity, application.orderNo, application.applicationNo, payload.operator, payload.inboundAt, `${payload.remark || '生产成品入库'}${differenceText}`, application)
    application.cumulativeInboundQuantity += payload.actualQuantity
    application.status = 'completed'
    if (application.sourceType === 'after_sales' && application.sourceId && application.productionTaskId) {
      emitAfterSalesInboundCompleted({
        productionTaskId: application.productionTaskId,
        afterSalesNo: application.sourceId,
        afterSalesType: application.sourceLabel?.includes('返修') ? 'repair' : 'replenishment',
        orderNo: application.orderNo,
        customerName: application.customerName ?? application.productName,
        productName: application.productName,
        productId: application.productId,
        productCode: application.productCode,
        productSpecification: application.productSpecification,
        quantity: payload.actualQuantity,
        technicalVersion: application.technicalVersion,
        owner: application.owner ?? application.applicant,
        completedAt: payload.inboundAt,
      })
    }
    return HttpResponse.json(application)
  }),
])

export const warehouseHandlers = [
  ...materialActionHandlers,
  ...inboundActionHandlers,
  http.post('/api/warehouse/tasks/:id/approve', async ({ params, request }) => {
    await delay(380)
    if (!isAuthorized(request)) return unauthorized()
    const result = approveApprovalTask(String(params.id))
    if ('message' in result) return HttpResponse.json({ message: result.message }, { status: result.status })
    return HttpResponse.json(result)
  }),
  http.post('/api/warehouse/tasks/:id/reject', async ({ params, request }) => {
    await delay(340)
    if (!isAuthorized(request)) return unauthorized()
    const payload = await request.json() as WarehouseTaskRejectPayload
    const result = rejectApprovalTask(String(params.id), payload.reason)
    if ('message' in result) return HttpResponse.json({ message: result.message }, { status: result.status })
    return HttpResponse.json(result)
  }),
  http.get('/api/warehouse/summary', async ({ request }) => {
    await delay(360)
    if (!isAuthorized(request)) return unauthorized()
    const tasks = buildTasks()
    const summary: WarehouseSummary = {
      pendingApproval: tasks.length,
      shortage: shortages.filter((item) => item.status === 'pending').length,
      materialCount: materialStates.length,
      productCount: productStates.length,
      transactionCount: transactions.length,
    }
    return HttpResponse.json(summary)
  }),
  http.get('/api/warehouse/tasks', async ({ request }) => {
    await delay(480)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const operationType = url.searchParams.get('operationType') as WarehouseOperationType | null
    const summaryFilter = url.searchParams.get('summaryFilter') as WarehouseSummaryFilter | null
    const { page, pageSize } = getPageParams(url)
    const items = buildTasks().filter((task) => {
      const matchesKeyword = !keyword || [task.businessNo, task.orderNo ?? '', task.objectName, task.sourceId ?? '', task.sourceLabel ?? ''].some((value) => value.toLowerCase().includes(keyword))
      return matchesKeyword && (!operationType || task.operationType === operationType) && matchesSummaryFilter(task, summaryFilter)
    })
    return HttpResponse.json(paginate(items, page, pageSize))
  }),
  http.get('/api/warehouse/materials', async ({ request }) => {
    await delay(460)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const status = url.searchParams.get('status') as InventoryStatus | null
    const category = url.searchParams.get('category')
    const { page, pageSize } = getPageParams(url)
    const items = materialStates.filter((material) => {
      const matchesKeyword = !keyword || [material.code, material.name, material.specification].some((value) => value.toLowerCase().includes(keyword))
      return matchesKeyword && (!status || material.status === status) && (!category || material.category === category)
    }).map(({ batches: _batches, ...material }) => material)
    return HttpResponse.json(paginate(items, page, pageSize))
  }),
  http.get('/api/warehouse/materials/:id', async ({ params, request }) => {
    await delay(340)
    if (!isAuthorized(request)) return unauthorized()
    const material = findMaterial(String(params.id))
    return material ? HttpResponse.json(getMaterialDetail(material)) : HttpResponse.json({ message: '原材料不存在' }, { status: 404 })
  }),
  http.post('/api/warehouse/materials/:id/inbounds', async ({ params, request }) => {
    await delay(430)
    if (!isAuthorized(request)) return unauthorized()
    const material = findMaterial(String(params.id))
    if (!material) return HttpResponse.json({ message: '原材料不存在' }, { status: 404 })
    const payload = await request.json() as MaterialInboundPayload
    if (payload.quantity <= 0) return HttpResponse.json({ message: '入库数量必须大于 0' }, { status: 400 })
    material.totalQuantity += payload.quantity
    material.batches.push({ id: nextId('MB'), batchNo: payload.batchNo, inboundQuantity: payload.quantity, remainingQuantity: payload.quantity, inboundAt: payload.inboundAt, location: payload.location, operator: payload.operator, remark: payload.remark })
    refreshMaterial(material, payload.inboundAt)
    addTransaction(material, 'material', 'materialInbound', payload.quantity, null, payload.batchNo, payload.operator, payload.inboundAt, payload.remark || '材料入库')
    shortages.filter((item) => item.materialId === material.id && item.status === 'pending' && material.availableQuantity >= item.missingQuantity)
      .forEach((item) => { item.status = 'completed' })
    refreshMaterial(material, payload.inboundAt)
    syncRequirementAvailability()
    return HttpResponse.json(getMaterialDetail(material), { status: 201 })
  }),
  http.get('/api/material-applications', async ({ request }) => {
    await delay(360)
    if (!isAuthorized(request)) return unauthorized()
    syncRequirementAvailability()
    return HttpResponse.json(materialApplications)
  }),
  http.post('/api/material-shortages', async ({ request }) => {
    await delay(360)
    if (!isAuthorized(request)) return unauthorized()
    const payload = await request.json() as MaterialShortagePayload
    const existing = shortages.find((item) => item.sourceApplicationId === payload.sourceApplicationId && item.materialId === payload.materialId && item.status === 'pending')
    if (existing) return HttpResponse.json(existing)
    const shortage: MaterialShortage = {
      id: nextId('SHORT'),
      shortageNo: `QL${Date.now()}`,
      createdAt: now(),
      status: 'pending',
      ...payload,
      orderNo: payload.orderNo ?? null,
    }
    shortages.unshift(shortage)
    const material = findMaterial(shortage.materialId)
    if (material) refreshMaterial(material)
    if (payload.sourceApplicationId) {
      const application = materialApplications.find((item) => item.id === payload.sourceApplicationId)
      if (application && application.status === 'pendingApproval') application.status = 'shortage'
    }
    return HttpResponse.json(shortage, { status: 201 })
  }),
  http.get('/api/warehouse/products', async ({ request }) => {
    await delay(440)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const status = url.searchParams.get('status') as InventoryStatus | null
    const { page, pageSize } = getPageParams(url)
    const items = productStates.filter((product) => {
      const matchesKeyword = !keyword || [product.code, product.name, product.specification].some((value) => value.toLowerCase().includes(keyword))
      return matchesKeyword && (!status || product.status === status)
    }).map(({ batches: _batches, ...product }) => product)
    return HttpResponse.json(paginate(items, page, pageSize))
  }),
  http.get('/api/warehouse/products/:id', async ({ params, request }) => {
    await delay(340)
    if (!isAuthorized(request)) return unauthorized()
    const product = findProduct(String(params.id))
    return product ? HttpResponse.json(getProductDetail(product)) : HttpResponse.json({ message: '成品不存在' }, { status: 404 })
  }),
  http.get('/api/inbound-applications', async ({ request }) => {
    await delay(360)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(inboundApplications)
  }),
  http.post('/api/warehouse/inventory-adjustments', async ({ request }) => {
    await delay(430)
    if (!isAuthorized(request)) return unauthorized()
    const payload = await request.json() as InventoryAdjustmentPayload
    if (payload.quantity === 0) return HttpResponse.json({ message: '调整数量不能为 0' }, { status: 400 })
    const object = payload.objectType === 'material' ? findMaterial(payload.objectId) : findProduct(payload.objectId)
    if (!object) return HttpResponse.json({ message: '库存对象不存在' }, { status: 404 })
    const adjustedTotal = object.totalQuantity + payload.quantity
    if (adjustedTotal < object.reservedQuantity || adjustedTotal < 0) {
      return HttpResponse.json({ message: '调整后库存不能小于已占用数量' }, { status: 409 })
    }
    object.totalQuantity = adjustedTotal
    if (payload.quantity < 0) {
      if (payload.objectType === 'material') consumeMaterialBatches(object as MaterialState, Math.abs(payload.quantity))
      else consumeProductBatches(object as ProductState, Math.abs(payload.quantity))
    }
    if ('batches' in object && payload.quantity > 0) {
      if (payload.objectType === 'material') {
        ;(object as MaterialState).batches.push({ id: nextId('MB'), batchNo: `TZ${Date.now()}`, inboundQuantity: payload.quantity, remainingQuantity: payload.quantity, inboundAt: payload.adjustedAt, location: '调整库位', operator: payload.operator, remark: payload.reason })
      } else {
        ;(object as ProductState).batches.push({ id: nextId('PB'), productionOrderNo: '-', productionBatchNo: `TZ${Date.now()}`, technicalVersion: '-', inboundQuantity: payload.quantity, remainingQuantity: payload.quantity, inboundAt: payload.adjustedAt, location: '调整库位', operator: payload.operator })
      }
    }
    if (payload.objectType === 'material') {
      const material = object as MaterialState
      refreshMaterial(material, payload.adjustedAt)
      shortages.filter((item) => item.materialId === material.id && item.status === 'pending' && material.availableQuantity >= item.missingQuantity)
        .forEach((item) => { item.status = 'completed' })
      refreshMaterial(material, payload.adjustedAt)
    } else refreshProduct(object as ProductState, payload.adjustedAt)
    const transactionType: TransactionType = payload.objectType === 'material'
      ? payload.quantity > 0 ? 'materialInbound' : 'materialOutbound'
      : payload.quantity > 0 ? 'productInbound' : 'productOutbound'
    const transaction = addTransaction(object, payload.objectType, transactionType, payload.quantity, null, null, payload.operator, payload.adjustedAt, `库存调整：${payload.reason}${payload.remark ? `；${payload.remark}` : ''}`)
    if (payload.taskId) {
      const task = adjustmentTasks.find((item) => item.id === payload.taskId)
      if (task) task.status = 'completed'
    }
    syncRequirementAvailability()
    return HttpResponse.json(transaction, { status: 201 })
  }),
  http.get('/api/warehouse/transactions', async ({ request }) => {
    await delay(480)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const orderNo = url.searchParams.get('orderNo')?.trim().toLowerCase()
    const type = url.searchParams.get('type') as TransactionType | null
    const startDate = url.searchParams.get('startDate')
    const endDate = url.searchParams.get('endDate')
    const objectId = url.searchParams.get('objectId')
    const { page, pageSize } = getPageParams(url)
    const items = transactions.filter((transaction) => {
      const matchesKeyword = !keyword || [transaction.objectCode, transaction.objectName, transaction.specification].some((value) => value.toLowerCase().includes(keyword))
      const matchesOrder = !orderNo || (transaction.orderNo ?? '').toLowerCase().includes(orderNo)
      const date = transaction.operatedAt.slice(0, 10)
      return matchesKeyword && matchesOrder && (!type || transaction.type === type) && (!startDate || date >= startDate) && (!endDate || date <= endDate) && (!objectId || transaction.objectId === objectId)
    }).sort((first, second) => second.operatedAt.localeCompare(first.operatedAt))
    return HttpResponse.json(paginate(items, page, pageSize))
  }),
]

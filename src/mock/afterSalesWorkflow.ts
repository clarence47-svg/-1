import type { AfterSalesType } from '../types/afterSales'
import type {
  TechnicalDrawing,
  TechnicalMaterial,
  TechnicalPreparationDetail,
  TechnicalVersion,
} from '../types/technicalPreparation'

export type AfterSalesWorkflowStage =
  | 'waiting_material'
  | 'waiting_production'
  | 'waiting_inbound'
  | 'waiting_shipping'
  | 'shipping'

export interface AfterSalesTechnicalConfirmedEvent {
  technicalTaskId: string
  productionTaskId: string
  afterSalesNo: string
  afterSalesType: AfterSalesType
  orderNo: string
  customerName: string
  productName: string
  quantity: number
  technicalVersion: string
  owner: string
  confirmedAt: string
  detail: TechnicalPreparationDetail
  materials: TechnicalMaterial[]
  drawings: TechnicalDrawing[]
  versions: TechnicalVersion[]
}

export interface AfterSalesMaterialApplicationEvent {
  productionTaskId: string
  afterSalesNo: string
  afterSalesType: AfterSalesType
  orderNo: string
  productName: string
  technicalVersion: string
  productionOwner: string
  applicationId: string
  applicationNo: string
  materialId: string
  materialName: string
  materialSpecification: string
  materialUnit: string
  requestedQuantity: number
  applicant: string
  appliedAt: string
  remark: string
}

export interface AfterSalesMaterialDispatchedEvent {
  afterSalesNo: string
  applicationNo: string
  operator: string
  operatedAt: string
}

export interface AfterSalesWorkflowStageEvent {
  afterSalesNo: string
  stage: AfterSalesWorkflowStage
  operator: string
  operatedAt: string
  detail: string
}

export interface AfterSalesInboundCompletedEvent {
  productionTaskId: string
  afterSalesNo: string
  afterSalesType: AfterSalesType
  orderNo: string
  customerName: string
  productName: string
  productId: string
  productCode: string
  productSpecification: string
  quantity: number
  technicalVersion: string
  owner: string
  completedAt: string
}

export interface AfterSalesShipmentCompletedEvent {
  afterSalesNo: string
  shipmentNo: string
  quantity: number
  receivingCompany: string
  consignee: string
  phone: string
  address: string
  logisticsCompany: string
  logisticsNo: string
  shippedAt: string
  shipper: string
  remark: string
}

type Listener<T> = (event: T) => void

const technicalConfirmedListeners: Listener<AfterSalesTechnicalConfirmedEvent>[] = []
const materialApplicationListeners: Listener<AfterSalesMaterialApplicationEvent>[] = []
const materialDispatchedListeners: Listener<AfterSalesMaterialDispatchedEvent>[] = []
const stageListeners: Listener<AfterSalesWorkflowStageEvent>[] = []
const inboundCompletedListeners: Listener<AfterSalesInboundCompletedEvent>[] = []
const shipmentCompletedListeners: Listener<AfterSalesShipmentCompletedEvent>[] = []

export const getAfterSalesSourceLabel = (type: AfterSalesType, _afterSalesNo: string): string =>
  type === 'repair' ? '售后返修' : '售后补货'

export const onAfterSalesTechnicalConfirmed = (listener: Listener<AfterSalesTechnicalConfirmedEvent>): void => {
  technicalConfirmedListeners.push(listener)
}

export const emitAfterSalesTechnicalConfirmed = (event: AfterSalesTechnicalConfirmedEvent): void => {
  technicalConfirmedListeners.forEach((listener) => listener(event))
}

export const onAfterSalesMaterialApplication = (listener: Listener<AfterSalesMaterialApplicationEvent>): void => {
  materialApplicationListeners.push(listener)
}

export const emitAfterSalesMaterialApplication = (event: AfterSalesMaterialApplicationEvent): void => {
  materialApplicationListeners.forEach((listener) => listener(event))
}

export const onAfterSalesMaterialDispatched = (listener: Listener<AfterSalesMaterialDispatchedEvent>): void => {
  materialDispatchedListeners.push(listener)
}

export const emitAfterSalesMaterialDispatched = (event: AfterSalesMaterialDispatchedEvent): void => {
  materialDispatchedListeners.forEach((listener) => listener(event))
}

export const onAfterSalesWorkflowStage = (listener: Listener<AfterSalesWorkflowStageEvent>): void => {
  stageListeners.push(listener)
}

export const emitAfterSalesWorkflowStage = (event: AfterSalesWorkflowStageEvent): void => {
  stageListeners.forEach((listener) => listener(event))
}

export const onAfterSalesInboundCompleted = (listener: Listener<AfterSalesInboundCompletedEvent>): void => {
  inboundCompletedListeners.push(listener)
}

export const emitAfterSalesInboundCompleted = (event: AfterSalesInboundCompletedEvent): void => {
  inboundCompletedListeners.forEach((listener) => listener(event))
}

export const onAfterSalesShipmentCompleted = (listener: Listener<AfterSalesShipmentCompletedEvent>): void => {
  shipmentCompletedListeners.push(listener)
}

export const emitAfterSalesShipmentCompleted = (event: AfterSalesShipmentCompletedEvent): void => {
  shipmentCompletedListeners.forEach((listener) => listener(event))
}

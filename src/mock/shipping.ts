import { delay, http, HttpResponse } from 'msw'
import type {
  ApproveShippingApplicationPayload,
  CancelShippingApplicationPayload,
  ConfirmShipmentPayload,
  CreateShippingApplicationPayload,
  CreateShippingExceptionPayload,
  RejectShippingApplicationPayload,
  ShipmentRecord,
  ShippingActivity,
  ShippingApplication,
  ShippingApprovalStatus,
  ShippingException,
  ShippingFilterKey,
  ShippingOrderDetail,
  ShippingOrderListItem,
  ShippingOrdersResponse,
  ShippingPermissions,
  ShippingStatus,
  ShippingSummary,
} from '../types/shipping'
import {
  emitAfterSalesShipmentCompleted,
  getAfterSalesSourceLabel,
  onAfterSalesInboundCompleted,
} from './afterSalesWorkflow'
import {
  ensureShippingProductInventory,
  releaseFinishedProductInventory,
  reserveFinishedProductInventory,
  shipFinishedProductInventory,
} from './warehouse'

interface ShippingOrderState {
  id: string
  orderNo: string
  customerName: string
  productId: string
  productCode: string
  productName: string
  productSpecification: string
  executionQuantity: number
  inboundQuantity: number
  shippedQuantity: number
  reservedQuantity: number
  latestShipmentAt: string | null
  owner: string
  updatedAt: string
  sourceType?: 'after_sales'
  sourceId?: string
  sourceLabel?: string
}

const permissions: ShippingPermissions = {
  canApplyShipment: true,
  canApproveShipment: true,
  canRejectShipment: true,
  canConfirmShipment: true,
  canCancelShipment: true,
  canHandleShipmentException: true,
}

const shippingOrders: ShippingOrderState[] = [
  { id: 'ASPROD-AS202608006', orderNo: 'HT202608008', customerName: '深圳市远拓自动化有限公司', productId: 'AS-PROD-AS202608006', productCode: 'AS202608006', productName: '自动化输送单元', productSpecification: '售后补货', executionQuantity: 5, inboundQuantity: 5, shippedQuantity: 0, reservedQuantity: 0, latestShipmentAt: null, owner: '李四', updatedAt: '2026-08-11 09:40', sourceType: 'after_sales', sourceId: 'AS202608006', sourceLabel: '售后补货' },
  { id: 'O001', orderNo: 'HT202608001', customerName: '广州市星河设备有限公司', productId: 'PROD001', productCode: 'P001', productName: '智能装配工作台', productSpecification: 'OPM-A100', executionQuantity: 110, inboundQuantity: 80, shippedQuantity: 10, reservedQuantity: 15, latestShipmentAt: '2026-08-09 16:40', owner: '张三', updatedAt: '2026-08-10 09:30' },
  { id: 'PO004', orderNo: 'HT202608030', customerName: '东莞市智造装备有限公司', productId: 'PROD002', productCode: 'P002', productName: '高速分拣模块', productSpecification: 'SORT-90', executionQuantity: 90, inboundQuantity: 70, shippedQuantity: 20, reservedQuantity: 20, latestShipmentAt: '2026-08-08 15:20', owner: '王五', updatedAt: '2026-08-10 10:15' },
  { id: 'O006', orderNo: 'HT202607018', customerName: '中山市汇达装备有限公司', productId: 'PROD003', productCode: 'P003', productName: '视觉检测工作站', productSpecification: 'VISION-30', executionQuantity: 30, inboundQuantity: 30, shippedQuantity: 12, reservedQuantity: 0, latestShipmentAt: '2026-08-07 13:20', owner: '林海', updatedAt: '2026-08-09 17:10' },
  { id: 'O005', orderNo: 'HT202607026', customerName: '珠海市新锐机电有限公司', productId: 'PROD005', productCode: 'P005', productName: '电气控制模块', productSpecification: 'ECM-60', executionQuantity: 60, inboundQuantity: 60, shippedQuantity: 60, reservedQuantity: 0, latestShipmentAt: '2026-08-01 14:35', owner: '周楠', updatedAt: '2026-08-01 14:35' },
  { id: 'O003', orderNo: 'HT202608008', customerName: '深圳市远拓自动化有限公司', productId: 'PROD006', productCode: 'P006', productName: '自动化输送单元', productSpecification: 'CONVEY-100', executionQuantity: 100, inboundQuantity: 100, shippedQuantity: 50, reservedQuantity: 0, latestShipmentAt: '2026-08-09 11:15', owner: '张三', updatedAt: '2026-08-10 08:40' },
  { id: 'O002', orderNo: 'HT202608005', customerName: '佛山市华南智造有限公司', productId: 'PROD007', productCode: 'P007', productName: '精密控制柜', productSpecification: 'CAB-80', executionQuantity: 80, inboundQuantity: 60, shippedQuantity: 0, reservedQuantity: 0, latestShipmentAt: null, owner: '王五', updatedAt: '2026-08-10 09:45' },
  { id: 'PO002', orderNo: 'HT202608025', customerName: '佛山市联创自动化有限公司', productId: 'PROD004', productCode: 'P004', productName: '智能检测治具', productSpecification: 'FIXTURE-60', executionQuantity: 60, inboundQuantity: 0, shippedQuantity: 0, reservedQuantity: 0, latestShipmentAt: null, owner: '林海', updatedAt: '2026-08-08 14:30' },
  { id: 'O004', orderNo: 'HT202608012', customerName: '东莞市启明工业科技有限公司', productId: 'PROD008', productCode: 'P008', productName: '工装夹具套件', productSpecification: 'TOOLING-50', executionQuantity: 50, inboundQuantity: 20, shippedQuantity: 0, reservedQuantity: 0, latestShipmentAt: null, owner: '周楠', updatedAt: '2026-08-10 08:20' },
  { id: 'O008', orderNo: 'HT202608021', customerName: '江门市恒力机械有限公司', productId: 'PROD009', productCode: 'P009', productName: '非标测试治具', productSpecification: 'TEST-25', executionQuantity: 25, inboundQuantity: 10, shippedQuantity: 0, reservedQuantity: 0, latestShipmentAt: null, owner: '张三', updatedAt: '2026-08-09 16:25' },
  { id: 'O007', orderNo: 'HT202608016', customerName: '惠州市科锐制造有限公司', productId: 'PROD010', productCode: 'P010', productName: '伺服压装设备', productSpecification: 'SERVO-40', executionQuantity: 40, inboundQuantity: 15, shippedQuantity: 0, reservedQuantity: 0, latestShipmentAt: null, owner: '王五', updatedAt: '2026-08-09 15:10' },
]

const applications: ShippingApplication[] = [
  { id: 'SA001', applicationNo: 'CK202608001', sequence: 1, orderId: 'O001', orderNo: 'HT202608001', productName: '智能装配工作台', requestedQuantity: 12, approvedQuantity: 12, actualQuantity: 10, receivingCompany: '广州市星河设备有限公司', consignee: '赵经理', phone: '13800138001', address: '广州市黄埔区开创大道 88 号', expectedShippingDate: '2026-08-09', logisticsMethod: '公路运输', remark: '首批交付', applicant: '仓库 · 林海', appliedAt: '2026-08-08 09:20', status: 'shipped', approver: '管理员 · 李四', approvedAt: '2026-08-08 10:10', rejectionReason: null, approvalRemark: '同意首批发货', cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: 'SR001' },
  { id: 'SA002', applicationNo: 'CK202608002', sequence: 2, orderId: 'O001', orderNo: 'HT202608001', productName: '智能装配工作台', requestedQuantity: 15, approvedQuantity: 15, actualQuantity: null, receivingCompany: '广州市星河设备有限公司', consignee: '赵经理', phone: '13800138001', address: '广州市黄埔区开创大道 88 号', expectedShippingDate: '2026-08-11', logisticsMethod: '专车', remark: '第二批交付', applicant: '仓库 · 林海', appliedAt: '2026-08-10 09:05', status: 'pendingShipment', approver: '管理员 · 李四', approvedAt: '2026-08-10 09:30', rejectionReason: null, approvalRemark: '审批通过', cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: null },
  { id: 'SA003', applicationNo: 'CK202608003', sequence: 1, orderId: 'PO004', orderNo: 'HT202608030', productName: '高速分拣模块', requestedQuantity: 20, approvedQuantity: 20, actualQuantity: 20, receivingCompany: '东莞市智造装备有限公司', consignee: '吴工', phone: '13900139002', address: '东莞市松山湖工业北路 16 号', expectedShippingDate: '2026-08-08', logisticsMethod: '顺丰重货', remark: '', applicant: '仓库 · 黄静', appliedAt: '2026-08-08 09:10', status: 'shipped', approver: '管理员 · 李四', approvedAt: '2026-08-08 10:00', rejectionReason: null, approvalRemark: '', cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: 'SR002' },
  { id: 'SA004', applicationNo: 'CK202608004', sequence: 2, orderId: 'PO004', orderNo: 'HT202608030', productName: '高速分拣模块', requestedQuantity: 20, approvedQuantity: 20, actualQuantity: null, receivingCompany: '东莞市智造装备有限公司', consignee: '吴工', phone: '13900139002', address: '东莞市松山湖工业北路 16 号', expectedShippingDate: '2026-08-11', logisticsMethod: '专车', remark: '第二批', applicant: '仓库 · 黄静', appliedAt: '2026-08-09 16:20', status: 'pendingShipment', approver: '管理员 · 李四', approvedAt: '2026-08-10 08:30', rejectionReason: null, approvalRemark: '', cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: null },
  { id: 'SA005', applicationNo: 'CK202608005', sequence: 3, orderId: 'PO004', orderNo: 'HT202608030', productName: '高速分拣模块', requestedQuantity: 10, approvedQuantity: null, actualQuantity: null, receivingCompany: '东莞市智造装备有限公司', consignee: '吴工', phone: '13900139002', address: '东莞市松山湖工业北路 16 号', expectedShippingDate: '2026-08-12', logisticsMethod: '专车', remark: '第三批申请', applicant: '仓库 · 黄静', appliedAt: '2026-08-10 10:15', status: 'pendingApproval', approver: null, approvedAt: null, rejectionReason: null, approvalRemark: null, cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: null },
  { id: 'SA006', applicationNo: 'CK202607018', sequence: 1, orderId: 'O006', orderNo: 'HT202607018', productName: '视觉检测工作站', requestedQuantity: 12, approvedQuantity: 12, actualQuantity: 12, receivingCompany: '中山市汇达装备有限公司', consignee: '何经理', phone: '13700137003', address: '中山市火炬开发区科技东路 8 号', expectedShippingDate: '2026-08-07', logisticsMethod: '德邦物流', remark: '', applicant: '仓库 · 林海', appliedAt: '2026-08-06 14:20', status: 'shipped', approver: '管理员 · 李四', approvedAt: '2026-08-06 15:05', rejectionReason: null, approvalRemark: '', cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: 'SR003' },
  { id: 'SA007', applicationNo: 'CK202607026A', sequence: 1, orderId: 'O005', orderNo: 'HT202607026', productName: '电气控制模块', requestedQuantity: 30, approvedQuantity: 30, actualQuantity: 30, receivingCompany: '珠海市新锐机电有限公司', consignee: '陈主管', phone: '13600136004', address: '珠海市香洲区金鼎工业园 2 栋', expectedShippingDate: '2026-07-30', logisticsMethod: '顺丰重货', remark: '', applicant: '仓库 · 黄静', appliedAt: '2026-07-29 09:20', status: 'shipped', approver: '管理员 · 李四', approvedAt: '2026-07-29 10:10', rejectionReason: null, approvalRemark: '', cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: 'SR004' },
  { id: 'SA008', applicationNo: 'CK202607026B', sequence: 2, orderId: 'O005', orderNo: 'HT202607026', productName: '电气控制模块', requestedQuantity: 30, approvedQuantity: 30, actualQuantity: 30, receivingCompany: '珠海市新锐机电有限公司', consignee: '陈主管', phone: '13600136004', address: '珠海市香洲区金鼎工业园 2 栋', expectedShippingDate: '2026-08-01', logisticsMethod: '专车', remark: '尾批', applicant: '仓库 · 黄静', appliedAt: '2026-07-31 10:20', status: 'shipped', approver: '管理员 · 李四', approvedAt: '2026-07-31 11:00', rejectionReason: null, approvalRemark: '', cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: 'SR005' },
  { id: 'SA009', applicationNo: 'CK202608008', sequence: 1, orderId: 'O003', orderNo: 'HT202608008', productName: '自动化输送单元', requestedQuantity: 50, approvedQuantity: 50, actualQuantity: 50, receivingCompany: '深圳市远拓自动化有限公司', consignee: '郑工', phone: '13500135005', address: '深圳市宝安区福海街道智造园 6 号', expectedShippingDate: '2026-08-09', logisticsMethod: '德邦物流', remark: '', applicant: '仓库 · 林海', appliedAt: '2026-08-08 14:10', status: 'shipped', approver: '管理员 · 李四', approvedAt: '2026-08-08 15:00', rejectionReason: null, approvalRemark: '', cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: 'SR006' },
  { id: 'SA010', applicationNo: 'CK202608010', sequence: 1, orderId: 'O002', orderNo: 'HT202608005', productName: '精密控制柜', requestedQuantity: 20, approvedQuantity: null, actualQuantity: null, receivingCompany: '佛山市华南智造有限公司', consignee: '梁经理', phone: '13400134006', address: '佛山市南海区狮山镇装备产业园', expectedShippingDate: '2026-08-12', logisticsMethod: '专车', remark: '首批发货', applicant: '仓库 · 黄静', appliedAt: '2026-08-10 09:45', status: 'pendingApproval', approver: null, approvedAt: null, rejectionReason: null, approvalRemark: null, cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: null },
  { id: 'SA011', applicationNo: 'CK202608011', sequence: 1, orderId: 'O008', orderNo: 'HT202608021', productName: '非标测试治具', requestedQuantity: 10, approvedQuantity: null, actualQuantity: null, receivingCompany: '江门市恒力机械有限公司', consignee: '罗工', phone: '13300133007', address: '江门市蓬江区建设三路 66 号', expectedShippingDate: '2026-08-12', logisticsMethod: '顺丰重货', remark: '', applicant: '仓库 · 林海', appliedAt: '2026-08-09 14:20', status: 'cancelled', approver: null, approvedAt: null, rejectionReason: null, approvalRemark: null, cancelledBy: '仓库 · 林海', cancelledAt: '2026-08-09 16:25', cancellationReason: '客户临时调整收货日期', cancellationRemark: '待客户确认后重新申请', shipmentRecordId: null },
  { id: 'SA012', applicationNo: 'CK202608012', sequence: 1, orderId: 'O007', orderNo: 'HT202608016', productName: '伺服压装设备', requestedQuantity: 15, approvedQuantity: null, actualQuantity: null, receivingCompany: '惠州市科锐制造有限公司', consignee: '马经理', phone: '13200132008', address: '惠州市仲恺高新区和畅五路', expectedShippingDate: '2026-08-11', logisticsMethod: '专车', remark: '', applicant: '仓库 · 黄静', appliedAt: '2026-08-09 14:30', status: 'rejected', approver: '管理员 · 李四', approvedAt: '2026-08-09 15:10', rejectionReason: '客户收货地址尚未最终确认', approvalRemark: '确认地址后重新提交', cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: null },
]

const shipmentRecords: ShipmentRecord[] = [
  { id: 'SR001', shipmentNo: 'FH202608006', sequence: 1, orderId: 'O001', applicationId: 'SA001', applicationNo: 'CK202608001', requestedQuantity: 12, approvedQuantity: 12, actualQuantity: 10, differenceQuantity: -2, differenceReason: '装车复核发现 2 件包装待加固，转入下批发货', shippedAt: '2026-08-09 16:40', logisticsCompany: '顺丰重货', logisticsNo: 'SF1234567890', transportMethod: '公路运输', shipper: '林海', logisticsStatus: '运输中', receivingCompany: '广州市星河设备有限公司', consignee: '赵经理', phone: '13800138001', address: '广州市黄埔区开创大道 88 号', remark: '首批交付' },
  { id: 'SR002', shipmentNo: 'FH202608008', sequence: 1, orderId: 'PO004', applicationId: 'SA003', applicationNo: 'CK202608003', requestedQuantity: 20, approvedQuantity: 20, actualQuantity: 20, differenceQuantity: 0, differenceReason: null, shippedAt: '2026-08-08 15:20', logisticsCompany: '顺丰重货', logisticsNo: 'SF2234567890', transportMethod: '公路运输', shipper: '黄静', logisticsStatus: '已签收', receivingCompany: '东莞市智造装备有限公司', consignee: '吴工', phone: '13900139002', address: '东莞市松山湖工业北路 16 号', remark: '' },
  { id: 'SR003', shipmentNo: 'FH202608003', sequence: 1, orderId: 'O006', applicationId: 'SA006', applicationNo: 'CK202607018', requestedQuantity: 12, approvedQuantity: 12, actualQuantity: 12, differenceQuantity: 0, differenceReason: null, shippedAt: '2026-08-07 13:20', logisticsCompany: '德邦物流', logisticsNo: 'DB9876543210', transportMethod: '公路运输', shipper: '林海', logisticsStatus: '已签收', receivingCompany: '中山市汇达装备有限公司', consignee: '何经理', phone: '13700137003', address: '中山市火炬开发区科技东路 8 号', remark: '' },
  { id: 'SR004', shipmentNo: 'FH202607029', sequence: 1, orderId: 'O005', applicationId: 'SA007', applicationNo: 'CK202607026A', requestedQuantity: 30, approvedQuantity: 30, actualQuantity: 30, differenceQuantity: 0, differenceReason: null, shippedAt: '2026-07-30 10:10', logisticsCompany: '顺丰重货', logisticsNo: 'SF3234567890', transportMethod: '公路运输', shipper: '黄静', logisticsStatus: '已签收', receivingCompany: '珠海市新锐机电有限公司', consignee: '陈主管', phone: '13600136004', address: '珠海市香洲区金鼎工业园 2 栋', remark: '' },
  { id: 'SR005', shipmentNo: 'FH202608001', sequence: 2, orderId: 'O005', applicationId: 'SA008', applicationNo: 'CK202607026B', requestedQuantity: 30, approvedQuantity: 30, actualQuantity: 30, differenceQuantity: 0, differenceReason: null, shippedAt: '2026-08-01 14:35', logisticsCompany: '企业专车', logisticsNo: 'ZC20260801001', transportMethod: '专车', shipper: '黄静', logisticsStatus: '已签收', receivingCompany: '珠海市新锐机电有限公司', consignee: '陈主管', phone: '13600136004', address: '珠海市香洲区金鼎工业园 2 栋', remark: '尾批' },
  { id: 'SR006', shipmentNo: 'FH202608009', sequence: 1, orderId: 'O003', applicationId: 'SA009', applicationNo: 'CK202608008', requestedQuantity: 50, approvedQuantity: 50, actualQuantity: 50, differenceQuantity: 0, differenceReason: null, shippedAt: '2026-08-09 11:15', logisticsCompany: '德邦物流', logisticsNo: 'DB1234509876', transportMethod: '公路运输', shipper: '林海', logisticsStatus: '运输异常', receivingCompany: '深圳市远拓自动化有限公司', consignee: '郑工', phone: '13500135005', address: '深圳市宝安区福海街道智造园 6 号', remark: '' },
]

const exceptions: ShippingException[] = [
  { id: 'SE001', orderId: 'O001', shipmentRecordId: 'SR001', type: 'quantity', description: '实际发货 10 件，较批准数量少 2 件', occurredAt: '2026-08-09 16:40', owner: '林海', status: 'completed', result: '差异数量已释放占用库存并转入下一批申请', completedAt: '2026-08-09 17:05', remark: '' },
  { id: 'SE002', orderId: 'O003', shipmentRecordId: 'SR006', type: 'logistics', description: '承运车辆途中故障，预计延迟 1 天送达', occurredAt: '2026-08-10 08:40', owner: '张三', status: 'processing', result: null, completedAt: null, remark: '物流公司已安排替换车辆' },
]

const activities: ShippingActivity[] = [
  { id: 'ACT001', orderId: 'O001', time: '2026-08-10 09:30', operator: '管理员 · 李四', action: '审批通过出货申请', detail: '申请数量：15', tone: 'completed' },
  { id: 'ACT002', orderId: 'O001', time: '2026-08-10 09:05', operator: '仓库 · 林海', action: '提交出货申请', detail: '申请数量：15', tone: 'partial' },
  { id: 'ACT003', orderId: 'O001', time: '2026-08-09 16:40', operator: '林海', action: '确认实际发货', detail: '实际发货：10 · 物流单号：SF1234567890', tone: 'completed' },
  { id: 'ACT004', orderId: 'PO004', time: '2026-08-10 10:15', operator: '仓库 · 黄静', action: '提交出货申请', detail: '申请数量：10', tone: 'partial' },
  { id: 'ACT005', orderId: 'O003', time: '2026-08-10 08:40', operator: '张三', action: '记录物流异常', detail: '承运车辆途中故障，预计延迟 1 天送达', tone: 'overdue' },
  { id: 'ACT006', orderId: 'O008', time: '2026-08-09 16:25', operator: '仓库 · 林海', action: '取消出货申请', detail: '客户临时调整收货日期', tone: 'pending' },
  { id: 'ACT007', orderId: 'O007', time: '2026-08-09 15:10', operator: '管理员 · 李四', action: '驳回出货申请', detail: '客户收货地址尚未最终确认', tone: 'overdue' },
]

shippingOrders.forEach((order) => {
  ensureShippingProductInventory({
    id: order.productId,
    code: order.productCode,
    name: order.productName,
    specification: order.productSpecification,
    orderNo: order.orderNo,
    totalQuantity: order.inboundQuantity - order.shippedQuantity,
    reservedQuantity: order.reservedQuantity,
    cumulativeInboundQuantity: order.inboundQuantity,
    updatedAt: order.updatedAt,
  })
})

let sequence = 20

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

const getOrderApplications = (orderId: string): ShippingApplication[] => applications
  .filter((application) => application.orderId === orderId)
  .sort((first, second) => second.appliedAt.localeCompare(first.appliedAt))

const getOrderShipments = (orderId: string): ShipmentRecord[] => shipmentRecords
  .filter((record) => record.orderId === orderId)
  .sort((first, second) => second.shippedAt.localeCompare(first.shippedAt))

const getOrderExceptions = (orderId: string): ShippingException[] => exceptions
  .filter((exception) => exception.orderId === orderId)
  .sort((first, second) => second.occurredAt.localeCompare(first.occurredAt))

const getOrderActivities = (orderId: string): ShippingActivity[] => activities
  .filter((activity) => activity.orderId === orderId)
  .sort((first, second) => second.time.localeCompare(first.time))

const getApprovalStatus = (orderId: string): ShippingApprovalStatus => {
  const orderApplications = getOrderApplications(orderId)
  if (orderApplications.some((application) => application.status === 'pendingApproval')) return 'pending'
  if (orderApplications.some((application) => application.status === 'pendingShipment')) return 'approved'
  const latest = orderApplications[0]
  if (!latest) return 'none'
  if (latest.status === 'rejected') return 'rejected'
  if (latest.status === 'cancelled') return 'cancelled'
  return 'approved'
}

const getShippingStatus = (order: ShippingOrderState): ShippingStatus => {
  const orderApplications = getOrderApplications(order.id)
  const unresolvedException = getOrderExceptions(order.id).find((exception) => exception.status !== 'completed')
  if (unresolvedException?.type === 'logistics') return 'logisticsException'
  if (unresolvedException) return 'shippingException'
  if (orderApplications.some((application) => application.status === 'pendingApproval')) return 'pendingApproval'
  if (orderApplications.some((application) => application.status === 'pendingShipment')) return 'pendingShipment'
  if (order.shippedQuantity >= order.executionQuantity) return 'shipped'
  if (order.shippedQuantity > 0) return 'partial'
  const latest = orderApplications[0]
  if (latest?.status === 'rejected') return 'approvalRejected'
  if (latest?.status === 'cancelled') return 'cancelled'
  if (order.inboundQuantity > order.shippedQuantity + order.reservedQuantity) return 'available'
  return 'notShipped'
}

const receivableShippingStatusLabels: Record<ShippingStatus, string> = {
  notShipped: '未发货',
  available: '可发货',
  pendingApproval: '待审批',
  pendingShipment: '待发货',
  partial: '部分发货',
  shipped: '已发货',
  approvalRejected: '审批驳回',
  shippingException: '发货异常',
  logisticsException: '物流异常',
  cancelled: '已取消',
}

export const getReceivableShippingInfo = (orderId: string, orderNo: string) => {
  const order = shippingOrders.find((item) => item.sourceType !== 'after_sales' && (item.id === orderId || item.orderNo === orderNo))
  if (!order) {
    return { shippingStatusLabel: '未进入发货', shippingBatchCount: 0, shippedBatchCount: 0 }
  }

  const validApplications = getOrderApplications(order.id)
    .filter((application) => !['rejected', 'cancelled'].includes(application.status))
  return {
    shippingStatusLabel: receivableShippingStatusLabels[getShippingStatus(order)],
    shippingBatchCount: validApplications.length,
    shippedBatchCount: validApplications.filter((application) => application.status === 'shipped').length,
  }
}

const toListItem = (order: ShippingOrderState): ShippingOrderListItem => {
  const orderApplications = getOrderApplications(order.id)
  const latestException = getOrderExceptions(order.id)[0]
  const latestApplication = orderApplications.find((application) => ['pendingApproval', 'pendingShipment'].includes(application.status)) ?? orderApplications[0]
  return {
    ...order,
    availableQuantity: Math.max(0, order.inboundQuantity - order.shippedQuantity - order.reservedQuantity),
    shippingStatus: getShippingStatus(order),
    approvalStatus: getApprovalStatus(order.id),
    latestApplicationId: latestApplication?.id ?? null,
    latestExceptionType: latestException?.type ?? null,
    latestExceptionStatus: latestException?.status ?? null,
    hasException: Boolean(latestException),
    permissions,
  }
}

const toDetail = (order: ShippingOrderState): ShippingOrderDetail => ({
  ...toListItem(order),
  products: [{
    productId: order.productId,
    productCode: order.productCode,
    productName: order.productName,
    productSpecification: order.productSpecification,
    executionQuantity: order.executionQuantity,
    inboundQuantity: order.inboundQuantity,
    shippedQuantity: order.shippedQuantity,
    reservedQuantity: order.reservedQuantity,
    availableQuantity: Math.max(0, order.inboundQuantity - order.shippedQuantity - order.reservedQuantity),
    shippingStatus: getShippingStatus(order),
    updatedAt: order.updatedAt,
  }],
  applications: getOrderApplications(order.id),
  shipmentRecords: getOrderShipments(order.id),
  exceptions: getOrderExceptions(order.id),
  activities: getOrderActivities(order.id),
})

const buildSummary = (): ShippingSummary => ({
  available: shippingOrders.filter((order) => order.inboundQuantity > order.shippedQuantity + order.reservedQuantity).length,
  pendingApproval: shippingOrders.filter((order) => getOrderApplications(order.id).some((application) => application.status === 'pendingApproval')).length,
  pendingShipment: shippingOrders.filter((order) => getOrderApplications(order.id).some((application) => application.status === 'pendingShipment')).length,
  partial: shippingOrders.filter((order) => order.shippedQuantity > 0 && order.shippedQuantity < order.executionQuantity).length,
  pendingShipmentGroup: shippingOrders.filter((order) => ['pendingShipment', 'partial'].includes(getShippingStatus(order))).length,
  shipped: shippingOrders.filter((order) => order.shippedQuantity >= order.executionQuantity).length,
  exception: shippingOrders.filter((order) => getOrderExceptions(order.id).length > 0).length,
})

const matchesCategory = (order: ShippingOrderState, category: ShippingFilterKey | null): boolean => {
  if (!category || category === 'all') return true
  const shippingStatus = getShippingStatus(order)
  if (category === 'availableGroup') return ['available', 'pendingApproval'].includes(shippingStatus)
  if (category === 'pendingShipmentGroup') return ['pendingShipment', 'partial'].includes(shippingStatus)
  if (category === 'available') return order.inboundQuantity > order.shippedQuantity + order.reservedQuantity
  if (category === 'pendingApproval') return getOrderApplications(order.id).some((application) => application.status === 'pendingApproval')
  if (category === 'pendingShipment') return getOrderApplications(order.id).some((application) => application.status === 'pendingShipment')
  if (category === 'partial') return order.shippedQuantity > 0 && order.shippedQuantity < order.executionQuantity
  if (category === 'shipped') return order.shippedQuantity >= order.executionQuantity
  return getOrderExceptions(order.id).length > 0
}

const addActivity = (orderId: string, operator: string, action: string, detail: string, tone: ShippingActivity['tone'], time = now()): void => {
  activities.unshift({ id: nextId('ACT'), orderId, time, operator, action, detail, tone })
}

const findOrder = (orderId: string): ShippingOrderState | undefined => shippingOrders.find((order) => order.id === orderId)
const findApplication = (applicationId: string): ShippingApplication | undefined => applications.find((application) => application.id === applicationId)

onAfterSalesInboundCompleted((event) => {
  if (shippingOrders.some((item) => item.id === event.productionTaskId)) return
  shippingOrders.unshift({
    id: event.productionTaskId,
    orderNo: event.orderNo,
    customerName: event.customerName,
    productId: event.productId,
    productCode: event.productCode,
    productName: event.productName,
    productSpecification: event.productSpecification,
    executionQuantity: event.quantity,
    inboundQuantity: event.quantity,
    shippedQuantity: 0,
    reservedQuantity: 0,
    latestShipmentAt: null,
    owner: event.owner,
    updatedAt: event.completedAt,
    sourceType: 'after_sales',
    sourceId: event.afterSalesNo,
    sourceLabel: getAfterSalesSourceLabel(event.afterSalesType, event.afterSalesNo),
  })
  addActivity(event.productionTaskId, event.owner, '售后成品入库完成', `可发货数量：${event.quantity}`, 'completed', event.completedAt)
})

export const appendAfterSalesShipmentRecord = (payload: {
  taskId: string
  afterSalesNo: string
  orderNo: string
  customerName: string
  productName: string
  quantity: number
  receivingCompany: string
  consignee: string
  phone: string
  address: string
  logisticsCompany: string
  logisticsNo: string
  shippedAt: string
  shipper: string
  shipmentNo: string
  remark: string
}): void => {
  if (shippingOrders.some((item) => item.id === payload.taskId)) return
  const order: ShippingOrderState = {
    id: payload.taskId,
    orderNo: payload.orderNo,
    customerName: payload.customerName,
    productId: `AS-PROD-${payload.afterSalesNo}`,
    productCode: payload.afterSalesNo,
    productName: payload.productName,
    productSpecification: '售后发回',
    executionQuantity: payload.quantity,
    inboundQuantity: payload.quantity,
    shippedQuantity: payload.quantity,
    reservedQuantity: 0,
    latestShipmentAt: payload.shippedAt,
    owner: payload.shipper,
    updatedAt: payload.shippedAt,
    sourceType: 'after_sales',
    sourceId: payload.afterSalesNo,
    sourceLabel: '售后返修',
  }
  shippingOrders.unshift(order)
  const applicationId = `SA-${payload.taskId}`
  const recordId = `SR-${payload.taskId}`
  applications.unshift({
    id: applicationId,
    applicationNo: `CK-${payload.afterSalesNo}`,
    sequence: 1,
    orderId: payload.taskId,
    orderNo: payload.orderNo,
    productName: payload.productName,
    requestedQuantity: payload.quantity,
    approvedQuantity: payload.quantity,
    actualQuantity: payload.quantity,
    receivingCompany: payload.receivingCompany,
    consignee: payload.consignee,
    phone: payload.phone,
    address: payload.address,
    expectedShippingDate: payload.shippedAt.slice(0, 10),
    logisticsMethod: payload.logisticsCompany,
    remark: payload.remark,
    applicant: '售后服务',
    appliedAt: payload.shippedAt,
    status: 'shipped',
    approver: '售后服务',
    approvedAt: payload.shippedAt,
    rejectionReason: null,
    approvalRemark: '售后发货任务',
    cancelledBy: null,
    cancelledAt: null,
    cancellationReason: null,
    cancellationRemark: null,
    shipmentRecordId: recordId,
  })
  shipmentRecords.unshift({
    id: recordId,
    shipmentNo: payload.shipmentNo,
    sequence: 1,
    orderId: payload.taskId,
    applicationId,
    applicationNo: `CK-${payload.afterSalesNo}`,
    requestedQuantity: payload.quantity,
    approvedQuantity: payload.quantity,
    actualQuantity: payload.quantity,
    differenceQuantity: 0,
    differenceReason: null,
    shippedAt: payload.shippedAt,
    logisticsCompany: payload.logisticsCompany,
    logisticsNo: payload.logisticsNo,
    transportMethod: payload.logisticsCompany,
    shipper: payload.shipper,
    logisticsStatus: '运输中',
    receivingCompany: payload.receivingCompany,
    consignee: payload.consignee,
    phone: payload.phone,
    address: payload.address,
    remark: payload.remark,
  })
  addActivity(payload.taskId, payload.shipper, '完成售后发货', `售后返修 · ${payload.afterSalesNo} · 数量：${payload.quantity}`, 'completed', payload.shippedAt)
}

export const shippingHandlers = [
  http.get('/api/shipping/orders', async ({ request }) => {
    await delay(520)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const category = url.searchParams.get('category') as ShippingFilterKey | null
    const shippingStatus = url.searchParams.get('shippingStatus') as ShippingStatus | null
    const approvalStatus = url.searchParams.get('approvalStatus') as ShippingApprovalStatus | null
    const owner = url.searchParams.get('owner')
    const hasExceptionValue = url.searchParams.get('hasException')
    const startDate = url.searchParams.get('startDate')
    const endDate = url.searchParams.get('endDate')
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1))
    const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') ?? 8))

    const items = shippingOrders.filter((order) => {
      const listItem = toListItem(order)
      const matchesKeyword = !keyword || [order.orderNo, order.customerName, order.productName, order.sourceId ?? '', order.sourceLabel ?? ''].some((value) => value.toLowerCase().includes(keyword))
      const hasException = getOrderExceptions(order.id).length > 0
      return matchesKeyword
        && matchesCategory(order, category)
        && (!shippingStatus || listItem.shippingStatus === shippingStatus)
        && (!approvalStatus || listItem.approvalStatus === approvalStatus)
        && (!owner || order.owner === owner)
        && (hasExceptionValue === null || hasException === (hasExceptionValue === 'true'))
        && (!startDate || order.updatedAt.slice(0, 10) >= startDate)
        && (!endDate || order.updatedAt.slice(0, 10) <= endDate)
    }).sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))

    const start = (page - 1) * pageSize
    const response: ShippingOrdersResponse = {
      summary: buildSummary(),
      items: items.slice(start, start + pageSize).map(toListItem),
      total: items.length,
      page,
      pageSize,
    }
    return HttpResponse.json(response)
  }),
  http.get('/api/orders/:id/shipping', async ({ params, request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const order = findOrder(String(params.id))
    return order ? HttpResponse.json(toDetail(order)) : HttpResponse.json({ message: '发货订单不存在' }, { status: 404 })
  }),
  http.get('/api/orders/:id/shipping-applications', async ({ params, request }) => {
    await delay(300)
    if (!isAuthorized(request)) return unauthorized()
    const order = findOrder(String(params.id))
    return order ? HttpResponse.json(getOrderApplications(order.id)) : HttpResponse.json({ message: '发货订单不存在' }, { status: 404 })
  }),
  http.post('/api/orders/:id/shipping-applications', async ({ params, request }) => {
    await delay(480)
    if (!isAuthorized(request)) return unauthorized()
    const order = findOrder(String(params.id))
    if (!order) return HttpResponse.json({ message: '发货订单不存在' }, { status: 404 })
    const payload = await request.json() as CreateShippingApplicationPayload
    const availableQuantity = Math.max(0, order.inboundQuantity - order.shippedQuantity - order.reservedQuantity)
    if (payload.requestedQuantity <= 0) return HttpResponse.json({ message: '本次申请数量必须大于 0' }, { status: 400 })
    if (payload.requestedQuantity > availableQuantity) return HttpResponse.json({ message: `当前可发货数量仅剩 ${availableQuantity}` }, { status: 409 })
    const appliedAt = now()
    const application: ShippingApplication = {
      id: nextId('SA'), applicationNo: `CK${appliedAt.slice(0, 10).replaceAll('-', '')}${String(sequence).padStart(3, '0')}`,
      sequence: getOrderApplications(order.id).length + 1, orderId: order.id, orderNo: order.orderNo, productName: order.productName,
      requestedQuantity: payload.requestedQuantity, approvedQuantity: null, actualQuantity: null,
      receivingCompany: payload.receivingCompany.trim(), consignee: payload.consignee.trim(), phone: payload.phone.trim(), address: payload.address.trim(),
      expectedShippingDate: payload.expectedShippingDate, logisticsMethod: payload.logisticsMethod, remark: payload.remark?.trim() || '',
      applicant: payload.applicant.trim(), appliedAt, status: 'pendingApproval', approver: null, approvedAt: null, rejectionReason: null,
      approvalRemark: null, cancelledBy: null, cancelledAt: null, cancellationReason: null, cancellationRemark: null, shipmentRecordId: null,
    }
    applications.unshift(application)
    order.updatedAt = appliedAt
    addActivity(order.id, application.applicant, '提交出货申请', `申请数量：${application.requestedQuantity}`, 'partial', appliedAt)
    return HttpResponse.json(application, { status: 201 })
  }),
  http.post('/api/shipping-applications/:id/approve', async ({ params, request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const application = findApplication(String(params.id))
    const order = application ? findOrder(application.orderId) : undefined
    if (!application || !order) return HttpResponse.json({ message: '出货申请不存在' }, { status: 404 })
    if (application.status !== 'pendingApproval') return HttpResponse.json({ message: '当前申请不可审批通过' }, { status: 409 })
    const payload = await request.json() as ApproveShippingApplicationPayload
    const approvedAt = now()
    const inventoryResult = reserveFinishedProductInventory(order.productId, application.requestedQuantity, approvedAt)
    if (!inventoryResult.ok) return HttpResponse.json({ message: inventoryResult.message }, { status: 409 })
    application.status = 'pendingShipment'
    application.approvedQuantity = application.requestedQuantity
    application.approver = payload.approver.trim()
    application.approvedAt = approvedAt
    application.approvalRemark = payload.remark?.trim() || ''
    order.reservedQuantity += application.requestedQuantity
    order.updatedAt = approvedAt
    addActivity(order.id, application.approver, '审批通过出货申请', `批准数量：${application.requestedQuantity}`, 'completed', approvedAt)
    return HttpResponse.json(application)
  }),
  http.post('/api/shipping-applications/:id/reject', async ({ params, request }) => {
    await delay(380)
    if (!isAuthorized(request)) return unauthorized()
    const application = findApplication(String(params.id))
    const order = application ? findOrder(application.orderId) : undefined
    if (!application || !order) return HttpResponse.json({ message: '出货申请不存在' }, { status: 404 })
    if (application.status !== 'pendingApproval') return HttpResponse.json({ message: '当前申请不可驳回' }, { status: 409 })
    const payload = await request.json() as RejectShippingApplicationPayload
    if (!payload.reason?.trim()) return HttpResponse.json({ message: '请填写驳回原因' }, { status: 400 })
    const rejectedAt = now()
    application.status = 'rejected'
    application.approver = payload.operator.trim()
    application.approvedAt = rejectedAt
    application.rejectionReason = payload.reason.trim()
    application.approvalRemark = payload.remark?.trim() || ''
    order.updatedAt = rejectedAt
    addActivity(order.id, payload.operator, '驳回出货申请', payload.reason.trim(), 'overdue', rejectedAt)
    return HttpResponse.json(application)
  }),
  http.post('/api/shipping-applications/:id/cancel', async ({ params, request }) => {
    await delay(360)
    if (!isAuthorized(request)) return unauthorized()
    const application = findApplication(String(params.id))
    const order = application ? findOrder(application.orderId) : undefined
    if (!application || !order) return HttpResponse.json({ message: '出货申请不存在' }, { status: 404 })
    if (!['pendingApproval', 'pendingShipment'].includes(application.status)) return HttpResponse.json({ message: '已实际发货的记录不可取消' }, { status: 409 })
    const payload = await request.json() as CancelShippingApplicationPayload
    if (!payload.reason?.trim()) return HttpResponse.json({ message: '请填写取消原因' }, { status: 400 })
    if (application.status === 'pendingShipment') {
      const quantity = application.approvedQuantity ?? application.requestedQuantity
      const inventoryResult = releaseFinishedProductInventory(order.productId, quantity, payload.operatedAt)
      if (!inventoryResult.ok) return HttpResponse.json({ message: inventoryResult.message }, { status: 409 })
      order.reservedQuantity = Math.max(0, order.reservedQuantity - quantity)
    }
    application.status = 'cancelled'
    application.cancelledBy = payload.operator.trim()
    application.cancelledAt = payload.operatedAt
    application.cancellationReason = payload.reason.trim()
    application.cancellationRemark = payload.remark?.trim() || ''
    order.updatedAt = payload.operatedAt
    addActivity(order.id, payload.operator, '取消出货申请', payload.reason.trim(), 'pending', payload.operatedAt)
    return HttpResponse.json(application)
  }),
  http.post('/api/shipping-applications/:id/ship', async ({ params, request }) => {
    await delay(560)
    if (!isAuthorized(request)) return unauthorized()
    const application = findApplication(String(params.id))
    const order = application ? findOrder(application.orderId) : undefined
    if (!application || !order) return HttpResponse.json({ message: '出货申请不存在' }, { status: 404 })
    if (application.status !== 'pendingShipment' || !application.approvedQuantity) return HttpResponse.json({ message: '请先完成出货审批' }, { status: 409 })
    const payload = await request.json() as ConfirmShipmentPayload
    if (payload.actualQuantity <= 0) return HttpResponse.json({ message: '实际发货数量必须大于 0' }, { status: 400 })
    if (payload.actualQuantity !== application.approvedQuantity && !payload.differenceReason?.trim()) {
      return HttpResponse.json({ message: '实际发货数量与批准数量不一致时必须填写差异原因' }, { status: 400 })
    }
    const shipmentNo = `FH${payload.shippedAt.slice(0, 10).replaceAll('-', '')}${String(sequence + 1).padStart(3, '0')}`
    const inventoryResult = shipFinishedProductInventory({
      productId: order.productId,
      actualQuantity: payload.actualQuantity,
      approvedQuantity: application.approvedQuantity,
      orderNo: order.orderNo,
      shipmentNo,
      operator: payload.shipper.trim(),
      operatedAt: payload.shippedAt,
      remark: payload.remark?.trim() || '',
      sourceType: order.sourceType,
      sourceId: order.sourceId,
      sourceLabel: order.sourceLabel,
    })
    if (!inventoryResult.ok) return HttpResponse.json({ message: inventoryResult.message }, { status: 409 })

    const record: ShipmentRecord = {
      id: nextId('SR'), shipmentNo, sequence: getOrderShipments(order.id).length + 1, orderId: order.id,
      applicationId: application.id, applicationNo: application.applicationNo, requestedQuantity: application.requestedQuantity,
      approvedQuantity: application.approvedQuantity, actualQuantity: payload.actualQuantity,
      differenceQuantity: payload.actualQuantity - application.approvedQuantity, differenceReason: payload.differenceReason?.trim() || null,
      shippedAt: payload.shippedAt, logisticsCompany: payload.logisticsCompany.trim(), logisticsNo: payload.logisticsNo.trim(),
      transportMethod: payload.transportMethod, shipper: payload.shipper.trim(), logisticsStatus: '运输中',
      receivingCompany: application.receivingCompany, consignee: application.consignee, phone: application.phone, address: application.address,
      remark: payload.remark?.trim() || '',
    }
    shipmentRecords.unshift(record)
    application.status = 'shipped'
    application.actualQuantity = payload.actualQuantity
    application.shipmentRecordId = record.id
    order.shippedQuantity += payload.actualQuantity
    order.reservedQuantity = Math.max(0, order.reservedQuantity - application.approvedQuantity)
    order.latestShipmentAt = payload.shippedAt
    order.updatedAt = payload.shippedAt
    addActivity(order.id, payload.shipper, '确认实际发货', `实际发货：${payload.actualQuantity} · 物流单号：${payload.logisticsNo}`, 'completed', payload.shippedAt)
    if (order.sourceType === 'after_sales' && order.sourceId) {
      emitAfterSalesShipmentCompleted({
        afterSalesNo: order.sourceId,
        shipmentNo,
        quantity: payload.actualQuantity,
        receivingCompany: application.receivingCompany,
        consignee: application.consignee,
        phone: application.phone,
        address: application.address,
        logisticsCompany: payload.logisticsCompany.trim(),
        logisticsNo: payload.logisticsNo.trim(),
        shippedAt: payload.shippedAt,
        shipper: payload.shipper.trim(),
        remark: payload.remark?.trim() || '',
      })
    }

    if (record.differenceQuantity !== 0) {
      const exception: ShippingException = {
        id: nextId('SE'), orderId: order.id, shipmentRecordId: record.id, type: 'quantity',
        description: `批准 ${record.approvedQuantity} 件，实际发货 ${record.actualQuantity} 件，差异 ${record.differenceQuantity > 0 ? '+' : ''}${record.differenceQuantity} 件`,
        occurredAt: payload.shippedAt, owner: payload.shipper.trim(), status: 'pending', result: null, completedAt: null,
        remark: payload.differenceReason?.trim() || '',
      }
      exceptions.unshift(exception)
      addActivity(order.id, payload.shipper, '记录发货数量异常', exception.description, 'overdue', payload.shippedAt)
    }
    return HttpResponse.json(record, { status: 201 })
  }),
  http.get('/api/orders/:id/shipment-records', async ({ params, request }) => {
    await delay(300)
    if (!isAuthorized(request)) return unauthorized()
    const order = findOrder(String(params.id))
    return order ? HttpResponse.json(getOrderShipments(order.id)) : HttpResponse.json({ message: '发货订单不存在' }, { status: 404 })
  }),
  http.get('/api/orders/:id/shipping-exceptions', async ({ params, request }) => {
    await delay(300)
    if (!isAuthorized(request)) return unauthorized()
    const order = findOrder(String(params.id))
    return order ? HttpResponse.json(getOrderExceptions(order.id)) : HttpResponse.json({ message: '发货订单不存在' }, { status: 404 })
  }),
  http.post('/api/orders/:id/shipping-exceptions', async ({ params, request }) => {
    await delay(400)
    if (!isAuthorized(request)) return unauthorized()
    const order = findOrder(String(params.id))
    if (!order) return HttpResponse.json({ message: '发货订单不存在' }, { status: 404 })
    const payload = await request.json() as CreateShippingExceptionPayload
    if (!payload.description?.trim()) return HttpResponse.json({ message: '请填写异常说明' }, { status: 400 })
    const exception: ShippingException = {
      id: nextId('SE'), orderId: order.id, shipmentRecordId: payload.shipmentRecordId || null, type: payload.type,
      description: payload.description.trim(), occurredAt: payload.occurredAt, owner: payload.owner.trim(), status: payload.status,
      result: payload.result?.trim() || null, completedAt: payload.completedAt || null, remark: payload.remark?.trim() || '',
    }
    exceptions.unshift(exception)
    order.updatedAt = payload.occurredAt
    addActivity(order.id, payload.owner, '记录发货异常', payload.description.trim(), 'overdue', payload.occurredAt)
    return HttpResponse.json(exception, { status: 201 })
  }),
  http.get('/api/orders/:id/shipping-activities', async ({ params, request }) => {
    await delay(300)
    if (!isAuthorized(request)) return unauthorized()
    const order = findOrder(String(params.id))
    return order ? HttpResponse.json(getOrderActivities(order.id)) : HttpResponse.json({ message: '发货订单不存在' }, { status: 404 })
  }),
]

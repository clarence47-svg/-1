import { BusinessStatus } from '../BusinessStatus'
import type { BusinessStatusValue } from '../../types/orders'
import type { ShippingStatus } from '../../types/shipping'

interface ShippingStatusCellProps {
  status: ShippingStatus
  updatedAt: string
  onClick?: () => void
  compact?: boolean
}

export const shippingStatusLabels: Record<ShippingStatus, string> = {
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

const statusTones: Record<ShippingStatus, BusinessStatusValue> = {
  notShipped: 'pending',
  available: 'partial',
  pendingApproval: 'partial',
  pendingShipment: 'partial',
  partial: 'partial',
  shipped: 'completed',
  approvalRejected: 'overdue',
  shippingException: 'overdue',
  logisticsException: 'overdue',
  cancelled: 'pending',
}

export const ShippingStatusCell = ({ status, updatedAt, onClick, compact }: ShippingStatusCellProps) => (
  <BusinessStatus
    stage="outbound"
    status={statusTones[status]}
    updatedAt={updatedAt}
    label={shippingStatusLabels[status]}
    onClick={onClick}
    compact={compact}
  />
)

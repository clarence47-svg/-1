import type {
  ProductionExceptionStatus,
  ProductionExecutionStatus,
  ProductionInboundStatus,
  ProductionMaterialStatus,
  ProductionStatusPresentation,
} from '../../types/production'
import { BusinessStatus } from '../BusinessStatus'

type ProductionStatusKind = 'material' | 'production' | 'inbound' | 'exception'

interface ProductionStatusCellProps {
  kind: ProductionStatusKind
  status: ProductionMaterialStatus | ProductionExecutionStatus | ProductionInboundStatus | ProductionExceptionStatus
  updatedAt: string | null
  onClick?: () => void
  compact?: boolean
}

const materialStatusMap: Record<ProductionMaterialStatus, ProductionStatusPresentation> = {
  pending: { status: 'pending', label: '未领料' },
  pendingApproval: { status: 'partial', label: '待审批' },
  partial: { status: 'partial', label: '部分领料' },
  completed: { status: 'completed', label: '已领料' },
  shortage: { status: 'overdue', label: '原料不足' },
}

const productionStatusMap: Record<ProductionExecutionStatus, ProductionStatusPresentation> = {
  pending: { status: 'pending', label: '待生产' },
  producing: { status: 'partial', label: '生产中' },
  partial: { status: 'partial', label: '部分完成' },
  completed: { status: 'completed', label: '生产完成' },
  paused: { status: 'overdue', label: '已暂停' },
}

const inboundStatusMap: Record<ProductionInboundStatus, ProductionStatusPresentation> = {
  pending: { status: 'pending', label: '未申请' },
  partial: { status: 'partial', label: '部分申请' },
  applied: { status: 'completed', label: '已申请' },
  rejected: { status: 'overdue', label: '被驳回' },
}

const exceptionStatusMap: Record<ProductionExceptionStatus, ProductionStatusPresentation> = {
  none: { status: 'completed', label: '无异常' },
  exists: { status: 'overdue', label: '存在异常' },
  rework: { status: 'partial', label: '返工中' },
}

const getPresentation = (
  kind: ProductionStatusKind,
  status: ProductionStatusCellProps['status'],
): ProductionStatusPresentation => {
  if (kind === 'material') return materialStatusMap[status as ProductionMaterialStatus]
  if (kind === 'production') return productionStatusMap[status as ProductionExecutionStatus]
  if (kind === 'inbound') return inboundStatusMap[status as ProductionInboundStatus]
  return exceptionStatusMap[status as ProductionExceptionStatus]
}

export const ProductionStatusCell = ({
  kind,
  status,
  updatedAt,
  onClick,
  compact,
}: ProductionStatusCellProps) => {
  const presentation = getPresentation(kind, status)
  const stage = kind === 'material' ? 'material' : kind === 'inbound' ? 'inbound' : 'production'

  return (
    <BusinessStatus
      stage={stage}
      status={presentation.status}
      label={presentation.label}
      updatedAt={updatedAt}
      onClick={onClick}
      compact={compact}
    />
  )
}

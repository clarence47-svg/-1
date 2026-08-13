import { Tag } from 'antd'
import type { DueStatus, PaymentRecordStatus, PaymentStatus } from '../../types/receivables'
import {
  dueStatusLabels,
  paymentRecordStatusLabels,
  paymentStatusLabels,
} from '../../utils/receivables'
import './ReceivableStatus.css'

interface PaymentStatusTagProps {
  status: PaymentStatus
  clickable?: boolean
  onClick?: () => void
}

interface DueStatusTagProps {
  status: DueStatus
  dayCount?: number
}

interface PaymentStatusCardProps {
  status: PaymentStatus
  latestPaymentAt: string | null
  onClick: () => void
}

interface DueStatusCardProps {
  status: DueStatus
  dayCount: number
  settled?: boolean
  onClick: () => void
}

const paymentStatusColors: Record<PaymentStatus, string> = {
  unpaid: 'default',
  partial: 'gold',
  paid: 'green',
}

const recordStatusColors: Record<PaymentRecordStatus, string> = {
  pending: 'gold',
  confirmed: 'green',
  cancelled: 'default',
}

export const PaymentStatusTag = ({ status, clickable, onClick }: PaymentStatusTagProps) => {
  if (clickable) {
    return (
      <button
        type="button"
        className={`receivable-status-button status-${status}`}
        onClick={onClick}
      >
        {paymentStatusLabels[status]}
      </button>
    )
  }

  return <Tag color={paymentStatusColors[status]}>{paymentStatusLabels[status]}</Tag>
}

export const DueStatusTag = ({ status, dayCount = 0 }: DueStatusTagProps) => {
  const detail = status === 'overdue'
    ? ` ${dayCount} 天`
    : status === 'due_soon' ? ` · ${dayCount} 天` : ''
  return (
    <Tag color={status === 'overdue' ? 'red' : status === 'due_soon' ? 'orange' : 'blue'}>
      {dueStatusLabels[status]}{detail}
    </Tag>
  )
}

export const PaymentStatusCard = ({
  status,
  latestPaymentAt,
  onClick,
}: PaymentStatusCardProps) => (
  <button
    type="button"
    className={`receivable-table-status-card payment-${status}`}
    onClick={onClick}
  >
    <strong>{paymentStatusLabels[status]}</strong>
    <span>{latestPaymentAt ? latestPaymentAt.slice(5) : '暂无收款'}</span>
  </button>
)

export const DueStatusCard = ({
  status,
  dayCount,
  settled = false,
  onClick,
}: DueStatusCardProps) => {
  const detail = settled
    ? '已完成收款'
    : status === 'overdue'
    ? `已逾期 ${dayCount} 天`
    : dayCount === 0 ? '今天到期' : `还有 ${dayCount} 天到期`

  return (
    <button
      type="button"
      className={`receivable-table-status-card receivable-due-status-card due-${status}`}
      onClick={onClick}
    >
      <strong>{dueStatusLabels[status]}</strong>
      <span>{detail}</span>
    </button>
  )
}

export const PaymentRecordStatusTag = ({ status }: { status: PaymentRecordStatus }) => (
  <Tag color={recordStatusColors[status]}>{paymentRecordStatusLabels[status]}</Tag>
)

import type {
  TechnicalPreparationStatus,
  TechnicalSectionStatus,
} from '../types/technicalPreparation'
import './TechnicalStatusCell.css'

type TechnicalStatusValue = TechnicalPreparationStatus | TechnicalSectionStatus

interface TechnicalStatusCellProps {
  status: TechnicalStatusValue
  updatedAt: string | null
  label?: string
  onClick?: () => void
  compact?: boolean
}

const statusLabels: Record<TechnicalStatusValue, string> = {
  pending: '待确认',
  inProgress: '确认中',
  partial: '部分完成',
  supplement: '待补充',
  confirmed: '已确认',
  reconfirm: '待重新确认',
}

const formatTime = (updatedAt: string | null): string =>
  updatedAt ? updatedAt.slice(5, 16) : '暂无更新'

export const getTechnicalStatusLabel = (status: TechnicalStatusValue): string =>
  statusLabels[status]

export const TechnicalStatusCell = ({
  status,
  updatedAt,
  label,
  onClick,
  compact = false,
}: TechnicalStatusCellProps) => {
  const content = (
    <>
      <span>{label ?? statusLabels[status]}</span>
      <time>{formatTime(updatedAt)}</time>
    </>
  )

  const className = `technical-status technical-status-${status} ${compact ? 'is-compact' : ''}`

  if (!onClick) {
    return <div className={className}>{content}</div>
  }

  return (
    <button type="button" className={`${className} is-clickable`} onClick={onClick}>
      {content}
    </button>
  )
}

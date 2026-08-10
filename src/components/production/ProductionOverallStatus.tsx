import type { ProductionFilterKey } from '../../types/production'
import './ProductionOverallStatus.css'

interface ProductionOverallStatusProps {
  category: ProductionFilterKey
  updatedAt: string | null
  onClick?: () => void
  compact?: boolean
}

const statusLabels: Record<ProductionFilterKey, string> = {
  all: '全部',
  pendingMaterial: '待领料',
  pendingProduction: '生产中',
  producing: '生产中',
  pendingInbound: '待入库',
  exception: '异常 / 返工',
  completed: '生产完成',
}

const formatUpdatedAt = (updatedAt: string | null): string =>
  updatedAt ? updatedAt.slice(5, 16) : '暂无更新'

export const ProductionOverallStatus = ({
  category,
  updatedAt,
  onClick,
  compact = false,
}: ProductionOverallStatusProps) => {
  const content = (
    <>
      <strong>{statusLabels[category]}</strong>
      <span>{formatUpdatedAt(updatedAt)}</span>
    </>
  )

  const className = `production-overall-status is-${category} ${compact ? 'is-compact' : ''}`

  if (!onClick) {
    return <div className={className}>{content}</div>
  }

  return (
    <button
      type="button"
      className={`${className} is-clickable`}
      onClick={onClick}
      aria-label={`${statusLabels[category]}，查看状态流水`}
    >
      {content}
    </button>
  )
}

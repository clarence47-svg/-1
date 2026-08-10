import type { BusinessStatusValue, OrderStageKey } from '../types/orders'
import './BusinessStatus.css'

interface BusinessStatusProps {
  stage: OrderStageKey
  status: BusinessStatusValue
  updatedAt: string | null
  label?: string
  onClick?: () => void
  compact?: boolean
}

const statusLabels: Record<OrderStageKey, Record<BusinessStatusValue, string>> = {
  order: { pending: '未确认', partial: '确认中', completed: '已确认', overdue: '已逾期' },
  technical: { pending: '未确认', partial: '确认中', completed: '已确认', overdue: '已逾期' },
  material: { pending: '未领料', partial: '部分领料', completed: '已领料', overdue: '已逾期' },
  production: { pending: '未生产', partial: '生产中', completed: '生产完成', overdue: '已逾期' },
  inbound: { pending: '未入库', partial: '部分入库', completed: '已入库', overdue: '已逾期' },
  outbound: { pending: '未发货', partial: '部分发货', completed: '已发货', overdue: '已逾期' },
  payment: { pending: '未收款', partial: '部分收款', completed: '已收款', overdue: '已逾期' },
  invoice: { pending: '未开票', partial: '部分开票', completed: '已开票', overdue: '已逾期' },
  afterSales: { pending: '无售后', partial: '处理中', completed: '已完成', overdue: '已逾期' },
}

export const businessStageNames: Record<OrderStageKey, string> = {
  order: '订单确认',
  technical: '技术确认',
  material: '领料',
  production: '生产',
  inbound: '入库',
  outbound: '发货',
  payment: '收款',
  invoice: '开票',
  afterSales: '售后',
}

const formatUpdatedAt = (updatedAt: string | null): string => {
  if (!updatedAt) {
    return '暂无更新'
  }

  return updatedAt.slice(5, 16)
}

export const getBusinessStatusLabel = (
  stage: OrderStageKey,
  status: BusinessStatusValue,
): string => statusLabels[stage][status]

export const BusinessStatus = ({
  stage,
  status,
  updatedAt,
  label,
  onClick,
  compact = false,
}: BusinessStatusProps) => {
  const content = (
    <>
      <span className="business-status-label">{label ?? statusLabels[stage][status]}</span>
      <span className="business-status-time">{formatUpdatedAt(updatedAt)}</span>
    </>
  )

  if (!onClick) {
    return (
      <div className={`business-status business-status-${status} ${compact ? 'is-compact' : ''}`}>
        {content}
      </div>
    )
  }

  return (
    <button
      type="button"
      className={`business-status business-status-${status} is-clickable ${compact ? 'is-compact' : ''}`}
      onClick={onClick}
      aria-label={`${label ?? statusLabels[stage][status]}，查看详情`}
    >
      {content}
    </button>
  )
}

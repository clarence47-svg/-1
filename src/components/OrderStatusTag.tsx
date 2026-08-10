import { Tag } from 'antd'
import type { OrderOverallStatus } from '../types/orders'
import './OrderStatusTag.css'

interface OrderStatusTagProps {
  status: OrderOverallStatus
  updatedAt?: string
  onClick?: () => void
}

const orderStatusLabels: Record<OrderOverallStatus, string> = {
  completed: '已完成',
  partial: '部分完成',
  pending: '未完成',
}

export const getOrderStatusLabel = (status: OrderOverallStatus): string =>
  orderStatusLabels[status]

const formatTime = (updatedAt: string): string => updatedAt.slice(5, 16)

export const OrderStatusTag = ({ status, updatedAt, onClick }: OrderStatusTagProps) => {
  if (updatedAt) {
    const content = (
      <>
        <span>{orderStatusLabels[status]}</span>
        <time>{formatTime(updatedAt)}</time>
      </>
    )

    if (onClick) {
      return (
        <button
          type="button"
          className={`order-status-cell order-status-${status} is-clickable`}
          onClick={onClick}
        >
          {content}
        </button>
      )
    }

    return <div className={`order-status-cell order-status-${status}`}>{content}</div>
  }

  return (
    <Tag bordered={false} className={`order-status-tag order-status-${status}`}>
      {orderStatusLabels[status]}
    </Tag>
  )
}

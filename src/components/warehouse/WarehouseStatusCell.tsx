import type { InventoryStatus, WarehouseOperationType } from '../../types/warehouse'
import './WarehouseStatusCell.css'

interface WarehouseStatusCellProps {
  type: WarehouseOperationType
  updatedAt: string
  onClick?: () => void
  compact?: boolean
}

interface WarehouseInventoryStatusCellProps {
  status: InventoryStatus
  updatedAt: string
  onClick?: () => void
  compact?: boolean
}

export const warehouseOperationLabels: Record<WarehouseOperationType, string> = {
  materialInbound: '原料入库',
  materialOutbound: '原料出库',
  productInbound: '成品入库',
  productOutbound: '成品出库',
}

export const warehouseInventoryStatusLabels: Record<InventoryStatus, string> = {
  shortage: '缺料',
  warning: '预警',
  sufficient: '充足',
}

export const WarehouseStatusCell = ({ type, updatedAt, onClick, compact }: WarehouseStatusCellProps) => {
  const content = (
    <>
      <strong>{warehouseOperationLabels[type]}</strong>
      <time>{updatedAt.slice(5, 16)}</time>
    </>
  )

  const className = `warehouse-operation-status is-${type} ${compact ? 'is-compact' : ''}`
  if (!onClick) return <div className={className}>{content}</div>
  return <button type="button" className={`${className} is-clickable`} onClick={onClick}>{content}</button>
}

export const WarehouseInventoryStatusCell = ({ status, updatedAt, onClick, compact }: WarehouseInventoryStatusCellProps) => {
  const content = (
    <>
      <strong>{warehouseInventoryStatusLabels[status]}</strong>
      <time>{updatedAt.slice(5, 16)}</time>
    </>
  )

  const className = `warehouse-inventory-status is-${status} ${compact ? 'is-compact' : ''}`
  if (!onClick) return <div className={className}>{content}</div>
  return <button type="button" className={`${className} is-clickable`} onClick={onClick}>{content}</button>
}

import { Drawer } from 'antd'
import type { OrderListItem, OrderStageKey } from '../../types/orders'
import { BusinessStatus, businessStageNames } from '../BusinessStatus'

interface OrderOverviewDrawerProps {
  open: boolean
  order: OrderListItem | null
  onClose: () => void
}

const stageOrder: OrderStageKey[] = [
  'order',
  'technical',
  'material',
  'production',
  'inbound',
  'outbound',
  'payment',
  'invoice',
  'afterSales',
]

export const OrderOverviewDrawer = ({ open, order, onClose }: OrderOverviewDrawerProps) => (
  <Drawer
    open={open}
    onClose={onClose}
    width={560}
    title="完整流程状态"
    className="order-detail-drawer"
  >
    {order && (
      <div className="full-status-grid">
        {stageOrder.map((stageKey) => (
          <div className="full-status-item" key={stageKey}>
            <span>{businessStageNames[stageKey]}</span>
            <BusinessStatus
              stage={stageKey}
              status={order.stages[stageKey].status}
              updatedAt={order.stages[stageKey].updatedAt}
            />
          </div>
        ))}
      </div>
    )}
  </Drawer>
)

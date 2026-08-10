import { ArrowLeftOutlined, HistoryOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { App, Button, Descriptions, Drawer, Empty, Skeleton, Space, Tag, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { getQuantityChanges } from '../../api/orders'
import type { OrderListItem, OrderStageKey } from '../../types/orders'
import { getErrorMessage } from '../../utils/error'
import { BusinessStatus, businessStageNames } from '../BusinessStatus'
import { getOrderStatusLabel, OrderStatusTag } from '../OrderStatusTag'

interface OrderOverviewDrawerProps {
  open: boolean
  order: OrderListItem | null
  onClose: () => void
}

type OverviewMode = 'overview' | 'quantity' | 'status'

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

export const OrderOverviewDrawer = ({ open, order, onClose }: OrderOverviewDrawerProps) => {
  const { message } = App.useApp()
  const [mode, setMode] = useState<OverviewMode>('overview')
  const quantityQuery = useQuery({
    queryKey: ['order-quantity-changes', order?.id],
    queryFn: () => getQuantityChanges(order!.id),
    enabled: open && mode === 'quantity' && Boolean(order),
  })

  useEffect(() => {
    if (open) {
      setMode('overview')
    }
  }, [open, order?.id])

  useEffect(() => {
    if (quantityQuery.isError) {
      message.error(getErrorMessage(quantityQuery.error, '数量变更记录加载失败'))
    }
  }, [message, quantityQuery.error, quantityQuery.isError])

  const drawerTitle = (
    <div className="drawer-title-row">
      {mode !== 'overview' && (
        <Button type="text" size="small" icon={<ArrowLeftOutlined />} onClick={() => setMode('overview')} />
      )}
      <span>
        {order?.orderNo ?? '订单详情'}
        {mode === 'quantity' && ' · 数量变更记录'}
        {mode === 'status' && ' · 完整状态'}
      </span>
    </div>
  )

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={560}
      title={drawerTitle}
      className="order-detail-drawer"
    >
      {order && mode === 'overview' && (
        <>
          <div className="order-overview-heading">
            <div>
              <Typography.Title level={4}>{order.customerName}</Typography.Title>
              <Typography.Text type="secondary">{order.productName}</Typography.Text>
            </div>
            <OrderStatusTag status={order.overallStatus} />
          </div>

          <Descriptions
            column={1}
            size="small"
            className="order-overview-descriptions"
            items={[
              { key: 'customer', label: '客户', children: order.customerName },
              { key: 'contractNo', label: '合同编号', children: order.contractNo },
              { key: 'product', label: '产品', children: order.productName },
              { key: 'contractQuantity', label: '合同数量', children: `${order.contractQuantity} 件` },
              {
                key: 'executionQuantity',
                label: '执行数量',
                children: (
                  <Space size={8}>
                    <span>{order.executionQuantity} 件</span>
                    {order.contractQuantity !== order.executionQuantity && <Tag color="error">数量已变更</Tag>}
                  </Space>
                ),
              },
              { key: 'owner', label: '销售负责人', children: order.salesOwner },
              { key: 'createdAt', label: '创建时间', children: order.createdAt },
              { key: 'deliveryDate', label: '交付日期', children: order.deliveryDate },
              {
                key: 'status',
                label: '总体状态',
                children: getOrderStatusLabel(order.overallStatus),
              },
            ]}
          />

          <div className="overview-action-row">
            <Button icon={<HistoryOutlined />} onClick={() => setMode('quantity')}>
              查看数量变更记录
            </Button>
            <Button type="primary" onClick={() => setMode('status')}>
              查看完整状态
            </Button>
          </div>
        </>
      )}

      {order && mode === 'status' && (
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

      {mode === 'quantity' && quantityQuery.isLoading && (
        <Skeleton active paragraph={{ rows: 5 }} />
      )}

      {mode === 'quantity' && quantityQuery.data?.records.length === 0 && (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="该订单暂无数量变更记录" />
      )}

      {mode === 'quantity' && quantityQuery.data && quantityQuery.data.records.length > 0 && (
        <div className="quantity-change-list">
          {quantityQuery.data.records.map((record) => (
            <article className="quantity-change-card" key={record.id}>
              <div className="quantity-change-values">
                <span>{record.beforeQuantity}</span>
                <em>→</em>
                <strong>{record.afterQuantity}</strong>
                <small>件</small>
              </div>
              <p>{record.reason}</p>
              <div>
                <span>{record.operator}</span>
                <time>{record.time}</time>
              </div>
            </article>
          ))}
        </div>
      )}
    </Drawer>
  )
}

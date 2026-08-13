import { App, Drawer, Empty, Skeleton, Typography } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { getOrderStageRecords } from '../../api/orders'
import type { OrderListItem, OrderStageKey } from '../../types/orders'
import { getErrorMessage } from '../../utils/error'
import {
  BusinessStatus,
  businessStageNames,
} from '../BusinessStatus'

interface OrderStageDrawerProps {
  open: boolean
  order: OrderListItem | null
  stage: OrderStageKey | null
  onClose: () => void
}

export const OrderStageDrawer = ({
  open,
  order,
  stage,
  onClose,
}: OrderStageDrawerProps) => {
  const { message } = App.useApp()
  const stageQuery = useQuery({
    queryKey: ['order-stage-records', order?.id, stage],
    queryFn: () => getOrderStageRecords(order!.id, stage!),
    enabled: open && Boolean(order && stage),
  })

  useEffect(() => {
    if (stageQuery.isError) {
      message.error(getErrorMessage(stageQuery.error, '环节记录加载失败'))
    }
  }, [message, stageQuery.error, stageQuery.isError])

  const title = order && stage
    ? `${businessStageNames[stage]}记录`
    : '业务记录'

  const stageSummary = order && stage ? order.stages[stage] : null

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={560}
      title={title}
      className="order-detail-drawer"
    >
      {stageQuery.isLoading && (
        <div className="drawer-loading">
          <Skeleton active paragraph={{ rows: 2 }} />
          <Skeleton active paragraph={{ rows: 4 }} />
        </div>
      )}

      {stageQuery.data?.progress && (
        <div className="stage-progress-card">
          <span>{stageQuery.data.progress.label}</span>
          <strong>
            {stageQuery.data.progress.prefix}{stageQuery.data.progress.current}
            <em>/</em>
            {stageQuery.data.progress.prefix}{stageQuery.data.progress.total}
            {stageQuery.data.progress.suffix}
          </strong>
        </div>
      )}

      {stageQuery.data && stageQuery.data.records.length === 0 && (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={stage === 'afterSales' ? '当前订单暂无售后任务' : '该业务环节尚未产生记录'}
        />
      )}

      {stageQuery.data && stageQuery.data.records.length > 0 && (
        <div className="stage-record-list">
          {stageQuery.data.records.map((record) => (
            <article className="stage-record-card" key={record.id}>
              <div className="record-card-heading">
                <div>
                  <Typography.Title level={5}>{record.title}</Typography.Title>
                  {stage !== 'order' && <Typography.Text type="secondary">{record.time}</Typography.Text>}
                </div>
                {stageSummary && stage && (
                  <BusinessStatus
                    stage={stage}
                    status={stageSummary.status}
                    updatedAt={record.time}
                    compact
                  />
                )}
              </div>
              {record.sourceLabel && <div className="order-stage-source-label">{record.sourceLabel}</div>}
              <div className="record-fields">
                {record.fields.map((field) => (
                  <div className="record-field" key={`${record.id}-${field.label}`}>
                    <span>{field.label}</span>
                    <strong>{field.value}</strong>
                  </div>
                ))}
              </div>
              <div className="record-operator">操作人：{record.operator}</div>
            </article>
          ))}
        </div>
      )}
    </Drawer>
  )
}

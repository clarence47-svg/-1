import { useQuery } from '@tanstack/react-query'
import { Alert, App, Button, Card, Descriptions, Drawer, Empty, Skeleton, Space, Statistic, Tabs, Tag, Timeline, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { getShippingOrderDetail } from '../../api/shipping'
import { ContractNumberLink } from '../contracts/ContractDetailDrawer'
import type { ShipmentRecord, ShippingApplication, ShippingDrawerSection, ShippingException, ShippingOrderListItem } from '../../types/shipping'
import { getErrorMessage } from '../../utils/error'
import { ShippingStatusCell } from './ShippingStatusCell'
import './ShippingManagementDrawer.css'

interface ShippingManagementDrawerProps {
  orderId: string | null
  initialSection: ShippingDrawerSection
  onClose: () => void
  onApply: (order: ShippingOrderListItem) => void
  onApprove: (application: ShippingApplication) => void
  onReject: (application: ShippingApplication) => void
  onShip: (application: ShippingApplication) => void
  onCancel: (application: ShippingApplication) => void
  onReportException: (orderId: string, shipmentRecordId?: string) => void
}

const applicationStatusMeta: Record<ShippingApplication['status'], { color: string; label: string }> = {
  pendingApproval: { color: 'gold', label: '待审批' },
  pendingShipment: { color: 'blue', label: '待发货' },
  shipped: { color: 'green', label: '已发货' },
  rejected: { color: 'red', label: '审批驳回' },
  cancelled: { color: 'default', label: '已取消' },
}

const exceptionTypeLabels: Record<ShippingException['type'], string> = {
  quantity: '发货数量异常',
  product: '产品异常',
  logistics: '物流异常',
  address: '地址异常',
  other: '其他',
}

const exceptionStatusMeta: Record<ShippingException['status'], { color: string; label: string }> = {
  pending: { color: 'red', label: '待处理' },
  processing: { color: 'gold', label: '处理中' },
  completed: { color: 'green', label: '已完成' },
}

const renderShipmentCard = (record: ShipmentRecord, onReportException: () => void) => (
  <Card
    key={record.id}
    className="shipping-record-card"
    title={<span>{record.shipmentNo} · 第 {record.sequence} 次发货</span>}
    extra={<Tag color={record.logisticsStatus.includes('异常') ? 'red' : record.logisticsStatus === '已签收' ? 'green' : 'blue'}>{record.logisticsStatus}</Tag>}
  >
    <Descriptions column={2} size="small">
      <Descriptions.Item label="申请数量">{record.requestedQuantity}</Descriptions.Item>
      <Descriptions.Item label="批准数量">{record.approvedQuantity}</Descriptions.Item>
      <Descriptions.Item label="实际发货">{record.actualQuantity}</Descriptions.Item>
      <Descriptions.Item label="数量差异">
        <span className={record.differenceQuantity === 0 ? '' : 'shipping-difference-value'}>
          {record.differenceQuantity > 0 ? '+' : ''}{record.differenceQuantity}
        </span>
      </Descriptions.Item>
      <Descriptions.Item label="发货时间">{record.shippedAt}</Descriptions.Item>
      <Descriptions.Item label="发货人">{record.shipper}</Descriptions.Item>
      <Descriptions.Item label="物流公司">{record.logisticsCompany}</Descriptions.Item>
      <Descriptions.Item label="物流单号">{record.logisticsNo}</Descriptions.Item>
      <Descriptions.Item label="运输方式">{record.transportMethod}</Descriptions.Item>
      <Descriptions.Item label="收货人">{record.consignee} · {record.phone}</Descriptions.Item>
      <Descriptions.Item label="收货地址" span={2}>{record.receivingCompany} · {record.address}</Descriptions.Item>
      {record.differenceReason && <Descriptions.Item label="差异原因" span={2}>{record.differenceReason}</Descriptions.Item>}
      <Descriptions.Item label="备注" span={2}>{record.remark || '-'}</Descriptions.Item>
    </Descriptions>
    <div className="shipping-card-actions"><Button size="small" danger onClick={onReportException}>报告异常</Button></div>
  </Card>
)

export const ShippingManagementDrawer = ({
  orderId,
  initialSection,
  onClose,
  onApply,
  onApprove,
  onReject,
  onShip,
  onCancel,
  onReportException,
}: ShippingManagementDrawerProps) => {
  const { message } = App.useApp()
  const [activeSection, setActiveSection] = useState<ShippingDrawerSection>('overview')
  const detailQuery = useQuery({
    queryKey: ['shipping', 'detail', orderId],
    queryFn: () => getShippingOrderDetail(orderId as string),
    enabled: Boolean(orderId),
  })

  useEffect(() => {
    if (detailQuery.isError) message.error(getErrorMessage(detailQuery.error, '发货详情加载失败'))
  }, [detailQuery.error, detailQuery.isError, message])

  useEffect(() => {
    if (orderId) setActiveSection(initialSection)
  }, [initialSection, orderId])

  const detail = detailQuery.data

  const renderOverview = () => {
    if (!detail?.products.length) return <Empty description="暂无成品发货数据" />
    return (
      <div className="shipping-product-list">
        {detail.products.map((product) => (
          <Card key={product.productId} className="shipping-product-card" size="small">
            <div className="shipping-product-heading">
              <div>
                <Typography.Text strong>{product.productName}</Typography.Text>
                <Typography.Text type="secondary">{product.productCode} · {product.productSpecification}</Typography.Text>
              </div>
              <ShippingStatusCell status={product.shippingStatus} updatedAt={product.updatedAt} compact />
            </div>
            <div className="shipping-product-summary">
              <Statistic title="执行数量" value={product.executionQuantity} />
              <Statistic title="入库数量" value={product.inboundQuantity} />
              <Statistic title="发货数量" value={product.shippedQuantity} />
              <Statistic title="可发货数量" value={product.availableQuantity} />
              <Statistic title="已占用数量" value={product.reservedQuantity} />
            </div>
          </Card>
        ))}
      </div>
    )
  }

  const renderApplications = () => {
    if (!detail?.applications.length) return <Empty description="暂无出货申请" />
    return (
      <div className="shipping-record-list">
        {detail.applications.map((application) => (
          <Card
            key={application.id}
            className="shipping-record-card"
            title={<span>{application.applicationNo} · 第 {application.sequence} 次申请</span>}
            extra={<Tag color={applicationStatusMeta[application.status].color}>{applicationStatusMeta[application.status].label}</Tag>}
          >
            <Descriptions column={2} size="small">
              <Descriptions.Item label="申请数量">{application.requestedQuantity}</Descriptions.Item>
              <Descriptions.Item label="批准数量">{application.approvedQuantity ?? '-'}</Descriptions.Item>
              <Descriptions.Item label="申请人">{application.applicant}</Descriptions.Item>
              <Descriptions.Item label="申请时间">{application.appliedAt}</Descriptions.Item>
              <Descriptions.Item label="预计发货">{application.expectedShippingDate}</Descriptions.Item>
              <Descriptions.Item label="物流方式">{application.logisticsMethod}</Descriptions.Item>
              <Descriptions.Item label="收货人">{application.consignee} · {application.phone}</Descriptions.Item>
              <Descriptions.Item label="收货单位">{application.receivingCompany}</Descriptions.Item>
              <Descriptions.Item label="收货地址" span={2}>{application.address}</Descriptions.Item>
              {application.approver && <Descriptions.Item label="审批人">{application.approver}</Descriptions.Item>}
              {application.approvedAt && <Descriptions.Item label="审批时间">{application.approvedAt}</Descriptions.Item>}
              {application.rejectionReason && <Descriptions.Item label="驳回原因" span={2}>{application.rejectionReason}</Descriptions.Item>}
              {application.cancellationReason && <Descriptions.Item label="取消原因" span={2}>{application.cancellationReason}</Descriptions.Item>}
              <Descriptions.Item label="备注" span={2}>{application.remark || '-'}</Descriptions.Item>
            </Descriptions>
            {['pendingApproval', 'pendingShipment'].includes(application.status) && (
              <div className="shipping-card-actions">
                {application.status === 'pendingApproval' && <Button size="small" type="primary" onClick={() => onApprove(application)}>审批通过</Button>}
                {application.status === 'pendingApproval' && <Button size="small" danger onClick={() => onReject(application)}>审批驳回</Button>}
                {application.status === 'pendingShipment' && <Button size="small" type="primary" onClick={() => onShip(application)}>确认发货</Button>}
                <Button size="small" onClick={() => onCancel(application)}>取消申请</Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    )
  }

  const renderShipments = () => {
    if (!detail?.shipmentRecords.length) return <Empty description="暂无实际发货记录" />
    return <div className="shipping-record-list">{detail.shipmentRecords.map((record) => renderShipmentCard(record, () => onReportException(detail.id, record.id)))}</div>
  }

  const renderExceptions = () => {
    if (!detail?.exceptions.length) return <Empty description="暂无发货异常" />
    return (
      <div className="shipping-record-list">
        {detail.exceptions.map((exception) => (
          <Card
            key={exception.id}
            className="shipping-record-card"
            title={exceptionTypeLabels[exception.type]}
            extra={<Tag color={exceptionStatusMeta[exception.status].color}>{exceptionStatusMeta[exception.status].label}</Tag>}
          >
            <Descriptions column={2} size="small">
              <Descriptions.Item label="关联发货单">{detail.shipmentRecords.find((record) => record.id === exception.shipmentRecordId)?.shipmentNo || '-'}</Descriptions.Item>
              <Descriptions.Item label="发生时间">{exception.occurredAt}</Descriptions.Item>
              <Descriptions.Item label="负责人">{exception.owner}</Descriptions.Item>
              <Descriptions.Item label="完成时间">{exception.completedAt || '-'}</Descriptions.Item>
              <Descriptions.Item label="异常说明" span={2}>{exception.description}</Descriptions.Item>
              <Descriptions.Item label="处理结果" span={2}>{exception.result || '-'}</Descriptions.Item>
              <Descriptions.Item label="备注" span={2}>{exception.remark || '-'}</Descriptions.Item>
            </Descriptions>
          </Card>
        ))}
      </div>
    )
  }

  const renderActivities = () => {
    if (!detail?.activities.length) return <Empty description="暂无操作记录" />
    return (
      <Timeline
        className="shipping-activity-timeline"
        items={detail.activities.map((activity) => ({
          color: activity.tone === 'overdue' ? 'red' : activity.tone === 'completed' ? 'green' : activity.tone === 'partial' ? 'gold' : 'gray',
          children: (
            <div className="shipping-activity-item">
              <time>{activity.time.slice(5)}</time>
              <div><strong>{activity.operator} · {activity.action}</strong><span>{activity.detail}</span></div>
            </div>
          ),
        }))}
      />
    )
  }

  return (
    <Drawer
      open={Boolean(orderId)}
      size="large"
      title={detail ? <div className="shipping-drawer-title"><span><ContractNumberLink contractNo={detail.orderNo} /><span> · 发货详情</span></span>{detail.sourceLabel && <small>{detail.sourceLabel}</small>}</div> : '发货详情'}
      onClose={onClose}
      className="shipping-management-drawer"
      footer={(
        <div className="shipping-drawer-footer">
          <Typography.Text type="secondary">审批、发货批次、物流与异常记录永久保留</Typography.Text>
          <Space>
            {detail && detail.availableQuantity > 0 && <Button type="primary" onClick={() => onApply(detail)}>申请发货</Button>}
            {detail && <Button danger onClick={() => onReportException(detail.id)}>报告异常</Button>}
            <Button onClick={onClose}>关闭</Button>
          </Space>
        </div>
      )}
    >
      {detailQuery.isLoading ? (
        <div className="shipping-drawer-loading"><Skeleton active /><Skeleton active /></div>
      ) : detail ? (
        <div className="shipping-drawer-content">
          <Card className="shipping-overview-card" variant="borderless">
            <div className="shipping-overview-top">
              <div><Typography.Title level={4}>{detail.customerName}</Typography.Title><Typography.Text type="secondary">负责人：{detail.owner} · 共 {detail.products.length} 个成品</Typography.Text></div>
              <ShippingStatusCell status={detail.shippingStatus} updatedAt={detail.updatedAt} compact />
            </div>
            {detail.hasException && <Alert type="warning" showIcon message="当前订单存在发货异常，详细处理记录请查看“异常记录”" />}
            <div className="shipping-inventory-summary">
              <Statistic title="执行数量" value={detail.executionQuantity} />
              <Statistic title="累计入库" value={detail.inboundQuantity} />
              <Statistic title="累计发货" value={detail.shippedQuantity} />
              <Statistic title="当前可发货" value={detail.availableQuantity} />
              <Statistic title="已占用数量" value={detail.reservedQuantity} />
            </div>
          </Card>
          <Card className="shipping-section-card" variant="borderless">
            <Tabs
              activeKey={activeSection}
              onChange={(key) => setActiveSection(key as ShippingDrawerSection)}
              items={[
                { key: 'overview', label: `成品概况 ${detail.products.length}`, children: renderOverview() },
                { key: 'shipments', label: `发货记录 ${detail.shipmentRecords.length}`, children: renderShipments() },
                { key: 'applications', label: `出货申请 ${detail.applications.length}`, children: renderApplications() },
                { key: 'exceptions', label: `异常记录 ${detail.exceptions.length}`, children: renderExceptions() },
                { key: 'activities', label: `操作记录 ${detail.activities.length}`, children: renderActivities() },
              ]}
            />
          </Card>
        </div>
      ) : <Empty description="暂无发货详情" />}
    </Drawer>
  )
}

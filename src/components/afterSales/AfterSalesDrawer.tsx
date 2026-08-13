import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  InboxOutlined,
  SafetyCertificateOutlined,
  SendOutlined,
} from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { Alert, App, Button, Card, Descriptions, Drawer, Empty, Skeleton, Space, Tag, Timeline, Typography } from 'antd'
import { useEffect } from 'react'
import { getAfterSalesDetail } from '../../api/afterSales'
import { ContractNumberLink } from '../contracts/ContractDetailDrawer'
import type { AfterSalesDetail, AfterSalesStage, AfterSalesStatus, AfterSalesType } from '../../types/afterSales'
import { getErrorMessage } from '../../utils/error'
import './AfterSalesDrawer.css'

export type AfterSalesAction =
  | 'approve'
  | 'reject'
  | 'receive'
  | 'inspect'
  | 'complete'
  | 'cancel'
  | 'exception'
  | 'resolveException'

interface AfterSalesDrawerProps {
  open: boolean
  afterSalesId: string | null
  onClose: () => void
  onAction: (action: AfterSalesAction, detail: AfterSalesDetail) => void
}

export const afterSalesTypeLabels: Record<AfterSalesType, string> = { repair: '返修', replenishment: '补货' }
export const afterSalesStatusLabels: Record<AfterSalesStatus, string> = {
  pending_approval: '待审批', waiting_return: '待退回', waiting_inspection: '待检测', processing: '处理中',
  waiting_shipping: '待发回', completed: '已完成', rejected: '已驳回', cancelled: '已取消', exception: '异常',
}
export const afterSalesStageLabels: Record<AfterSalesStage, string> = {
  waiting_approval: '等待管理员审批', waiting_return_receipt: '等待退回收货', waiting_technical_inspection: '等待技术检测',
  waiting_technical_confirmation: '等待技术准备确认', waiting_material: '等待领料', waiting_production: '等待生产 / 成品维修', waiting_inventory_assessment: '等待库存判断',
  waiting_replenishment_production: '等待补货生产', waiting_inbound: '等待入库', reworking: '返工中', repairing: '维修中',
  waiting_shipping: '等待售后发货', shipping: '售后已发货', completed: '售后已完成', rejected: '审批已驳回',
  cancelled: '售后已取消', exception_handling: '异常处理中',
}

const statusColors: Record<AfterSalesStatus, string> = {
  pending_approval: 'gold', waiting_return: 'cyan', waiting_inspection: 'purple', processing: 'blue', waiting_shipping: 'geekblue',
  completed: 'green', rejected: 'red', cancelled: 'default', exception: 'red',
}

export const AfterSalesStatusTag = ({ status }: { status: AfterSalesStatus }) => (
  <Tag color={statusColors[status]} className="after-sales-status-tag">{afterSalesStatusLabels[status]}</Tag>
)

const formatBoolean = (value: boolean): string => value ? '是' : '否'

export const AfterSalesDrawer = ({ open, afterSalesId, onClose, onAction }: AfterSalesDrawerProps) => {
  const { message } = App.useApp()
  const detailQuery = useQuery({
    queryKey: ['after-sales', 'detail', afterSalesId],
    queryFn: () => getAfterSalesDetail(afterSalesId ?? ''),
    enabled: open && Boolean(afterSalesId),
  })

  useEffect(() => {
    if (detailQuery.isError) message.error(getErrorMessage(detailQuery.error, '售后详情加载失败'))
  }, [detailQuery.error, detailQuery.isError, message])

  const detail = detailQuery.data
  const renderFooter = () => {
    if (!detail) return <Button onClick={onClose}>关闭</Button>
    const buttons: React.ReactNode[] = []
    if (detail.status === 'pending_approval') {
      buttons.push(<Button key="reject" danger onClick={() => onAction('reject', detail)}>审批驳回</Button>)
      buttons.push(<Button key="approve" type="primary" onClick={() => onAction('approve', detail)}>审批通过</Button>)
    }
    if (detail.status === 'waiting_return') buttons.push(<Button key="receive" type="primary" icon={<InboxOutlined />} onClick={() => onAction('receive', detail)}>确认退回收货</Button>)
    if (detail.status === 'waiting_inspection') buttons.push(<Button key="inspect" type="primary" icon={<SafetyCertificateOutlined />} onClick={() => onAction('inspect', detail)}>登记检测结果</Button>)
    if (detail.status === 'waiting_shipping' && detail.shipments.length > 0) buttons.push(<Button key="complete" type="primary" icon={<CheckCircleOutlined />} onClick={() => onAction('complete', detail)}>完成售后</Button>)
    if (detail.status === 'exception') buttons.push(<Button key="resolve" type="primary" onClick={() => onAction('resolveException', detail)}>处理异常</Button>)
    if (!['completed', 'rejected', 'cancelled'].includes(detail.status) && detail.status !== 'exception') {
      buttons.unshift(<Button key="exception" danger icon={<ExclamationCircleOutlined />} onClick={() => onAction('exception', detail)}>登记异常</Button>)
    }
    if (detail.status === 'pending_approval' || (detail.status === 'waiting_return' && detail.returnReceipts.length === 0)) {
      buttons.unshift(<Button key="cancel" onClick={() => onAction('cancel', detail)}>取消售后</Button>)
    }
    return <div className="after-sales-drawer-footer"><Button onClick={onClose}>关闭</Button><Space wrap>{buttons}</Space></div>
  }

  return (
    <Drawer
      open={open}
      size={760}
      title="售后详情"
      onClose={onClose}
      className="after-sales-drawer"
      footer={renderFooter()}
      destroyOnHidden
    >
      {detailQuery.isLoading || !detail ? (
        <div className="after-sales-drawer-loading"><Skeleton active /><Skeleton active /></div>
      ) : (
        <div className="after-sales-drawer-content">
          {detail.isOverdue && <Alert type="error" showIcon message="该售后任务已超期" description={`预计完成日期：${detail.expectedCompletionDate}`} />}
          {detail.status === 'pending_approval' && <Alert type="warning" showIcon message="等待管理员审批" description="请核对售后产品、数量和问题说明，并在底部选择审批通过或审批驳回。" />}
          {detail.currentStage === 'waiting_technical_confirmation' && <Alert type="info" showIcon message="等待技术准备确认" description="审批通过后已自动创建独立技术准备任务，请在技术准备页面修改并确认。" />}
          {['waiting_material', 'waiting_production', 'waiting_inbound'].includes(detail.currentStage) && <Alert type="info" showIcon message="正在按正常生产流程处理" description="领料、生产 / 成品维修和入库请分别在生产管理、仓库管理完成，本页同步展示进度。" />}
          {detail.currentStage === 'waiting_shipping' && detail.shipments.length === 0 && <Alert type="info" showIcon message="等待发货管理处理" description="成品已入库，请在发货管理完成出货申请、审批和实际发货。" />}

          <Card className="after-sales-overview-card" variant="borderless">
            <div className="after-sales-overview-title">
              <div><Typography.Title level={4}>售后详情</Typography.Title><div className="after-sales-contract-source"><Typography.Text type="secondary">合同编号 <ContractNumberLink contractNo={detail.orderNo} /></Typography.Text><small>{detail.type === 'repair' ? '售后返修' : '售后补货'}</small></div></div>
              <Space><Tag color={detail.type === 'repair' ? 'orange' : 'blue'}>{afterSalesTypeLabels[detail.type]}</Tag><AfterSalesStatusTag status={detail.status} /></Space>
            </div>
            <Descriptions size="small" column={3} colon={false}>
              <Descriptions.Item label="客户">{detail.customerName}</Descriptions.Item>
              <Descriptions.Item label="产品">{detail.productName}</Descriptions.Item>
              <Descriptions.Item label="售后数量">{detail.quantity}</Descriptions.Item>
              <Descriptions.Item label="当前环节">{afterSalesStageLabels[detail.currentStage]}</Descriptions.Item>
              <Descriptions.Item label="负责人">{detail.owner}</Descriptions.Item>
              <Descriptions.Item label="预计完成">{detail.expectedCompletionDate}</Descriptions.Item>
              <Descriptions.Item label="执行数量">{detail.executionQuantity}</Descriptions.Item>
              <Descriptions.Item label="累计发货">{detail.shippedQuantity}</Descriptions.Item>
              <Descriptions.Item label="技术版本">{detail.technicalVersion}</Descriptions.Item>
            </Descriptions>
          </Card>

          <Card className="after-sales-section-card" title={<span><FileTextOutlined /> 售后申请</span>} variant="borderless">
            <Descriptions size="small" column={2} colon={false}>
              <Descriptions.Item label="问题类型">{detail.application.issueType}</Descriptions.Item>
              <Descriptions.Item label="客户反馈时间">{detail.application.customerFeedbackAt}</Descriptions.Item>
              <Descriptions.Item label="客户联系人">{detail.application.customerContact} · {detail.application.contactPhone}</Descriptions.Item>
              <Descriptions.Item label="申请人">{detail.application.applicant}</Descriptions.Item>
              <Descriptions.Item label="问题说明" span={2}>{detail.application.issueDescription}</Descriptions.Item>
              <Descriptions.Item label="附件" span={2}>{detail.application.attachments.length ? detail.application.attachments.map((item) => <Tag key={item}>{item}</Tag>) : '无'}</Descriptions.Item>
            </Descriptions>
          </Card>

          <Card className="after-sales-section-card" title={<span><SafetyCertificateOutlined /> 审批记录</span>} variant="borderless">
            {detail.approvals.length ? detail.approvals.map((item) => (
              <div className="after-sales-record-row" key={item.id}><div><strong>{item.result === 'approved' ? '审批通过' : '审批驳回'}</strong><span>{item.operator} · {item.operatedAt}</span></div><Tag color={item.result === 'approved' ? 'green' : 'red'}>{item.result === 'approved' ? '通过' : '驳回'}</Tag>{item.reason && <p>{item.reason}</p>}</div>
            )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="等待审批" />}
          </Card>

          {detail.type === 'repair' && (
            <>
              <Card className="after-sales-section-card" title="退回收货" variant="borderless">
                {detail.returnReceipts.length ? detail.returnReceipts.map((item) => <Descriptions key={item.id} size="small" column={2} colon={false}><Descriptions.Item label="申请 / 实退">{item.requestedQuantity} / {item.actualQuantity}</Descriptions.Item><Descriptions.Item label="收货信息">{item.receiver} · {item.receivedAt}</Descriptions.Item><Descriptions.Item label="产品外观">{item.appearanceStatus}</Descriptions.Item><Descriptions.Item label="包装状态">{item.packageStatus}</Descriptions.Item>{item.differenceDescription && <Descriptions.Item label="差异说明" span={2}>{item.differenceDescription}</Descriptions.Item>}</Descriptions>) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="尚未退回收货" />}
              </Card>
              <Card className="after-sales-section-card" title="检测结果" variant="borderless">
                {detail.inspections.length ? detail.inspections.map((item) => <Descriptions key={item.id} size="small" column={2} colon={false}><Descriptions.Item label="检测数量">{item.inspectedQuantity}</Descriptions.Item><Descriptions.Item label="处理方式">{item.handlingMethod}</Descriptions.Item><Descriptions.Item label="问题原因" span={2}>{item.issueCause}</Descriptions.Item><Descriptions.Item label="可维修 / 需返工">{formatBoolean(item.repairable)} / {formatBoolean(item.needsRework)}</Descriptions.Item><Descriptions.Item label="涉及技术变更">{formatBoolean(item.involvesTechnicalChange)}</Descriptions.Item><Descriptions.Item label="检测说明" span={2}>{item.description}</Descriptions.Item></Descriptions>) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="尚未登记检测结果" />}
              </Card>
              {detail.technicalRecords.length > 0 && <Card className="after-sales-section-card" title="技术处理" variant="borderless">{detail.technicalRecords.map((item) => <div className="after-sales-record-row" key={item.id}><div><strong>{item.previousVersion} → {item.newVersion}</strong><span>{item.operator} · {item.operatedAt}</span></div><Tag color="purple">新版本已生成</Tag></div>)}</Card>}
              <Card className="after-sales-section-card" title="返工 / 维修" variant="borderless">
                {detail.reworks.length ? detail.reworks.map((item) => <div className="after-sales-record-row" key={item.id}><div><strong>{item.reworkNo}</strong><span>{item.owner} · 数量 {item.quantity} · 技术版本 {item.technicalVersion}</span></div><Tag color={item.status === 'completed' ? 'green' : 'blue'}>{item.status === 'completed' ? '已完成' : '进行中'}</Tag><p>{item.reason}</p></div>) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="尚未创建返工或维修任务" />}
              </Card>
            </>
          )}

          {detail.type === 'replenishment' && (
            <>
              <Card className="after-sales-section-card" title="补货处理流程" variant="borderless">
                <Alert type="info" showIcon message="补货不使用成品库存捷径" description="审批后从技术准备开始，原材料和图纸逐项重新确认，再进入领料、生产、入库和发货。" />
              </Card>
            </>
          )}

          <Card className="after-sales-section-card" title={<span><SendOutlined /> 售后发货</span>} variant="borderless">
            {detail.shipments.length ? detail.shipments.map((item) => <Descriptions key={item.id} size="small" column={2} colon={false}><Descriptions.Item label="发货单号">{item.shipmentNo}</Descriptions.Item><Descriptions.Item label="发货数量">{item.quantity}</Descriptions.Item><Descriptions.Item label="收货信息">{item.receivingCompany} · {item.consignee}</Descriptions.Item><Descriptions.Item label="物流信息">{item.logisticsCompany} · {item.logisticsNo}</Descriptions.Item><Descriptions.Item label="发货人 / 日期">{item.shipper} · {item.shippedAt}</Descriptions.Item><Descriptions.Item label="业务来源">{detail.type === 'repair' ? '售后返修' : '售后补货'}</Descriptions.Item></Descriptions>) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="尚未创建售后发货" />}
          </Card>

          {detail.exceptions.length > 0 && <Card className="after-sales-section-card" title={<span><ExclamationCircleOutlined /> 异常记录</span>} variant="borderless">{detail.exceptions.map((item) => <div className="after-sales-record-row" key={item.id}><div><strong>{item.type}</strong><span>{item.owner} · {item.occurredAt}</span></div><Tag color={item.status === 'completed' ? 'green' : 'red'}>{item.status === 'completed' ? '已完成' : '处理中'}</Tag><p>{item.description}{item.result ? ` · 处理结果：${item.result}` : ''}</p></div>)}</Card>}

          <Card className="after-sales-section-card" title={<span><ClockCircleOutlined /> 操作记录</span>} variant="borderless">
            <Timeline items={detail.activities.map((item) => ({ color: item.tone === 'danger' ? 'red' : item.tone === 'success' ? 'green' : item.tone === 'warning' ? 'orange' : 'blue', dot: item.tone === 'danger' ? <CloseCircleOutlined /> : undefined, content: <div className="after-sales-activity"><span>{item.time}</span><strong>{item.operator} · {item.action}</strong>{item.detail && <p>{item.detail}</p>}</div> }))} />
          </Card>
        </div>
      )}
    </Drawer>
  )
}

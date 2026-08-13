import {
  AuditOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  PlusOutlined,
  SearchOutlined,
  ToolOutlined,
} from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  App,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Statistic,
  Switch,
  Table,
  Typography,
  Upload,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useMemo, useState } from 'react'
import {
  approveAfterSales,
  cancelAfterSales,
  completeAfterSales,
  createAfterSales,
  createAfterSalesException,
  createInspection,
  createReturnReceipt,
  rejectAfterSales,
  getAfterSales,
  getAfterSalesSummary,
} from '../../api/afterSales'
import { getOrders } from '../../api/orders'
import { ContractNumberLink } from '../../components/contracts/ContractDetailDrawer'
import {
  AfterSalesDrawer,
  afterSalesStageLabels,
  type AfterSalesAction,
} from '../../components/afterSales/AfterSalesDrawer'
import type {
  AfterSalesDetail,
  AfterSalesListItem,
  AfterSalesQueryParams,
  AfterSalesStage,
  AfterSalesStatus,
  AfterSalesType,
  CreateAfterSalesPayload,
} from '../../types/afterSales'
import { getAuthUser } from '../../utils/auth'
import { getErrorMessage } from '../../utils/error'
import './AfterSales.css'

interface DateInputValue { format: (template: string) => string }

interface FilterValues {
  keyword?: string
  dateRange?: [DateInputValue | null, DateInputValue | null]
}

interface CreateFormValues {
  orderId: string
  type: AfterSalesType
  quantity: number
  issueType: string
  issueDescription: string
  customerFeedbackAt: DateInputValue
  customerContact: string
  contactPhone: string
  expectedCompletionDate: DateInputValue
  owner: string
  remark?: string
}

interface ActionFormValues {
  reason?: string
  remark?: string
  operator?: string
  actualQuantity?: number
  receivedAt?: DateInputValue
  receiver?: string
  appearanceStatus?: string
  packageStatus?: string
  differenceDescription?: string
  inspectedQuantity?: number
  issueType?: string
  issueCause?: string
  repairable?: boolean
  needsRework?: boolean
  needsReplenishment?: boolean
  involvesTechnicalChange?: boolean
  handlingMethod?: 'repair' | 'rework' | 'replenishment' | 'scrap' | 'other'
  inspector?: string
  inspectedAt?: DateInputValue
  description?: string
  quantity?: number
  owner?: string
  technicalVersion?: string
  receivingCompany?: string
  consignee?: string
  phone?: string
  address?: string
  logisticsCompany?: string
  logisticsNo?: string
  shippedAt?: DateInputValue
  shipper?: string
  result?: string
  completedAt?: DateInputValue
  exceptionType?: string
  relatedBusiness?: string
}

interface ActionTarget { action: AfterSalesAction; detail: AfterSalesDetail }

const pageSize = 8
const owners = ['张伟', '李强', '李四', '周航', '王五', '赵六', '孙杰']

const statCards = [
  { key: 'pendingApproval', label: '待审批', icon: <AuditOutlined />, status: 'pending_approval' as AfterSalesStatus },
  { key: 'processing', label: '处理中', icon: <ToolOutlined />, status: 'processing' as AfterSalesStatus },
  { key: 'completed', label: '已完成', icon: <CheckCircleOutlined />, status: 'completed' as AfterSalesStatus },
] as const

type DisplayStatus = 'pending_approval' | 'processing' | 'completed'

const getDisplayStatus = (status: AfterSalesStatus): DisplayStatus => {
  if (status === 'pending_approval') return 'pending_approval'
  if (['completed', 'rejected', 'cancelled'].includes(status)) return 'completed'
  return 'processing'
}

const displayStatusLabels: Record<DisplayStatus, string> = {
  pending_approval: '待审批',
  processing: '处理中',
  completed: '已完成',
}

const actionTitles: Partial<Record<AfterSalesAction, string>> = {
  reject: '审批驳回', receive: '确认退回收货', inspect: '登记检测结果', complete: '完成售后', cancel: '取消售后',
  exception: '登记售后异常', resolveException: '处理售后异常',
}

export const AfterSalesPage = () => {
  const { message, modal } = App.useApp()
  const queryClient = useQueryClient()
  const currentUser = getAuthUser()?.name ?? '系统管理员'
  const [filterForm] = Form.useForm<FilterValues>()
  const [createForm] = Form.useForm<CreateFormValues>()
  const [actionForm] = Form.useForm<ActionFormValues>()
  const [filters, setFilters] = useState<AfterSalesQueryParams>({ page: 1, pageSize })
  const [drawerId, setDrawerId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [createAttachments, setCreateAttachments] = useState<string[]>([])
  const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null)
  const selectedOrderId = Form.useWatch('orderId', createForm)
  const actualReturnQuantity = Form.useWatch('actualQuantity', actionForm)

  const summaryQuery = useQuery({ queryKey: ['after-sales', 'summary'], queryFn: getAfterSalesSummary })
  const listQuery = useQuery({ queryKey: ['after-sales', 'list', filters], queryFn: () => getAfterSales(filters) })
  const ordersQuery = useQuery({ queryKey: ['orders', 'after-sales-create'], queryFn: () => getOrders({}) })

  useEffect(() => {
    if (listQuery.isError) message.error(getErrorMessage(listQuery.error, '售后任务加载失败'))
    if (summaryQuery.isError) message.error(getErrorMessage(summaryQuery.error, '售后统计加载失败'))
  }, [listQuery.error, listQuery.isError, message, summaryQuery.error, summaryQuery.isError])

  const selectedOrder = useMemo(
    () => ordersQuery.data?.items.find((item) => item.id === selectedOrderId),
    [ordersQuery.data?.items, selectedOrderId],
  )

  const refreshAll = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['after-sales'] }),
      queryClient.invalidateQueries({ queryKey: ['orders'] }),
      queryClient.invalidateQueries({ queryKey: ['production-orders'] }),
      queryClient.invalidateQueries({ queryKey: ['shipping'] }),
      queryClient.invalidateQueries({ queryKey: ['warehouse'] }),
    ])
  }

  const createMutation = useMutation({
    mutationFn: ({ orderId, payload }: { orderId: string; payload: CreateAfterSalesPayload }) => createAfterSales(orderId, payload),
    onSuccess: async (task) => {
      message.success('售后任务已创建')
      setCreateOpen(false)
      setCreateAttachments([])
      createForm.resetFields()
      await refreshAll()
      setDrawerId(task.id)
    },
    onError: (error) => message.error(getErrorMessage(error, '新建售后失败')),
  })

  const actionMutation = useMutation({
    mutationFn: async ({ action, detail, values }: { action: AfterSalesAction; detail: AfterSalesDetail; values: ActionFormValues }) => {
      const operator = values.operator?.trim() || currentUser
      switch (action) {
        case 'approve': return approveAfterSales(detail.id, { operator: `管理员 · ${operator}` })
        case 'reject': return rejectAfterSales(detail.id, { reason: values.reason?.trim() || '', operator: `管理员 · ${operator}`, remark: values.remark?.trim() })
        case 'receive': return createReturnReceipt(detail.id, { actualQuantity: values.actualQuantity ?? detail.quantity, receivedAt: values.receivedAt?.format('YYYY-MM-DD HH:mm') ?? '', receiver: values.receiver?.trim() || operator, appearanceStatus: values.appearanceStatus || '', packageStatus: values.packageStatus || '', attachments: [], differenceDescription: values.differenceDescription?.trim(), remark: values.remark?.trim() })
        case 'inspect': return createInspection(detail.id, { inspectedQuantity: values.inspectedQuantity ?? detail.quantity, issueType: values.issueType?.trim() || '', issueCause: values.issueCause?.trim() || '', repairable: Boolean(values.repairable), needsRework: Boolean(values.needsRework), needsReplenishment: Boolean(values.needsReplenishment), involvesTechnicalChange: Boolean(values.involvesTechnicalChange), handlingMethod: values.handlingMethod ?? 'repair', inspector: values.inspector?.trim() || operator, inspectedAt: values.inspectedAt?.format('YYYY-MM-DD HH:mm') ?? '', description: values.description?.trim() || '', attachments: [] })
        case 'complete': return completeAfterSales(detail.id, { result: values.result?.trim() || '', completedAt: values.completedAt?.format('YYYY-MM-DD HH:mm') ?? '', operator, remark: values.remark?.trim() })
        case 'cancel': return cancelAfterSales(detail.id, { reason: values.reason?.trim() || '', operator, operatedAt: values.completedAt?.format('YYYY-MM-DD HH:mm') ?? '', remark: values.remark?.trim() })
        case 'exception': return createAfterSalesException(detail.id, { type: values.exceptionType || '其他', relatedBusiness: values.relatedBusiness || afterSalesStageLabels[detail.currentStage], description: values.description?.trim() || '', occurredAt: values.completedAt?.format('YYYY-MM-DD HH:mm') ?? '', owner: values.owner?.trim() || detail.owner, status: 'processing' })
        case 'resolveException': return createAfterSalesException(detail.id, { type: detail.exceptions[0]?.type || '其他', relatedBusiness: detail.exceptions[0]?.relatedBusiness || afterSalesStageLabels[detail.currentStage], description: detail.exceptions[0]?.description || '异常处理', occurredAt: detail.exceptions[0]?.occurredAt || detail.updatedAt, owner: values.owner?.trim() || detail.owner, status: 'completed', result: values.result?.trim(), completedAt: values.completedAt?.format('YYYY-MM-DD HH:mm') })
      }
    },
    onSuccess: async (_, variables) => {
      const successMap: Partial<Record<AfterSalesAction, string>> = {
        approve: '审批已通过并进入技术准备', reject: '审批已驳回', receive: '退回收货已确认', inspect: '检测结果已登记',
        complete: '售后任务已完成', cancel: '售后任务已取消', exception: '售后异常已登记', resolveException: '异常处理已完成',
      }
      message.success(successMap[variables.action] ?? '操作成功')
      setActionTarget(null)
      actionForm.resetFields()
      await refreshAll()
    },
    onError: (error) => message.error(getErrorMessage(error, '操作失败')),
  })

  const selectStat = (status: AfterSalesStatus): void => {
    if (filters.status === status) {
      resetFilters()
      return
    }
    filterForm.resetFields()
    setFilters({ status, page: 1, pageSize })
  }

  const submitFilters = (values: FilterValues): void => {
    setFilters((current) => ({ keyword: values.keyword?.trim() || undefined, status: current.status, startDate: values.dateRange?.[0]?.format('YYYY-MM-DD'), endDate: values.dateRange?.[1]?.format('YYYY-MM-DD'), page: 1, pageSize }))
  }

  const resetFilters = (): void => { filterForm.resetFields(); setFilters({ page: 1, pageSize }) }

  const openAction = (action: AfterSalesAction, detail: AfterSalesDetail): void => {
    const directActions: AfterSalesAction[] = ['approve']
    if (directActions.includes(action)) {
      modal.confirm({
        title: '确认审批通过？',
        content: '审批通过后将自动创建独立售后技术准备任务，完成技术确认后再进入领料、生产 / 成品维修、入库和发货。',
        okText: '确认', cancelText: '取消',
        onOk: () => actionMutation.mutateAsync({ action, detail, values: { operator: currentUser } }),
      })
      return
    }
    setActionTarget({ action, detail })
    actionForm.resetFields()
    actionForm.setFieldsValue({
      operator: currentUser, owner: detail.owner, actualQuantity: detail.quantity, inspectedQuantity: detail.quantity, quantity: detail.quantity,
      receiver: `仓库 · ${currentUser}`, inspector: `技术 · ${currentUser}`, shipper: `仓库 · ${currentUser}`,
      receivingCompany: detail.customerName, technicalVersion: detail.technicalVersion, repairable: true,
      needsRework: false, needsReplenishment: false, involvesTechnicalChange: false, handlingMethod: 'repair',
      relatedBusiness: afterSalesStageLabels[detail.currentStage],
    })
  }

  const submitCreate = (values: CreateFormValues): void => {
    createMutation.mutate({ orderId: values.orderId, payload: { type: values.type, quantity: values.quantity, issueType: values.issueType.trim(), issueDescription: values.issueDescription.trim(), customerFeedbackAt: values.customerFeedbackAt.format('YYYY-MM-DD HH:mm'), customerContact: values.customerContact.trim(), contactPhone: values.contactPhone.trim(), attachments: createAttachments, expectedCompletionDate: values.expectedCompletionDate.format('YYYY-MM-DD'), owner: values.owner, applicant: currentUser, remark: values.remark?.trim() || '' } })
  }

  const renderActionFields = () => {
    if (!actionTarget) return null
    const { action, detail } = actionTarget
    if (action === 'reject') return <><Form.Item name="reason" label="驳回原因" rules={[{ required: true, message: '请填写驳回原因' }]}><Input.TextArea rows={3} /></Form.Item><Form.Item name="operator" label="操作人" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item></>
    if (action === 'receive') return <><div className="after-sales-modal-grid"><Form.Item label="申请退修数量"><Input value={detail.quantity} disabled /></Form.Item><Form.Item name="actualQuantity" label="实际退回数量" rules={[{ required: true }]}><InputNumber min={1} max={detail.quantity} /></Form.Item><Form.Item name="receivedAt" label="收货日期" rules={[{ required: true }]}><DatePicker showTime /></Form.Item><Form.Item name="receiver" label="收货人" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="appearanceStatus" label="产品外观状态" rules={[{ required: true }]}><Select options={['完好', '轻微使用痕迹', '外壳划伤', '变形 / 破损'].map((label) => ({ value: label, label }))} /></Form.Item><Form.Item name="packageStatus" label="包装状态" rules={[{ required: true }]}><Select options={['完好', '外箱破损', '无原包装'].map((label) => ({ value: label, label }))} /></Form.Item></div>{actualReturnQuantity !== detail.quantity && <Form.Item name="differenceDescription" label="差异说明" rules={[{ required: true, message: '数量不一致时必须填写差异说明' }]}><Input.TextArea rows={2} /></Form.Item>}<Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item></>
    if (action === 'inspect') return <><div className="after-sales-modal-grid"><Form.Item name="inspectedQuantity" label="检测数量" rules={[{ required: true }]}><InputNumber min={1} max={detail.returnReceipts[0]?.actualQuantity ?? detail.quantity} /></Form.Item><Form.Item name="issueType" label="问题类型" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="inspector" label="检测人" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="inspectedAt" label="检测时间" rules={[{ required: true }]}><DatePicker showTime /></Form.Item><Form.Item name="handlingMethod" label="处理方式" rules={[{ required: true }]}><Select options={[{ value: 'repair', label: '维修' }, { value: 'rework', label: '返工' }, { value: 'replenishment', label: '补货' }, { value: 'scrap', label: '报废' }, { value: 'other', label: '其他' }]} /></Form.Item></div><Form.Item name="issueCause" label="问题原因" rules={[{ required: true }]}><Input.TextArea rows={2} /></Form.Item><div className="after-sales-switch-grid"><Form.Item name="repairable" label="是否可维修" valuePropName="checked"><Switch /></Form.Item><Form.Item name="needsRework" label="是否需要返工" valuePropName="checked"><Switch /></Form.Item><Form.Item name="needsReplenishment" label="是否需要补货" valuePropName="checked"><Switch /></Form.Item><Form.Item name="involvesTechnicalChange" label="是否涉及技术变更" valuePropName="checked"><Switch /></Form.Item></div><Form.Item name="description" label="检测说明" rules={[{ required: true }]}><Input.TextArea rows={3} /></Form.Item></>
    if (action === 'complete') return <><Alert type="success" showIcon message="只关闭当前售后任务，不改变原订单状态和历史记录。" className="after-sales-modal-alert" /><Form.Item name="result" label="处理结果" rules={[{ required: true }]}><Input.TextArea rows={3} /></Form.Item><div className="after-sales-modal-grid"><Form.Item name="completedAt" label="完成时间" rules={[{ required: true }]}><DatePicker showTime /></Form.Item><Form.Item name="operator" label="完成人" rules={[{ required: true }]}><Input /></Form.Item></div><Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item></>
    if (action === 'cancel') return <><Alert type="warning" showIcon message="取消后不删除历史，已经发生实际业务的售后不能取消。" className="after-sales-modal-alert" /><Form.Item name="reason" label="取消原因" rules={[{ required: true }]}><Input.TextArea rows={3} /></Form.Item><div className="after-sales-modal-grid"><Form.Item name="operator" label="操作人" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="completedAt" label="操作时间" rules={[{ required: true }]}><DatePicker showTime /></Form.Item></div><Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item></>
    if (action === 'exception') return <><div className="after-sales-modal-grid"><Form.Item name="exceptionType" label="异常类型" rules={[{ required: true }]}><Select options={['客户退回异常', '检测异常', '技术确认异常', '返工异常', '补货异常', '入库异常', '发货异常', '其他'].map((label) => ({ value: label, label }))} /></Form.Item><Form.Item name="relatedBusiness" label="关联业务" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="owner" label="负责人" rules={[{ required: true }]}><Select options={owners.map((label) => ({ value: label, label }))} /></Form.Item><Form.Item name="completedAt" label="发生时间" rules={[{ required: true }]}><DatePicker showTime /></Form.Item></div><Form.Item name="description" label="异常说明" rules={[{ required: true }]}><Input.TextArea rows={3} /></Form.Item></>
    if (action === 'resolveException') return <><Alert type="warning" showIcon message={detail.exceptions[0]?.description} className="after-sales-modal-alert" /><Form.Item name="result" label="处理结果" rules={[{ required: true }]}><Input.TextArea rows={3} /></Form.Item><div className="after-sales-modal-grid"><Form.Item name="owner" label="负责人" rules={[{ required: true }]}><Select options={owners.map((label) => ({ value: label, label }))} /></Form.Item><Form.Item name="completedAt" label="完成时间" rules={[{ required: true }]}><DatePicker showTime /></Form.Item></div></>
    return null
  }

  const columns: ColumnsType<AfterSalesListItem> = [
    { title: '原合同编号', dataIndex: 'orderNo', key: 'orderNo', width: 165, fixed: 'left', align: 'center', render: (value: string, task) => <div className="after-sales-order-source"><ContractNumberLink contractNo={value} className="after-sales-link" /><span>{task.type === 'repair' ? '售后返修' : '售后补货'}</span></div> },
    { title: '产品', dataIndex: 'productName', key: 'productName', width: 190, render: (value: string) => <div className="after-sales-product-cell"><strong>{value}</strong></div> },
    { title: '售后数量', dataIndex: 'quantity', key: 'quantity', width: 86, align: 'center' },
    { title: '当前状态', dataIndex: 'status', key: 'status', width: 142, align: 'center', render: (value: AfterSalesStatus, task) => { const displayStatus = getDisplayStatus(value); return <button type="button" className={`after-sales-status-button after-sales-status-card status-${displayStatus}`} onClick={() => setDrawerId(task.id)}><strong>{displayStatusLabels[displayStatus]}</strong><span>更新时间 {task.updatedAt.slice(5)}</span></button> } },
    { title: '当前处理环节', dataIndex: 'currentStage', key: 'currentStage', width: 160, align: 'center', render: (value: AfterSalesStage) => <span className="after-sales-stage-cell">{afterSalesStageLabels[value]}</span> },
    { title: '操作', key: 'actions', width: 120, fixed: 'right', align: 'center', render: (_, task) => task.status === 'pending_approval' ? <Button type="primary" size="small" icon={<AuditOutlined />} onClick={() => setDrawerId(task.id)}>管理员审批</Button> : <Button type="link" size="small" onClick={() => setDrawerId(task.id)}>查看详情</Button> },
  ]

  return (
    <div className="after-sales-page">
      <div className="after-sales-page-heading"><div><Typography.Title level={3}>售后服务</Typography.Title><Typography.Paragraph>统一管理订单返修、补货及售后处理进度</Typography.Paragraph></div><Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>新建售后</Button></div>

      <div className="after-sales-stat-grid">{statCards.map((card) => <Card key={card.key} variant="borderless" className={`after-sales-stat-card stat-${card.key} ${filters.status === card.status ? 'is-active' : ''}`} onClick={() => selectStat(card.status)}><span className="after-sales-stat-icon">{card.icon}</span><Statistic title={card.label} value={summaryQuery.data?.[card.key] ?? 0} loading={summaryQuery.isLoading} /></Card>)}</div>

      <Card className="after-sales-workspace-card" variant="borderless">
        <Form<FilterValues> form={filterForm} className="after-sales-filter-form" onFinish={submitFilters}>
          <Form.Item name="keyword"><Input allowClear prefix={<SearchOutlined />} placeholder="搜索合同编号 / 产品" /></Form.Item>
          <Form.Item name="dateRange"><DatePicker.RangePicker placeholder={['创建开始', '创建结束']} /></Form.Item>
          <div className="after-sales-filter-actions"><Button type="primary" htmlType="submit" icon={<SearchOutlined />}>查询</Button><Button onClick={resetFilters}>重置</Button></div>
        </Form>
      </Card>

      <Card className="after-sales-table-card" variant="borderless">
        <div className="after-sales-table-heading"><div><Typography.Title level={4}>售后任务</Typography.Title><Typography.Text type="secondary">每行代表一个独立售后任务，原订单历史不受影响</Typography.Text></div><div className="after-sales-table-count"><ClockCircleOutlined /><span>共 {listQuery.data?.total ?? 0} 个任务</span></div></div>
        <Table<AfterSalesListItem> rowKey="id" columns={columns} dataSource={listQuery.data?.items ?? []} loading={listQuery.isLoading} scroll={{ x: 863 }} className="after-sales-table" locale={{ emptyText: '暂无符合条件的售后任务' }} pagination={{ current: filters.page, pageSize: filters.pageSize, total: listQuery.data?.total ?? 0, showSizeChanger: false, hideOnSinglePage: true, showTotal: (total) => `共 ${total} 条`, onChange: (page) => setFilters((current) => ({ ...current, page })) }} />
      </Card>

      <AfterSalesDrawer open={Boolean(drawerId)} afterSalesId={drawerId} onClose={() => setDrawerId(null)} onAction={openAction} />

      <Modal open={createOpen} title="新建售后" width={760} okText="提交申请" cancelText="取消" confirmLoading={createMutation.isPending} onCancel={() => { setCreateOpen(false); createForm.resetFields(); setCreateAttachments([]) }} onOk={() => createForm.submit()} destroyOnHidden>
        <Form<CreateFormValues> form={createForm} layout="vertical" onFinish={submitCreate} className="after-sales-create-form">
          <div className="after-sales-modal-grid"><Form.Item name="orderId" label="原订单" rules={[{ required: true, message: '请选择原订单' }]}><Select showSearch optionFilterProp="label" placeholder="选择原订单" options={(ordersQuery.data?.items ?? []).map((item) => ({ value: item.id, label: `${item.orderNo} · ${item.customerName} · ${item.productName}` }))} /></Form.Item><Form.Item name="type" label="售后类型" rules={[{ required: true }]}><Select options={[{ value: 'repair', label: '返修' }, { value: 'replenishment', label: '补货' }]} /></Form.Item></div>
          {selectedOrder && <Descriptions className="after-sales-order-snapshot" size="small" column={4} colon={false}><Descriptions.Item label="客户">{selectedOrder.customerName}</Descriptions.Item><Descriptions.Item label="产品">{selectedOrder.productName}</Descriptions.Item><Descriptions.Item label="执行数量">{selectedOrder.executionQuantity}</Descriptions.Item><Descriptions.Item label="当前技术版本">{selectedOrder.id === 'O001' ? 'V2' : 'V1'}</Descriptions.Item></Descriptions>}
          <div className="after-sales-modal-grid"><Form.Item name="quantity" label="售后数量" rules={[{ required: true }]}><InputNumber min={1} max={selectedOrder?.executionQuantity} /></Form.Item><Form.Item name="issueType" label="问题类型" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="customerFeedbackAt" label="客户反馈时间" rules={[{ required: true }]}><DatePicker showTime /></Form.Item><Form.Item name="expectedCompletionDate" label="预计完成日期" rules={[{ required: true }]}><DatePicker /></Form.Item><Form.Item name="customerContact" label="客户联系人" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="contactPhone" label="联系电话" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="owner" label="负责人" rules={[{ required: true }]}><Select options={owners.map((label) => ({ value: label, label }))} /></Form.Item></div>
          <Form.Item name="issueDescription" label="问题描述" rules={[{ required: true }]}><Input.TextArea rows={3} /></Form.Item>
          <Form.Item label="图片 / 文件附件"><Upload beforeUpload={(file) => { setCreateAttachments((current) => [...current, file.name]); return false }} onRemove={(file) => { setCreateAttachments((current) => current.filter((item) => item !== file.name)); return true }}><Button>选择附件</Button></Upload></Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      <Modal open={Boolean(actionTarget)} title={actionTarget ? actionTitles[actionTarget.action] : ''} width={actionTarget?.action === 'inspect' ? 720 : 620} okText="确认" cancelText="取消" confirmLoading={actionMutation.isPending} onCancel={() => { setActionTarget(null); actionForm.resetFields() }} onOk={() => actionForm.submit()} destroyOnHidden>
        <Form<ActionFormValues> form={actionForm} layout="vertical" onFinish={(values) => { if (actionTarget) actionMutation.mutate({ action: actionTarget.action, detail: actionTarget.detail, values }) }}>{renderActionFields()}</Form>
      </Modal>
    </div>
  )
}

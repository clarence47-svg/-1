import {
  AuditOutlined,
  CheckCircleOutlined,
  FileSearchOutlined,
  InboxOutlined,
  SearchOutlined,
  SendOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { App, Button, Card, DatePicker, Descriptions, Form, Input, InputNumber, Modal, Select, Statistic, Table, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useState } from 'react'
import {
  approveShippingApplication,
  cancelShippingApplication,
  confirmShipment,
  createShippingApplication,
  createShippingException,
  getShippingOrderDetail,
  getShippingOrders,
  rejectShippingApplication,
} from '../../api/shipping'
import { BusinessStatus } from '../../components/BusinessStatus'
import { ContractNumberLink } from '../../components/contracts/ContractDetailDrawer'
import { ShippingManagementDrawer } from '../../components/shipping/ShippingManagementDrawer'
import { ShippingStatusCell } from '../../components/shipping/ShippingStatusCell'
import type {
  ShippingApplication,
  ShippingDrawerSection,
  ShippingExceptionStatus,
  ShippingExceptionType,
  ShippingOrderListItem,
  ShippingOrdersQueryParams,
  ShippingStatus,
} from '../../types/shipping'
import { getAuthUser } from '../../utils/auth'
import { getErrorMessage } from '../../utils/error'
import './Shipping.css'

interface DateInputValue {
  format: (template: string) => string
}

interface FilterValues {
  keyword?: string
  dateRange?: [DateInputValue | null, DateInputValue | null]
}

interface ApplyFormValues {
  requestedQuantity: number
  receivingCompany: string
  consignee: string
  phone: string
  address: string
  expectedShippingDate: DateInputValue
  logisticsMethod: string
  remark?: string
}

interface RejectFormValues {
  reason: string
  remark?: string
}

interface ShipFormValues {
  actualQuantity: number
  shippedAt: DateInputValue
  logisticsCompany: string
  logisticsNo: string
  transportMethod: string
  shipper: string
  differenceReason?: string
  remark?: string
}

interface CancelFormValues {
  reason: string
  operator: string
  operatedAt: string
  remark?: string
}

interface ExceptionFormValues {
  type: ShippingExceptionType
  description: string
  occurredAt: string
  owner: string
  status: ShippingExceptionStatus
  result?: string
  completedAt?: string
  remark?: string
}

type SummaryCardKey = 'available' | 'pendingApproval' | 'pendingShipmentGroup' | 'exception' | 'shipped'

const pageSize = 8

const summaryItems: Array<{ key: SummaryCardKey; label: string; description: string; icon: React.ReactNode }> = [
  { key: 'available', label: '可发货', description: '已有成品库存且未被占用', icon: <InboxOutlined /> },
  { key: 'pendingApproval', label: '待审批', description: '仓库已提交出货申请', icon: <AuditOutlined /> },
  { key: 'pendingShipmentGroup', label: '待发货', description: '包含待发货与部分发货订单', icon: <SendOutlined /> },
  { key: 'exception', label: '发货异常', description: '存在数量、产品或物流异常', icon: <WarningOutlined /> },
  { key: 'shipped', label: '已发货', description: '累计发货已达到执行数量', icon: <CheckCircleOutlined /> },
]

const exceptionTypeLabels: Record<ShippingExceptionType, string> = {
  quantity: '发货数量异常',
  product: '产品异常',
  logistics: '物流异常',
  address: '地址异常',
  other: '其他',
}

const exceptionStatusLabels: Record<ShippingExceptionStatus, string> = {
  pending: '待处理',
  processing: '处理中',
  completed: '已完成',
}

const currentDateTime = (): string => {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export const ShippingPage = () => {
  const { message, modal } = App.useApp()
  const queryClient = useQueryClient()
  const currentUserName = getAuthUser()?.name ?? '系统管理员'
  const [filterForm] = Form.useForm<FilterValues>()
  const [applyForm] = Form.useForm<ApplyFormValues>()
  const [rejectForm] = Form.useForm<RejectFormValues>()
  const [shipForm] = Form.useForm<ShipFormValues>()
  const [cancelForm] = Form.useForm<CancelFormValues>()
  const [exceptionForm] = Form.useForm<ExceptionFormValues>()
  const [filters, setFilters] = useState<ShippingOrdersQueryParams>({ category: 'available', page: 1, pageSize })
  const [activeSummary, setActiveSummary] = useState<SummaryCardKey>('available')
  const [drawerState, setDrawerState] = useState<{ orderId: string; section: ShippingDrawerSection } | null>(null)
  const [applyOrder, setApplyOrder] = useState<ShippingOrderListItem | null>(null)
  const [rejectApplication, setRejectApplication] = useState<ShippingApplication | null>(null)
  const [shipApplication, setShipApplication] = useState<ShippingApplication | null>(null)
  const [directShipOrder, setDirectShipOrder] = useState<ShippingOrderListItem | null>(null)
  const [cancelApplication, setCancelApplication] = useState<ShippingApplication | null>(null)
  const [exceptionTarget, setExceptionTarget] = useState<{ orderId: string; shipmentRecordId?: string } | null>(null)
  const actualShippingQuantity = Form.useWatch('actualQuantity', shipForm)
  const exceptionStatus = Form.useWatch('status', exceptionForm)

  const ordersQuery = useQuery({
    queryKey: ['shipping', 'orders', filters],
    queryFn: () => getShippingOrders(filters),
  })

  useEffect(() => {
    if (ordersQuery.isError) message.error(getErrorMessage(ordersQuery.error, '发货订单加载失败'))
  }, [message, ordersQuery.error, ordersQuery.isError])

  const invalidateShipping = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['shipping'] }),
      queryClient.invalidateQueries({ queryKey: ['warehouse'] }),
    ])
  }

  const applyMutation = useMutation({
    mutationFn: ({ orderId, values }: { orderId: string; values: ApplyFormValues }) => createShippingApplication(orderId, {
      requestedQuantity: values.requestedQuantity,
      receivingCompany: values.receivingCompany.trim(),
      consignee: values.consignee.trim(),
      phone: values.phone.trim(),
      address: values.address.trim(),
      expectedShippingDate: values.expectedShippingDate.format('YYYY-MM-DD'),
      logisticsMethod: values.logisticsMethod,
      remark: values.remark?.trim() || '',
      applicant: `仓库 · ${currentUserName}`,
    }),
    onSuccess: async () => { message.success('出货申请已提交，等待管理员审批'); setApplyOrder(null); applyForm.resetFields(); await invalidateShipping() },
    onError: (error) => message.error(getErrorMessage(error, '出货申请提交失败')),
  })

  const approveMutation = useMutation({
    mutationFn: (application: ShippingApplication) => approveShippingApplication(application.id, { approver: `管理员 · ${currentUserName}` }),
    onSuccess: async () => { message.success('审批已通过，批准数量已计入占用库存'); await invalidateShipping() },
    onError: (error) => message.error(getErrorMessage(error, '审批通过失败')),
  })

  const rejectMutation = useMutation({
    mutationFn: ({ application, values }: { application: ShippingApplication; values: RejectFormValues }) => rejectShippingApplication(application.id, {
      reason: values.reason.trim(),
      remark: values.remark?.trim() || '',
      operator: `管理员 · ${currentUserName}`,
    }),
    onSuccess: async () => { message.success('出货申请已驳回并记录原因'); setRejectApplication(null); rejectForm.resetFields(); await invalidateShipping() },
    onError: (error) => message.error(getErrorMessage(error, '审批驳回失败')),
  })

  const shipMutation = useMutation({
    mutationFn: ({ application, values }: { application: ShippingApplication; values: ShipFormValues }) => confirmShipment(application.id, {
      actualQuantity: values.actualQuantity,
      shippedAt: values.shippedAt.format('YYYY-MM-DD HH:mm'),
      logisticsCompany: values.logisticsCompany.trim(),
      logisticsNo: values.logisticsNo.trim(),
      transportMethod: values.transportMethod,
      shipper: values.shipper.trim(),
      differenceReason: values.differenceReason?.trim() || undefined,
      remark: values.remark?.trim() || '',
    }),
    onSuccess: async () => { message.success('发货已确认，系统已自动判断为部分发货或已发货'); setShipApplication(null); setDirectShipOrder(null); shipForm.resetFields(); await invalidateShipping() },
    onError: (error) => message.error(getErrorMessage(error, '确认发货失败')),
  })

  const directShipMutation = useMutation({
    mutationFn: async ({ order, values }: { order: ShippingOrderListItem; values: ShipFormValues }) => {
      const application = await createShippingApplication(order.id, {
        requestedQuantity: values.actualQuantity,
        receivingCompany: order.customerName,
        consignee: '客户收货人',
        phone: '-',
        address: '客户约定收货地址',
        expectedShippingDate: values.shippedAt.format('YYYY-MM-DD'),
        logisticsMethod: values.transportMethod,
        remark: values.remark?.trim() || '',
        applicant: `仓库 · ${currentUserName}`,
      })
      const approvedApplication = await approveShippingApplication(application.id, {
        approver: `管理员 · ${currentUserName}`,
        remark: '由待发货页面直接发货并自动审批',
      })
      return confirmShipment(approvedApplication.id, {
        actualQuantity: values.actualQuantity,
        shippedAt: values.shippedAt.format('YYYY-MM-DD HH:mm'),
        logisticsCompany: values.logisticsCompany.trim(),
        logisticsNo: values.logisticsNo.trim(),
        transportMethod: values.transportMethod,
        shipper: values.shipper.trim(),
        remark: values.remark?.trim() || '',
      })
    },
    onSuccess: async () => { message.success('发货已确认，系统已自动判断为部分发货或已发货'); setDirectShipOrder(null); shipForm.resetFields(); await invalidateShipping() },
    onError: (error) => message.error(getErrorMessage(error, '确认发货失败')),
  })

  const cancelMutation = useMutation({
    mutationFn: ({ application, values }: { application: ShippingApplication; values: CancelFormValues }) => cancelShippingApplication(application.id, {
      reason: values.reason.trim(),
      operator: values.operator.trim(),
      operatedAt: values.operatedAt,
      remark: values.remark?.trim() || '',
    }),
    onSuccess: async () => { message.success('出货申请已撤回，相关占用库存已释放'); setCancelApplication(null); cancelForm.resetFields(); await invalidateShipping() },
    onError: (error) => message.error(getErrorMessage(error, '撤回申请失败')),
  })

  const exceptionMutation = useMutation({
    mutationFn: ({ target, values }: { target: { orderId: string; shipmentRecordId?: string }; values: ExceptionFormValues }) => createShippingException(target.orderId, {
      shipmentRecordId: target.shipmentRecordId,
      type: values.type,
      description: values.description.trim(),
      occurredAt: values.occurredAt,
      owner: values.owner.trim(),
      status: values.status,
      result: values.result?.trim() || undefined,
      completedAt: values.completedAt || undefined,
      remark: values.remark?.trim() || '',
    }),
    onSuccess: async () => { message.success('发货异常已记录'); setExceptionTarget(null); exceptionForm.resetFields(); await invalidateShipping() },
    onError: (error) => message.error(getErrorMessage(error, '发货异常记录失败')),
  })

  const openApply = (order: ShippingOrderListItem): void => {
    setApplyOrder(order)
    applyForm.resetFields()
    applyForm.setFieldsValue({ logisticsMethod: '公路运输' })
  }

  const openReject = (application: ShippingApplication): void => {
    setRejectApplication(application)
    rejectForm.resetFields()
  }

  const openShip = (application: ShippingApplication): void => {
    setDirectShipOrder(null)
    setShipApplication(application)
    shipForm.resetFields()
    shipForm.setFieldsValue({
      actualQuantity: application.approvedQuantity ?? application.requestedQuantity,
      transportMethod: application.logisticsMethod,
      shipper: currentUserName,
    })
  }

  const openDirectShip = (order: ShippingOrderListItem): void => {
    setShipApplication(null)
    setDirectShipOrder(order)
    shipForm.resetFields()
    shipForm.setFieldsValue({
      actualQuantity: Math.min(order.availableQuantity, Math.max(1, order.executionQuantity - order.shippedQuantity)),
      transportMethod: '公路运输',
      shipper: currentUserName,
    })
  }

  const openCancel = (application: ShippingApplication): void => {
    setCancelApplication(application)
    cancelForm.resetFields()
    cancelForm.setFieldsValue({ operator: currentUserName, operatedAt: currentDateTime() })
  }

  const openException = (orderId: string, shipmentRecordId?: string): void => {
    setExceptionTarget({ orderId, shipmentRecordId })
    exceptionForm.resetFields()
    exceptionForm.setFieldsValue({ type: 'other', occurredAt: currentDateTime(), owner: currentUserName, status: 'pending' })
  }

  const approveApplication = (application: ShippingApplication): void => {
    modal.confirm({
      title: '确认审批通过？',
      content: `${application.applicationNo} · 批准 ${application.requestedQuantity} 件，通过后将立即占用对应成品库存。`,
      okText: '确认通过',
      cancelText: '取消',
      onOk: () => approveMutation.mutateAsync(application),
    })
  }

  const loadApplication = async (
    order: ShippingOrderListItem,
    status: ShippingApplication['status'],
    callback: (application: ShippingApplication) => void,
  ): Promise<void> => {
    try {
      const detail = await getShippingOrderDetail(order.id)
      const application = detail.applications.find((item) => item.status === status)
      if (!application) {
        message.warning('当前没有可执行该操作的出货申请')
        return
      }
      callback(application)
    } catch (error) {
      message.error(getErrorMessage(error, '出货申请加载失败'))
    }
  }

  const selectSummary = (key: SummaryCardKey): void => {
    setActiveSummary(key)
    setFilters((current) => ({ ...current, category: key, page: 1 }))
  }

  const submitFilters = (values: FilterValues): void => {
    setFilters((current) => ({
      ...current,
      keyword: values.keyword?.trim() || undefined,
      startDate: values.dateRange?.[0]?.format('YYYY-MM-DD'),
      endDate: values.dateRange?.[1]?.format('YYYY-MM-DD'),
      page: 1,
    }))
  }

  const resetFilters = (): void => {
    filterForm.resetFields()
    setActiveSummary('available')
    setFilters({ category: 'available', page: 1, pageSize })
  }

  const openDrawer = (orderId: string, section: ShippingDrawerSection = 'overview'): void => {
    setDrawerState({ orderId, section })
  }

  const getStatusSection = (status: ShippingStatus): ShippingDrawerSection => {
    if (['pendingApproval', 'pendingShipment', 'approvalRejected', 'cancelled'].includes(status)) return 'applications'
    if (['partial', 'shipped'].includes(status)) return 'shipments'
    if (['shippingException', 'logisticsException'].includes(status)) return 'exceptions'
    return 'overview'
  }

  const openShipmentForOrder = async (order: ShippingOrderListItem): Promise<void> => {
    try {
      const detail = await getShippingOrderDetail(order.id)
      const application = detail.applications.find((item) => item.status === 'pendingShipment')
      if (application) {
        openShip(application)
        return
      }
      if (detail.availableQuantity > 0) {
        openDirectShip(detail)
        return
      }
      message.warning('当前订单没有可发货数量')
    } catch (error) {
      message.error(getErrorMessage(error, '发货信息加载失败'))
    }
  }

  const renderExceptionStatus = (order: ShippingOrderListItem) => {
    const status = order.latestExceptionStatus
    if (!status) return '-'
    return (
      <BusinessStatus
        stage="outbound"
        status={status === 'completed' ? 'completed' : status === 'processing' ? 'partial' : 'overdue'}
        updatedAt={order.updatedAt}
        label={exceptionStatusLabels[status]}
        onClick={() => openDrawer(order.id, 'exceptions')}
      />
    )
  }

  const renderOrderAction = (order: ShippingOrderListItem) => {
    if (activeSummary === 'available') {
      return <Button type="link" size="small" disabled={order.availableQuantity <= 0} onClick={() => openApply(order)}>申请</Button>
    }
    if (activeSummary === 'pendingApproval') {
      return <Button type="link" size="small" danger onClick={() => void loadApplication(order, 'pendingApproval', openCancel)}>撤回</Button>
    }
    if (activeSummary === 'pendingShipmentGroup') {
      return <Button type="link" size="small" onClick={() => void openShipmentForOrder(order)}>发货</Button>
    }
    if (activeSummary === 'exception') {
      return <Button type="link" size="small" onClick={() => openDrawer(order.id, 'exceptions')}>查看异常</Button>
    }
    return <Button type="link" size="small" danger onClick={() => openException(order.id)}>异常</Button>
  }

  const columns: ColumnsType<ShippingOrderListItem> = [
    { title: '合同编号', dataIndex: 'orderNo', key: 'orderNo', width: 160, fixed: 'left', align: 'center', render: (value: string, order) => <div className="shipping-order-source"><ContractNumberLink contractNo={value} className="shipping-order-link" />{order.sourceLabel && <span>{order.sourceLabel}</span>}</div> },
    { title: activeSummary === 'exception' ? '异常状态' : '发货状态', dataIndex: 'shippingStatus', key: 'shippingStatus', width: 145, fixed: 'left', align: 'center', render: (status: ShippingStatus, order) => activeSummary === 'exception' ? renderExceptionStatus(order) : <ShippingStatusCell status={status} updatedAt={order.updatedAt} onClick={() => openDrawer(order.id, getStatusSection(status))} /> },
    { title: '执行数量', dataIndex: 'executionQuantity', key: 'executionQuantity', width: 88, align: 'center' },
    { title: '已入库', dataIndex: 'inboundQuantity', key: 'inboundQuantity', width: 82, align: 'center' },
    { title: '已发货', dataIndex: 'shippedQuantity', key: 'shippedQuantity', width: 82, align: 'center' },
    { title: '可发货', dataIndex: 'availableQuantity', key: 'availableQuantity', width: 82, align: 'center', render: (value: number) => <span className={value > 0 ? 'shipping-available-value' : ''}>{value}</span> },
    { title: '最近发货时间', dataIndex: 'latestShipmentAt', key: 'latestShipmentAt', width: 125, align: 'center', render: (value: string | null) => value ? value.slice(5, 16) : '-' },
    { title: '负责人', dataIndex: 'owner', key: 'owner', width: 92, align: 'center' },
    { title: '操作', key: 'actions', width: 132, fixed: 'right', align: 'center', render: (_, order) => renderOrderAction(order) },
  ]

  return (
    <div className="shipping-page">
      <div className="shipping-page-heading">
        <Typography.Title level={3}>发货管理</Typography.Title>
        <Typography.Paragraph>统一管理订单出货申请、审批、发货执行及物流记录</Typography.Paragraph>
      </div>

      <div className="shipping-stat-grid">
        {summaryItems.map((item) => (
          <Card key={item.key} className={`shipping-stat-card stat-${item.key} ${activeSummary === item.key ? 'is-active' : ''}`} onClick={() => selectSummary(item.key)}>
            <div className="shipping-stat-icon">{item.icon}</div>
            <div><Statistic title={item.label} value={ordersQuery.data?.summary[item.key] ?? 0} /><Typography.Text>{item.description}</Typography.Text></div>
          </Card>
        ))}
      </div>

      <Card className="shipping-filter-card">
        <Form form={filterForm} onFinish={submitFilters} className="shipping-filter-form">
          <Form.Item name="keyword"><Input allowClear prefix={<SearchOutlined />} placeholder="搜索合同编号 / 客户 / 产品" /></Form.Item>
          <Form.Item name="dateRange"><DatePicker.RangePicker placeholder={['更新开始日期', '更新结束日期']} /></Form.Item>
          <div className="shipping-filter-actions"><Button htmlType="submit" type="primary">查询</Button><Button onClick={resetFilters}>重置</Button></div>
        </Form>
      </Card>

      <Card className="shipping-table-card">
        <div className="shipping-table-heading">
          <div><Typography.Title level={4}>订单发货状态</Typography.Title><Typography.Text type="secondary">一行一个订单，点击状态查看审批、批次、物流与异常详情</Typography.Text></div>
          <div className="shipping-order-count"><FileSearchOutlined /><span>共 {ordersQuery.data?.total ?? 0} 个订单</span></div>
        </div>
        <Table<ShippingOrderListItem>
          rowKey="id"
          columns={columns}
          dataSource={ordersQuery.data?.items ?? []}
          loading={ordersQuery.isLoading}
          scroll={{ x: 1000 }}
          className="shipping-status-table"
          locale={{ emptyText: '暂无符合条件的发货订单' }}
          pagination={{
            current: filters.page,
            pageSize: filters.pageSize,
            total: ordersQuery.data?.total ?? 0,
            showSizeChanger: false,
            hideOnSinglePage: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page) => setFilters((current) => ({ ...current, page })),
          }}
        />
      </Card>

      <ShippingManagementDrawer
        orderId={drawerState?.orderId ?? null}
        initialSection={drawerState?.section ?? 'overview'}
        onClose={() => setDrawerState(null)}
        onApply={openApply}
        onApprove={approveApplication}
        onReject={openReject}
        onShip={openShip}
        onCancel={openCancel}
        onReportException={openException}
      />

      <Modal open={Boolean(applyOrder)} title="申请发货" width={720} okText="提交申请" cancelText="取消" confirmLoading={applyMutation.isPending} onCancel={() => setApplyOrder(null)} onOk={() => applyForm.submit()} forceRender destroyOnHidden>
        {applyOrder && <Descriptions size="small" column={4} className="shipping-action-summary"><Descriptions.Item label="合同编号"><div className="shipping-summary-order-source"><ContractNumberLink contractNo={applyOrder.orderNo} />{applyOrder.sourceLabel && <small>{applyOrder.sourceLabel}</small>}</div></Descriptions.Item><Descriptions.Item label="执行数量">{applyOrder.executionQuantity}</Descriptions.Item><Descriptions.Item label="累计入库">{applyOrder.inboundQuantity}</Descriptions.Item><Descriptions.Item label="累计已发货">{applyOrder.shippedQuantity}</Descriptions.Item><Descriptions.Item label="当前已占用">{applyOrder.reservedQuantity}</Descriptions.Item><Descriptions.Item label="当前可发货">{applyOrder.availableQuantity}</Descriptions.Item><Descriptions.Item label="客户" span={2}>{applyOrder.customerName}</Descriptions.Item><Descriptions.Item label="产品" span={4}>{applyOrder.productName}</Descriptions.Item></Descriptions>}
        <Form form={applyForm} layout="vertical" className="shipping-action-form" onFinish={(values) => applyOrder && applyMutation.mutate({ orderId: applyOrder.id, values })}>
          <Form.Item name="requestedQuantity" label="本次申请发货数量" rules={[{ required: true, message: '请输入本次申请数量' }]}><InputNumber min={1} max={applyOrder?.availableQuantity} precision={0} placeholder={`最多 ${applyOrder?.availableQuantity ?? 0}`} /></Form.Item>
          <Form.Item name="receivingCompany" label="收货单位" rules={[{ required: true, message: '请输入收货单位' }]}><Input /></Form.Item>
          <Form.Item name="consignee" label="收货人" rules={[{ required: true, message: '请输入收货人' }]}><Input /></Form.Item>
          <Form.Item name="phone" label="联系电话" rules={[{ required: true, message: '请输入联系电话' }]}><Input /></Form.Item>
          <Form.Item name="expectedShippingDate" label="预计发货日期" rules={[{ required: true, message: '请选择预计发货日期' }]}><DatePicker /></Form.Item>
          <Form.Item name="logisticsMethod" label="物流方式" rules={[{ required: true, message: '请选择物流方式' }]}><Select options={['公路运输', '顺丰重货', '德邦物流', '专车', '客户自提'].map((value) => ({ value, label: value }))} /></Form.Item>
          <Form.Item name="address" label="收货地址" className="is-wide" rules={[{ required: true, message: '请输入收货地址' }]}><Input.TextArea rows={2} /></Form.Item>
          <Form.Item name="remark" label="备注" className="is-wide"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      <Modal open={Boolean(rejectApplication)} title="审批驳回" okText="确认驳回" okButtonProps={{ danger: true }} cancelText="取消" confirmLoading={rejectMutation.isPending} onCancel={() => setRejectApplication(null)} onOk={() => rejectForm.submit()} forceRender destroyOnHidden>
        <Form form={rejectForm} layout="vertical" onFinish={(values) => rejectApplication && rejectMutation.mutate({ application: rejectApplication, values })}>
          <Form.Item name="reason" label="驳回原因" rules={[{ required: true, message: '请填写驳回原因' }]}><Input.TextArea rows={3} /></Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      <Modal open={Boolean(shipApplication || directShipOrder)} title="确认实际发货" width={620} okText="确认发货" cancelText="取消" confirmLoading={shipMutation.isPending || directShipMutation.isPending} onCancel={() => { setShipApplication(null); setDirectShipOrder(null) }} onOk={() => shipForm.submit()} forceRender destroyOnHidden>
        {shipApplication && <Descriptions size="small" column={2} className="shipping-action-summary"><Descriptions.Item label="申请编号">{shipApplication.applicationNo}</Descriptions.Item><Descriptions.Item label="批准数量">{shipApplication.approvedQuantity}</Descriptions.Item><Descriptions.Item label="收货单位" span={2}>{shipApplication.receivingCompany}</Descriptions.Item></Descriptions>}
        {directShipOrder && <Descriptions size="small" column={3} className="shipping-action-summary"><Descriptions.Item label="合同编号"><div className="shipping-summary-order-source"><ContractNumberLink contractNo={directShipOrder.orderNo} />{directShipOrder.sourceLabel && <small>{directShipOrder.sourceLabel}</small>}</div></Descriptions.Item><Descriptions.Item label="累计已发货">{directShipOrder.shippedQuantity}</Descriptions.Item><Descriptions.Item label="当前可发货">{directShipOrder.availableQuantity}</Descriptions.Item></Descriptions>}
        <Form form={shipForm} layout="vertical" className="shipping-action-form" onFinish={(values) => {
          if (shipApplication) shipMutation.mutate({ application: shipApplication, values })
          else if (directShipOrder) directShipMutation.mutate({ order: directShipOrder, values })
        }}>
          <Form.Item name="actualQuantity" label="实际发货数量" rules={[{ required: true, message: '请输入实际发货数量' }]}><InputNumber min={1} max={directShipOrder?.availableQuantity} precision={0} /></Form.Item>
          <Form.Item name="shippedAt" label="发货日期" rules={[{ required: true, message: '请选择发货日期' }]}><DatePicker showTime format="YYYY-MM-DD HH:mm" /></Form.Item>
          <Form.Item name="logisticsCompany" label="物流公司" rules={[{ required: true, message: '请输入物流公司' }]}><Input /></Form.Item>
          <Form.Item name="logisticsNo" label="物流单号" rules={[{ required: true, message: '请输入物流单号' }]}><Input /></Form.Item>
          <Form.Item name="transportMethod" label="运输方式" rules={[{ required: true, message: '请选择运输方式' }]}><Select options={['公路运输', '顺丰重货', '德邦物流', '专车', '客户自提'].map((value) => ({ value, label: value }))} /></Form.Item>
          <Form.Item name="shipper" label="发货人" rules={[{ required: true, message: '请输入发货人' }]}><Input /></Form.Item>
          {shipApplication && actualShippingQuantity !== shipApplication.approvedQuantity && <Form.Item name="differenceReason" label="差异原因" className="is-wide" rules={[{ required: true, message: '请填写数量差异原因' }]}><Input.TextArea rows={2} /></Form.Item>}
          <Form.Item name="remark" label="备注" className="is-wide"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      <Modal open={Boolean(cancelApplication)} title="撤回出货申请" okText="确认撤回" cancelText="返回" confirmLoading={cancelMutation.isPending} onCancel={() => setCancelApplication(null)} onOk={() => cancelForm.submit()} forceRender destroyOnHidden>
        <Form form={cancelForm} layout="vertical" onFinish={(values) => cancelApplication && cancelMutation.mutate({ application: cancelApplication, values })}>
          <Form.Item name="reason" label="撤回原因" rules={[{ required: true, message: '请填写撤回原因' }]}><Input.TextArea rows={3} /></Form.Item>
          <Form.Item name="operator" label="操作人" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="operatedAt" label="操作时间" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      <Modal open={Boolean(exceptionTarget)} title="报告发货异常" width={620} okText="保存异常" cancelText="取消" confirmLoading={exceptionMutation.isPending} onCancel={() => setExceptionTarget(null)} onOk={() => exceptionForm.submit()} forceRender destroyOnHidden>
        <Form form={exceptionForm} layout="vertical" className="shipping-action-form" onFinish={(values) => exceptionTarget && exceptionMutation.mutate({ target: exceptionTarget, values })}>
          <Form.Item name="type" label="异常类型" rules={[{ required: true }]}><Select options={Object.entries(exceptionTypeLabels).map(([value, label]) => ({ value, label }))} /></Form.Item>
          <Form.Item name="status" label="处理状态" rules={[{ required: true }]}><Select options={[{ value: 'pending', label: '待处理' }, { value: 'processing', label: '处理中' }, { value: 'completed', label: '已完成' }]} /></Form.Item>
          <Form.Item name="occurredAt" label="发生时间" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="owner" label="负责人" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="description" label="异常说明" className="is-wide" rules={[{ required: true, message: '请填写异常说明' }]}><Input.TextArea rows={3} /></Form.Item>
          {exceptionStatus === 'completed' && <Form.Item name="completedAt" label="完成时间"><Input placeholder="YYYY-MM-DD HH:mm" /></Form.Item>}
          {exceptionStatus === 'completed' && <Form.Item name="result" label="处理结果" rules={[{ required: true, message: '请填写处理结果' }]}><Input /></Form.Item>}
          <Form.Item name="remark" label="备注" className="is-wide"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

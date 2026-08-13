import {
  CheckCircleFilled,
  ClockCircleOutlined,
  EditOutlined,
  EyeOutlined,
  HistoryOutlined,
  PaperClipOutlined,
  PlusOutlined,
  StopOutlined,
  UploadOutlined,
} from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  App,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Skeleton,
  Space,
  Statistic,
  Table,
  Timeline,
  Typography,
  Upload,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { UploadFile } from 'antd/es/upload/interface'
import { useEffect, useState } from 'react'
import {
  cancelPaymentRecord,
  confirmPaymentRecord,
  createCollectionReminder,
  createPaymentRecord,
  getCollectionReminders,
  getPaymentActivities,
  getPaymentRecords,
  getReceivableDetail,
  updatePaymentRecord,
} from '../../api/receivables'
import { ContractNumberLink } from '../contracts/ContractDetailDrawer'
import type {
  CollectionMethod,
  CreateCollectionReminderPayload,
  CreatePaymentRecordPayload,
  PaymentMethod,
  PaymentRecord,
  PaymentVoucher,
  ReceivablePermissions,
  UpdatePaymentRecordPayload,
} from '../../types/receivables'
import { getErrorMessage } from '../../utils/error'
import {
  collectionMethodLabels,
  dueStatusLabels,
  formatCurrency,
  invoiceStatusLabels,
  paymentMethodLabels,
  paymentStatusLabels,
} from '../../utils/receivables'
import { DueStatusTag, PaymentRecordStatusTag, PaymentStatusTag } from './ReceivableStatus'
import './ReceivableDrawer.css'

interface ReceivableDrawerProps {
  orderId: string | null
  onClose: () => void
}

interface PaymentFormValues {
  amount: number
  paymentDate: string
  payerName: string
  paymentMethod: PaymentMethod
  transactionNo: string
  receivingAccount: string
  operator: string
  remark: string
}

interface ReminderFormValues {
  method: CollectionMethod
  contactName: string
  contactedAt: string
  content: string
  customerFeedback: string
  nextFollowUpDate?: string
  operator: string
  remark: string
}

type PaymentModalMode = 'create' | 'edit' | null

type SavePaymentVariables =
  | { mode: 'create'; payload: CreatePaymentRecordPayload }
  | { mode: 'edit'; recordId: string; payload: UpdatePaymentRecordPayload }

const permissions: ReceivablePermissions = {
  canCreatePayment: true,
  canConfirmPayment: true,
  canEditPendingPayment: true,
  canCancelPendingPayment: true,
  canCreateCollectionReminder: true,
  canViewPaymentVoucher: true,
}

const currentDateValue = (): string => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const currentDateTimeValue = (): string => {
  const now = new Date()
  const hours = String(now.getHours()).padStart(2, '0')
  const minutes = String(now.getMinutes()).padStart(2, '0')
  return `${currentDateValue()}T${hours}:${minutes}`
}

const buildVoucher = (file: UploadFile | undefined): PaymentVoucher | null => file ? {
  uid: file.uid,
  name: file.name,
  size: file.size ?? 0,
  type: file.type ?? 'application/octet-stream',
} : null

export const ReceivableDrawer = ({ orderId, onClose }: ReceivableDrawerProps) => {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const activeOrderId = orderId ?? ''
  const [paymentForm] = Form.useForm<PaymentFormValues>()
  const [reminderForm] = Form.useForm<ReminderFormValues>()
  const [paymentModalMode, setPaymentModalMode] = useState<PaymentModalMode>(null)
  const [editingRecord, setEditingRecord] = useState<PaymentRecord | null>(null)
  const [confirmingRecord, setConfirmingRecord] = useState<PaymentRecord | null>(null)
  const [viewingRecord, setViewingRecord] = useState<PaymentRecord | null>(null)
  const [voucherRecord, setVoucherRecord] = useState<PaymentRecord | null>(null)
  const [reminderModalOpen, setReminderModalOpen] = useState(false)
  const [voucherFiles, setVoucherFiles] = useState<UploadFile[]>([])

  const detailQuery = useQuery({
    queryKey: ['receivables', 'detail', activeOrderId],
    queryFn: () => getReceivableDetail(activeOrderId),
    enabled: Boolean(orderId),
  })
  const paymentRecordsQuery = useQuery({
    queryKey: ['receivables', 'payment-records', activeOrderId],
    queryFn: () => getPaymentRecords(activeOrderId),
    enabled: Boolean(orderId),
  })
  const remindersQuery = useQuery({
    queryKey: ['receivables', 'collection-reminders', activeOrderId],
    queryFn: () => getCollectionReminders(activeOrderId),
    enabled: Boolean(orderId),
  })
  const activitiesQuery = useQuery({
    queryKey: ['receivables', 'activities', activeOrderId],
    queryFn: () => getPaymentActivities(activeOrderId),
    enabled: Boolean(orderId),
  })

  useEffect(() => {
    const failed = detailQuery.isError
      || paymentRecordsQuery.isError
      || remindersQuery.isError
      || activitiesQuery.isError
    if (failed) message.error('收款详情加载失败，请稍后重试')
  }, [
    activitiesQuery.isError,
    detailQuery.isError,
    message,
    paymentRecordsQuery.isError,
    remindersQuery.isError,
  ])

  const refreshReceivableData = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['receivables', 'summary'] }),
      queryClient.invalidateQueries({ queryKey: ['receivables', 'orders'] }),
      queryClient.invalidateQueries({ queryKey: ['receivables', 'detail', activeOrderId] }),
      queryClient.invalidateQueries({ queryKey: ['receivables', 'payment-records', activeOrderId] }),
      queryClient.invalidateQueries({ queryKey: ['receivables', 'collection-reminders', activeOrderId] }),
      queryClient.invalidateQueries({ queryKey: ['receivables', 'activities', activeOrderId] }),
    ])
  }

  const closePaymentModal = (): void => {
    setPaymentModalMode(null)
    setEditingRecord(null)
    setVoucherFiles([])
    paymentForm.resetFields()
  }

  const paymentMutation = useMutation({
    mutationFn: (variables: SavePaymentVariables) => variables.mode === 'create'
      ? createPaymentRecord(activeOrderId, variables.payload)
      : updatePaymentRecord(variables.recordId, variables.payload),
    onSuccess: async (_, variables) => {
      message.success(variables.mode === 'create' ? '收款已登记，等待确认到账' : '待确认收款记录已更新')
      closePaymentModal()
      await refreshReceivableData()
    },
    onError: (error) => message.error(getErrorMessage(error, '收款记录保存失败')),
  })

  const confirmMutation = useMutation({
    mutationFn: confirmPaymentRecord,
    onSuccess: async () => {
      message.success('已确认到账，订单收款数据已更新')
      setConfirmingRecord(null)
      await refreshReceivableData()
    },
    onError: (error) => message.error(getErrorMessage(error, '确认到账失败')),
  })

  const cancelMutation = useMutation({
    mutationFn: cancelPaymentRecord,
    onSuccess: async () => {
      message.success('待确认收款记录已撤销')
      await refreshReceivableData()
    },
    onError: (error) => message.error(getErrorMessage(error, '撤销收款记录失败')),
  })

  const reminderMutation = useMutation({
    mutationFn: (payload: CreateCollectionReminderPayload) =>
      createCollectionReminder(activeOrderId, payload),
    onSuccess: async () => {
      message.success('催款记录已新增')
      setReminderModalOpen(false)
      reminderForm.resetFields()
      await refreshReceivableData()
    },
    onError: (error) => message.error(getErrorMessage(error, '催款记录保存失败')),
  })

  const openCreatePayment = (): void => {
    setEditingRecord(null)
    setVoucherFiles([])
    setPaymentModalMode('create')
    paymentForm.resetFields()
    paymentForm.setFieldsValue({
      paymentDate: currentDateValue(),
      paymentMethod: 'bank_transfer',
      receivingAccount: '中国银行 6216 **** 8801',
      operator: '系统管理员',
      remark: '',
    })
  }

  const openEditPayment = (record: PaymentRecord): void => {
    setEditingRecord(record)
    setPaymentModalMode('edit')
    setVoucherFiles(record.voucher ? [{
      uid: record.voucher.uid,
      name: record.voucher.name,
      size: record.voucher.size,
      type: record.voucher.type,
      status: 'done',
    }] : [])
    paymentForm.setFieldsValue({
      amount: record.amount,
      paymentDate: record.paymentDate,
      payerName: record.payerName,
      paymentMethod: record.paymentMethod,
      transactionNo: record.transactionNo,
      receivingAccount: record.receivingAccount,
      operator: record.operator,
      remark: record.remark,
    })
  }

  const submitPayment = (values: PaymentFormValues): void => {
    const voucher = buildVoucher(voucherFiles[0])
    if (paymentModalMode === 'edit' && editingRecord) {
      paymentMutation.mutate({
        mode: 'edit',
        recordId: editingRecord.id,
        payload: {
          amount: values.amount,
          paymentDate: values.paymentDate,
          paymentMethod: values.paymentMethod,
          transactionNo: values.transactionNo,
          voucher,
          remark: values.remark ?? '',
        },
      })
      return
    }

    paymentMutation.mutate({
      mode: 'create',
      payload: {
        amount: values.amount,
        paymentDate: values.paymentDate,
        payerName: values.payerName,
        paymentMethod: values.paymentMethod,
        transactionNo: values.transactionNo,
        receivingAccount: values.receivingAccount,
        voucher,
        operator: values.operator,
        remark: values.remark ?? '',
      },
    })
  }

  const openReminderModal = (): void => {
    setReminderModalOpen(true)
    reminderForm.resetFields()
    reminderForm.setFieldsValue({
      method: 'phone',
      contactedAt: currentDateTimeValue(),
      operator: '系统管理员',
      remark: '',
    })
  }

  const submitReminder = (values: ReminderFormValues): void => {
    reminderMutation.mutate({
      ...values,
      contactedAt: values.contactedAt.replace('T', ' '),
      nextFollowUpDate: values.nextFollowUpDate || null,
      remark: values.remark ?? '',
    })
  }

  const paymentColumns: ColumnsType<PaymentRecord> = [
    { title: '收款编号', dataIndex: 'paymentNo', key: 'paymentNo', width: 92 },
    {
      title: '金额', dataIndex: 'amount', key: 'amount', width: 118, align: 'right',
      render: (amount: number) => <strong className="drawer-payment-amount">{formatCurrency(amount)}</strong>,
    },
    { title: '付款日期', dataIndex: 'paymentDate', key: 'paymentDate', width: 100, align: 'center' },
    {
      title: '付款方式', dataIndex: 'paymentMethod', key: 'paymentMethod', width: 94, align: 'center',
      render: (method: PaymentMethod) => paymentMethodLabels[method],
    },
    { title: '交易号', dataIndex: 'transactionNo', key: 'transactionNo', width: 136, ellipsis: true },
    {
      title: '凭证', key: 'voucher', width: 112, ellipsis: true,
      render: (_, record) => record.voucher && permissions.canViewPaymentVoucher ? (
        <Button type="link" size="small" icon={<PaperClipOutlined />} onClick={() => setVoucherRecord(record)}>
          {record.voucher.name}
        </Button>
      ) : '-',
    },
    { title: '经办人', dataIndex: 'operator', key: 'operator', width: 82, align: 'center' },
    {
      title: '状态', dataIndex: 'status', key: 'status', width: 82, align: 'center',
      render: (status: PaymentRecord['status']) => <PaymentRecordStatusTag status={status} />,
    },
    {
      title: '操作', key: 'action', width: 180, fixed: 'right',
      render: (_, record) => record.status === 'pending' ? (
        <Space size={0}>
          {permissions.canConfirmPayment && (
            <Button type="link" size="small" onClick={() => setConfirmingRecord(record)}>确认到账</Button>
          )}
          {permissions.canEditPendingPayment && (
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEditPayment(record)}>编辑</Button>
          )}
          {permissions.canCancelPendingPayment && (
            <Popconfirm
              title="确认撤销该收款记录？"
              description="撤销后记录仍会保留，但不再允许确认到账。"
              okText="确认撤销"
              cancelText="取消"
              onConfirm={() => cancelMutation.mutate(record.id)}
            >
              <Button type="link" danger size="small" icon={<StopOutlined />}>撤销</Button>
            </Popconfirm>
          )}
        </Space>
      ) : (
        <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => setViewingRecord(record)}>查看</Button>
      ),
    },
  ]

  const detail = detailQuery.data
  const isLoading = detailQuery.isLoading
    || paymentRecordsQuery.isLoading
    || remindersQuery.isLoading
    || activitiesQuery.isLoading
  const canCreateReminder = Boolean(detail && detail.paymentStatus !== 'paid')
  const closeConditionMet = detail?.paymentStatus === 'paid' && detail.invoiceStatus === 'invoiced'

  return (
    <>
      <Drawer
        open={Boolean(orderId)}
        size={1040}
        title={detail ? <span><ContractNumberLink contractNo={detail.orderNo} /><span> · 收款详情</span></span> : '收款详情'}
        onClose={onClose}
        className="receivable-management-drawer"
        destroyOnHidden
        footer={detail ? (
          <div className="receivable-drawer-footer">
            <Typography.Text type="secondary">
              待确认金额不计入累计已收，确认后自动刷新全部数据
            </Typography.Text>
            <Space>
              {permissions.canCreateCollectionReminder && canCreateReminder && (
                <Button icon={<ClockCircleOutlined />} onClick={openReminderModal}>新增催款记录</Button>
              )}
              {permissions.canCreatePayment && (
                <Button type="primary" icon={<PlusOutlined />} onClick={openCreatePayment}>登记收款</Button>
              )}
              <Button onClick={onClose}>关闭</Button>
            </Space>
          </div>
        ) : null}
      >
        {isLoading || !detail ? (
          <div className="receivable-drawer-loading"><Skeleton active /><Skeleton active /><Skeleton active /></div>
        ) : (
          <div className="receivable-drawer-content">
            {detail.dueStatus === 'overdue' && (
              <Alert
                showIcon
                type="error"
                message={`当前订单已逾期 ${detail.dueDayCount} 天`}
                description={`剩余未收 ${formatCurrency(detail.outstandingAmount)}，请持续跟进客户付款计划。`}
              />
            )}

            <Card className="receivable-overview-card" variant="borderless" title="1. 应收概览">
              <div className="receivable-overview-top">
                <div>
                  <Typography.Title level={4}>{detail.customerName}</Typography.Title>
                  <Typography.Text type="secondary">{detail.productName}</Typography.Text>
                </div>
                <Space>
                  <PaymentStatusTag status={detail.paymentStatus} />
                  <DueStatusTag status={detail.dueStatus} dayCount={detail.dueDayCount} />
                </Space>
              </div>
              <Descriptions column={5} size="small" colon={false}>
                <Descriptions.Item label="产品">{detail.productName}</Descriptions.Item>
                <Descriptions.Item label="订单金额">{formatCurrency(detail.orderAmount)}</Descriptions.Item>
                <Descriptions.Item label="应收金额">{formatCurrency(detail.receivableAmount)}</Descriptions.Item>
                <Descriptions.Item label="当前到期">第 {detail.dueDateSequence} 次 · {detail.dueDate}</Descriptions.Item>
                <Descriptions.Item label="财务负责人">{detail.financeOwner}</Descriptions.Item>
              </Descriptions>
              <div className="receivable-amount-summary">
                <Statistic title="应收金额" value={detail.receivableAmount} formatter={() => formatCurrency(detail.receivableAmount)} />
                <Statistic title="已确认收款" value={detail.receivedAmount} formatter={() => formatCurrency(detail.receivedAmount)} />
                <Statistic title="待确认收款" value={detail.pendingAmount} formatter={() => formatCurrency(detail.pendingAmount)} />
                <Statistic title="剩余未收" value={detail.outstandingAmount} formatter={() => formatCurrency(detail.outstandingAmount)} />
              </div>
            </Card>

            <Card className="receivable-section-card receivable-due-detail-card" variant="borderless" title="2. 到期与交付">
              <div className="receivable-due-detail-summary">
                <div className={`receivable-due-detail-status due-${detail.dueStatus}`}>
                  <span>当前到期状态</span>
                  <strong>{dueStatusLabels[detail.dueStatus]}</strong>
                  <small>{detail.paymentStatus === 'paid' ? '已完成收款' : detail.dueStatus === 'overdue' ? `已逾期 ${detail.dueDayCount} 天` : detail.dueDayCount === 0 ? '今天到期' : `还有 ${detail.dueDayCount} 天到期`}</small>
                </div>
                <div className="receivable-due-detail-metric">
                  <span>当前到期日期</span>
                  <strong>{detail.dueDate}</strong>
                  <small>第 {detail.dueDateSequence} 次到期日期</small>
                </div>
                <div className="receivable-due-detail-metric">
                  <span>发货状态</span>
                  <strong>{detail.shippingStatusLabel}</strong>
                  <small>{detail.shippingBatchCount ? `已发 ${detail.shippedBatchCount} / 共 ${detail.shippingBatchCount} 批` : '暂无有效发货批次'}</small>
                </div>
              </div>

              <div className="receivable-due-detail-grid">
                <section>
                  <Typography.Title level={5}>到期日期记录</Typography.Title>
                  <Timeline
                    className="receivable-due-history"
                    items={detail.dueDateHistory.map((revision) => ({
                      color: revision.source === 'after_sales' ? 'orange' : 'blue',
                      children: (
                        <div className="receivable-due-history-item">
                          <div>
                            <strong>第 {revision.sequence} 次到期日期</strong>
                            <time>{revision.date}</time>
                          </div>
                          <span>{revision.reason}{revision.sourceNo ? ` · ${revision.sourceNo}` : ''}</span>
                        </div>
                      ),
                    }))}
                  />
                </section>
                <section>
                  <Typography.Title level={5}>关联售后</Typography.Title>
                  {detail.linkedAfterSales.length ? (
                    <div className="receivable-linked-after-sales">
                      {detail.linkedAfterSales.map((afterSales) => (
                        <div key={afterSales.afterSalesNo}>
                          <div>
                            <strong>{afterSales.afterSalesNo}</strong>
                            <span>{afterSales.typeLabel} · {afterSales.statusLabel}</span>
                          </div>
                          <p>{afterSales.issueDescription}</p>
                          <small>下次交付 {afterSales.nextDeliveryDate} · {afterSales.extendsDueDate ? '已自动顺延收款到期日' : '未晚于当前到期日'}</small>
                        </div>
                      ))}
                    </div>
                  ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无进行中的售后" />}
                </section>
              </div>
            </Card>

            <Card
              className="receivable-section-card"
              variant="borderless"
              title="3. 收款记录"
              extra={permissions.canCreatePayment ? (
                <Button size="small" type="primary" icon={<PlusOutlined />} onClick={openCreatePayment}>登记收款</Button>
              ) : null}
            >
              <Table<PaymentRecord>
                rowKey="id"
                size="small"
                columns={paymentColumns}
                dataSource={paymentRecordsQuery.data ?? []}
                pagination={false}
                scroll={{ x: 1090 }}
                locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无收款记录" /> }}
              />
            </Card>

            <Card
              className="receivable-section-card"
              variant="borderless"
              title="4. 催款记录"
              extra={permissions.canCreateCollectionReminder && canCreateReminder ? (
                <Button size="small" icon={<PlusOutlined />} onClick={openReminderModal}>新增催款记录</Button>
              ) : null}
            >
              {remindersQuery.data?.length ? (
                <Timeline
                  className="receivable-timeline"
                  items={remindersQuery.data.map((reminder) => ({
                    color: detail.dueStatus === 'overdue' ? 'red' : 'blue',
                    children: (
                      <div className="receivable-reminder-item">
                        <time>{reminder.contactedAt.slice(5)}</time>
                        <div className="receivable-timeline-content">
                          <strong>{reminder.operator} · {collectionMethodLabels[reminder.method]}催款 · 联系人 {reminder.contactName}</strong>
                          <span>催款内容：{reminder.content}</span>
                          <span>客户反馈：{reminder.customerFeedback || '-'}</span>
                          <span>下次跟进：{reminder.nextFollowUpDate || '-'}</span>
                          {reminder.remark && <span>备注：{reminder.remark}</span>}
                        </div>
                      </div>
                    ),
                  }))}
                />
              ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无催款记录" />}
            </Card>

            <Card className="receivable-section-card" variant="borderless" title={<><HistoryOutlined /> 5. 操作记录</>}>
              {activitiesQuery.data?.length ? (
                <Timeline
                  className="receivable-timeline"
                  items={activitiesQuery.data.map((activity) => ({
                    color: activity.tone === 'success' ? 'green' : activity.tone === 'danger' ? 'red' : activity.tone === 'warning' ? 'orange' : 'gray',
                    children: (
                      <div className="receivable-activity-item">
                        <time>{activity.time.slice(5)}</time>
                        <div>
                          <strong>{activity.operator} · {activity.action}</strong>
                          <span>{activity.detail}</span>
                        </div>
                      </div>
                    ),
                  }))}
                />
              ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无操作记录" />}
            </Card>

            <Card className="receivable-section-card receivable-close-card" variant="borderless" title="6. 订单关闭条件">
              <div className="receivable-close-condition">
                <div className={detail.paymentStatus === 'paid' ? 'is-complete' : ''}>
                  {detail.paymentStatus === 'paid' ? <CheckCircleFilled /> : <ClockCircleOutlined />}
                  <span>{detail.paymentStatus === 'paid' ? '已全部收款' : '尚未全部收款'}</span>
                </div>
                <div className={detail.invoiceStatus === 'invoiced' ? 'is-complete' : ''}>
                  {detail.invoiceStatus === 'invoiced' ? <CheckCircleFilled /> : <ClockCircleOutlined />}
                  <span>{invoiceStatusLabels[detail.invoiceStatus]}</span>
                </div>
              </div>
              <div className={`receivable-close-result ${closeConditionMet ? 'is-complete' : ''}`}>
                <span>当前状态</span>
                <strong>
                  {closeConditionMet
                    ? '已满足订单关闭条件'
                    : detail.paymentStatus === 'paid' ? '已收款 · 待开票' : paymentStatusLabels[detail.paymentStatus]}
                </strong>
              </div>
            </Card>
          </div>
        )}
      </Drawer>

      <Modal
        open={Boolean(paymentModalMode)}
        title={paymentModalMode === 'edit' ? `编辑 ${editingRecord?.paymentNo ?? ''}` : '登记收款'}
        okText={paymentModalMode === 'edit' ? '保存修改' : '提交登记'}
        cancelText="取消"
        width={680}
        confirmLoading={paymentMutation.isPending}
        onCancel={closePaymentModal}
        onOk={() => paymentForm.submit()}
        destroyOnHidden
      >
        <Alert
          showIcon
          type="info"
          className="receivable-modal-alert"
          message={paymentModalMode === 'edit' ? '只有待确认记录可以修改' : '提交后生成待确认收款记录'}
          description="付款凭证当前仅保存 Mock 文件名称和 metadata，不执行真实上传。"
        />
        <Form<PaymentFormValues> form={paymentForm} layout="vertical" onFinish={submitPayment}>
          <div className="receivable-modal-grid">
            <Form.Item label="本次收款金额" name="amount" rules={[{ required: true, message: '请输入本次收款金额' }]}>
              <InputNumber min={0.01} precision={2} prefix="¥" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="收款日期" name="paymentDate" rules={[{ required: true, message: '请选择收款日期' }]}>
              <Input type="date" />
            </Form.Item>
          </div>
          {paymentModalMode === 'create' && (
            <Form.Item label="付款单位" name="payerName" rules={[{ required: true, message: '请输入付款单位' }]}>
              <Input placeholder="请输入实际付款单位" />
            </Form.Item>
          )}
          <div className="receivable-modal-grid">
            <Form.Item label="付款方式" name="paymentMethod" rules={[{ required: true, message: '请选择付款方式' }]}>
              <Select options={Object.entries(paymentMethodLabels).map(([value, label]) => ({ value, label }))} />
            </Form.Item>
            <Form.Item label="银行流水号 / 交易号" name="transactionNo" rules={[{ required: true, message: '请输入交易号' }]}>
              <Input placeholder="请输入银行流水号或交易号" />
            </Form.Item>
          </div>
          {paymentModalMode === 'create' && (
            <div className="receivable-modal-grid">
              <Form.Item label="收款账户" name="receivingAccount" rules={[{ required: true, message: '请选择收款账户' }]}>
                <Select options={[
                  { value: '中国银行 6216 **** 8801', label: '中国银行 6216 **** 8801' },
                  { value: '招商银行 7559 **** 3022', label: '招商银行 7559 **** 3022' },
                  { value: '财务票据账户', label: '财务票据账户' },
                  { value: '现金账户', label: '现金账户' },
                ]} />
              </Form.Item>
              <Form.Item label="经办人" name="operator" rules={[{ required: true, message: '请输入经办人' }]}>
                <Input disabled />
              </Form.Item>
            </div>
          )}
          <Form.Item label="付款凭证">
            <Upload
              accept=".pdf,.png,.jpg,.jpeg"
              beforeUpload={() => false}
              fileList={voucherFiles}
              maxCount={1}
              onChange={({ fileList }) => setVoucherFiles(fileList.slice(-1))}
            >
              <Button icon={<UploadOutlined />}>选择付款凭证</Button>
            </Upload>
          </Form.Item>
          <Form.Item label="备注" name="remark">
            <Input.TextArea rows={3} placeholder="可选" maxLength={300} showCount />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={Boolean(confirmingRecord)}
        title={`确认到账 · ${confirmingRecord?.paymentNo ?? ''}`}
        okText="确认到账"
        cancelText="取消"
        confirmLoading={confirmMutation.isPending}
        onCancel={() => setConfirmingRecord(null)}
        onOk={() => confirmingRecord && confirmMutation.mutate(confirmingRecord.id)}
        destroyOnHidden
      >
        {confirmingRecord && (
          <>
            <Alert type="warning" showIcon message="确认后该笔金额将计入累计已收，且不可直接修改或删除。" />
            <Descriptions className="receivable-confirm-descriptions" column={1} size="small" bordered>
              <Descriptions.Item label="本次金额">{formatCurrency(confirmingRecord.amount)}</Descriptions.Item>
              <Descriptions.Item label="付款日期">{confirmingRecord.paymentDate}</Descriptions.Item>
              <Descriptions.Item label="付款单位">{confirmingRecord.payerName}</Descriptions.Item>
              <Descriptions.Item label="银行流水号">{confirmingRecord.transactionNo}</Descriptions.Item>
              <Descriptions.Item label="付款凭证">
                {confirmingRecord.voucher ? (
                  <Button type="link" size="small" onClick={() => setVoucherRecord(confirmingRecord)}>
                    {confirmingRecord.voucher.name}
                  </Button>
                ) : '-'}
              </Descriptions.Item>
            </Descriptions>
          </>
        )}
      </Modal>

      <Modal
        open={Boolean(viewingRecord)}
        title={`${viewingRecord?.paymentNo ?? ''} · 收款记录`}
        footer={<Button onClick={() => setViewingRecord(null)}>关闭</Button>}
        onCancel={() => setViewingRecord(null)}
      >
        {viewingRecord && (
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="金额">{formatCurrency(viewingRecord.amount)}</Descriptions.Item>
            <Descriptions.Item label="付款日期">{viewingRecord.paymentDate}</Descriptions.Item>
            <Descriptions.Item label="付款单位">{viewingRecord.payerName}</Descriptions.Item>
            <Descriptions.Item label="付款方式">{paymentMethodLabels[viewingRecord.paymentMethod]}</Descriptions.Item>
            <Descriptions.Item label="交易号">{viewingRecord.transactionNo}</Descriptions.Item>
            <Descriptions.Item label="收款账户">{viewingRecord.receivingAccount}</Descriptions.Item>
            <Descriptions.Item label="经办人">{viewingRecord.operator}</Descriptions.Item>
            <Descriptions.Item label="状态"><PaymentRecordStatusTag status={viewingRecord.status} /></Descriptions.Item>
            <Descriptions.Item label="确认信息">
              {viewingRecord.confirmedAt ? `${viewingRecord.confirmedBy} · ${viewingRecord.confirmedAt}` : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="备注">{viewingRecord.remark || '-'}</Descriptions.Item>
          </Descriptions>
        )}
      </Modal>

      <Modal
        open={Boolean(voucherRecord)}
        title="付款凭证"
        footer={<Button onClick={() => setVoucherRecord(null)}>关闭</Button>}
        onCancel={() => setVoucherRecord(null)}
      >
        {voucherRecord?.voucher && (
          <div className="receivable-voucher-preview">
            <PaperClipOutlined />
            <Typography.Title level={5}>{voucherRecord.voucher.name}</Typography.Title>
            <Typography.Text type="secondary">Mock 文件 · {(voucherRecord.voucher.size / 1024).toFixed(1)} KB</Typography.Text>
            <Typography.Text type="secondary">类型：{voucherRecord.voucher.type}</Typography.Text>
          </div>
        )}
      </Modal>

      <Modal
        open={reminderModalOpen}
        title="新增催款记录"
        okText="保存记录"
        cancelText="取消"
        width={680}
        confirmLoading={reminderMutation.isPending}
        onCancel={() => setReminderModalOpen(false)}
        onOk={() => reminderForm.submit()}
        destroyOnHidden
      >
        <Form<ReminderFormValues> form={reminderForm} layout="vertical" onFinish={submitReminder}>
          <div className="receivable-modal-grid">
            <Form.Item label="催款方式" name="method" rules={[{ required: true, message: '请选择催款方式' }]}>
              <Select options={Object.entries(collectionMethodLabels).map(([value, label]) => ({ value, label }))} />
            </Form.Item>
            <Form.Item label="联系人" name="contactName" rules={[{ required: true, message: '请输入联系人' }]}>
              <Input placeholder="请输入客户联系人" />
            </Form.Item>
          </div>
          <div className="receivable-modal-grid">
            <Form.Item label="联系时间" name="contactedAt" rules={[{ required: true, message: '请选择联系时间' }]}>
              <Input type="datetime-local" />
            </Form.Item>
            <Form.Item label="下次跟进日期" name="nextFollowUpDate">
              <Input type="date" />
            </Form.Item>
          </div>
          <Form.Item label="催款内容" name="content" rules={[{ required: true, message: '请输入催款内容' }]}>
            <Input.TextArea rows={3} maxLength={300} showCount placeholder="记录本次沟通重点" />
          </Form.Item>
          <Form.Item label="客户反馈" name="customerFeedback" rules={[{ required: true, message: '请输入客户反馈' }]}>
            <Input.TextArea rows={3} maxLength={300} showCount placeholder="例如：预计本周五付款" />
          </Form.Item>
          <div className="receivable-modal-grid">
            <Form.Item label="经办人" name="operator" rules={[{ required: true, message: '请输入经办人' }]}>
              <Input disabled />
            </Form.Item>
            <Form.Item label="备注" name="remark">
              <Input placeholder="可选" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </>
  )
}

import {
  CheckCircleFilled,
  ClockCircleOutlined,
  EyeOutlined,
  FilePdfOutlined,
  HistoryOutlined,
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
  Select,
  Skeleton,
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
  getInvoiceActivities,
  getInvoiceDetail,
  getInvoiceRecords,
  reverseInvoiceRecord,
  voidInvoiceRecord,
} from '../../api/invoices'
import { ContractNumberLink } from '../contracts/ContractDetailDrawer'
import type {
  InvoiceAttachment,
  InvoiceRecord,
  InvoiceType,
  ReverseInvoicePayload,
  VoidInvoicePayload,
} from '../../types/invoices'
import { getAuthUser } from '../../utils/auth'
import { getErrorMessage } from '../../utils/error'
import {
  formatInvoiceCurrency,
  invoiceStatusLabels,
  invoiceTypeLabels,
  paymentStatusLabels,
} from '../../utils/invoices'
import { InvoiceRecordStatusTag, InvoiceStatusTag } from './InvoiceStatus'
import './InvoiceDrawer.css'

export type InvoiceAction = 'void' | 'reverse'

interface InvoiceDrawerProps {
  orderId: string | null
  initialAction?: InvoiceAction | null
  onClose: () => void
}

interface VoidFormValues {
  reason: string
  operationDate: string
  operator: string
  remark: string
}

interface ReverseFormValues {
  amount: number
  reason: string
  reverseDate: string
  operator: string
  remark: string
}

const childOverlayZIndex = 1100

const currentDateValue = (): string => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const buildAttachment = (file: UploadFile | undefined): InvoiceAttachment | null => file ? {
  uid: file.uid,
  name: file.name,
  size: file.size ?? 0,
  type: file.type ?? 'application/octet-stream',
} : null

export const InvoiceDrawer = ({ orderId, initialAction = null, onClose }: InvoiceDrawerProps) => {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const activeOrderId = orderId ?? ''
  const operator = getAuthUser()?.name ?? '系统管理员'
  const [voidForm] = Form.useForm<VoidFormValues>()
  const [reverseForm] = Form.useForm<ReverseFormValues>()
  const [voidingRecord, setVoidingRecord] = useState<InvoiceRecord | null>(null)
  const [reversingRecord, setReversingRecord] = useState<InvoiceRecord | null>(null)
  const [pendingAction, setPendingAction] = useState<InvoiceAction | null>(null)
  const [actionCandidates, setActionCandidates] = useState<InvoiceRecord[]>([])
  const [selectedActionRecordId, setSelectedActionRecordId] = useState<string>()
  const [processedActionKey, setProcessedActionKey] = useState('')
  const [reverseFiles, setReverseFiles] = useState<UploadFile[]>([])
  const [previewingAttachment, setPreviewingAttachment] = useState<InvoiceAttachment | null>(null)

  const detailQuery = useQuery({
    queryKey: ['invoices', 'detail', activeOrderId],
    queryFn: () => getInvoiceDetail(activeOrderId),
    enabled: Boolean(orderId),
  })
  const recordsQuery = useQuery({
    queryKey: ['invoices', 'records', activeOrderId],
    queryFn: () => getInvoiceRecords(activeOrderId),
    enabled: Boolean(orderId),
  })
  const activitiesQuery = useQuery({
    queryKey: ['invoices', 'activities', activeOrderId],
    queryFn: () => getInvoiceActivities(activeOrderId),
    enabled: Boolean(orderId),
  })

  useEffect(() => {
    const failed = detailQuery.isError
      || recordsQuery.isError
      || activitiesQuery.isError
    if (failed) message.error('开票详情加载失败，请稍后重试')
  }, [activitiesQuery.isError, detailQuery.isError, message, recordsQuery.isError])

  useEffect(() => {
    if (!orderId || !initialAction) setProcessedActionKey('')
  }, [initialAction, orderId])

  useEffect(() => {
    if (!orderId || !initialAction || !recordsQuery.data) return
    const actionKey = `${orderId}:${initialAction}`
    if (processedActionKey === actionKey) return
    const eligibleRecord = recordsQuery.data
      .filter((record) => record.recordKind === 'invoice' && record.status === 'issued')
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .filter((record) => initialAction === 'void'
        ? getRecordReversedAmount(record.id) === 0
        : record.amount > getRecordReversedAmount(record.id))
    setProcessedActionKey(actionKey)
    if (!eligibleRecord.length) {
      message.info(initialAction === 'void' ? '该订单没有可作废的有效发票' : '该订单没有可红冲的有效发票')
      onClose()
      return
    }
    if (eligibleRecord.length > 1) {
      setPendingAction(initialAction)
      setActionCandidates(eligibleRecord)
      setSelectedActionRecordId(eligibleRecord[0].id)
      return
    }
    if (initialAction === 'void') openVoidModal(eligibleRecord[0])
    else openReverseModal(eligibleRecord[0])
  }, [initialAction, orderId, processedActionKey, recordsQuery.data])

  const refreshInvoiceData = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['invoices', 'summary'] }),
      queryClient.invalidateQueries({ queryKey: ['invoices', 'orders'] }),
      queryClient.invalidateQueries({ queryKey: ['invoices', 'detail', activeOrderId] }),
      queryClient.invalidateQueries({ queryKey: ['invoices', 'records', activeOrderId] }),
      queryClient.invalidateQueries({ queryKey: ['invoices', 'activities', activeOrderId] }),
    ])
  }

  const voidMutation = useMutation({
    mutationFn: ({ recordId, payload }: { recordId: string; payload: VoidInvoicePayload }) =>
      voidInvoiceRecord(recordId, payload),
    onSuccess: async () => {
      message.success('发票已作废，有效开票金额已重新计算')
      setVoidingRecord(null)
      voidForm.resetFields()
      await refreshInvoiceData()
      if (initialAction) onClose()
    },
    onError: (error) => message.error(getErrorMessage(error, '发票作废失败')),
  })

  const reverseMutation = useMutation({
    mutationFn: ({ recordId, payload }: { recordId: string; payload: ReverseInvoicePayload }) =>
      reverseInvoiceRecord(recordId, payload),
    onSuccess: async () => {
      message.success('红冲记录已保存，有效开票金额已重新计算')
      setReversingRecord(null)
      setReverseFiles([])
      reverseForm.resetFields()
      await refreshInvoiceData()
      if (initialAction) onClose()
    },
    onError: (error) => message.error(getErrorMessage(error, '发票红冲失败')),
  })

  const getRecordReversedAmount = (recordId: string): number => Math.abs(
    (recordsQuery.data ?? [])
      .filter((record) => record.recordKind === 'reversal' && record.relatedRecordId === recordId)
      .reduce((sum, record) => sum + record.amount, 0),
  )

  const openVoidModal = (record: InvoiceRecord): void => {
    setVoidingRecord(record)
    voidForm.setFieldsValue({
      reason: '',
      operationDate: currentDateValue(),
      operator,
      remark: '',
    })
  }

  const submitVoid = (values: VoidFormValues): void => {
    if (!voidingRecord) return
    voidMutation.mutate({
      recordId: voidingRecord.id,
      payload: {
        reason: values.reason,
        operationDate: values.operationDate,
        operator: values.operator,
        remark: values.remark ?? '',
      },
    })
  }

  const openReverseModal = (record: InvoiceRecord): void => {
    const reversibleAmount = record.amount - getRecordReversedAmount(record.id)
    setReversingRecord(record)
    setReverseFiles([])
    reverseForm.setFieldsValue({
      amount: reversibleAmount,
      reason: '',
      reverseDate: currentDateValue(),
      operator,
      remark: '',
    })
  }

  const submitReverse = (values: ReverseFormValues): void => {
    if (!reversingRecord) return
    reverseMutation.mutate({
      recordId: reversingRecord.id,
      payload: {
        amount: values.amount,
        reason: values.reason,
        reverseDate: values.reverseDate,
        voucher: buildAttachment(reverseFiles[0]),
        operator: values.operator,
        remark: values.remark ?? '',
      },
    })
  }

  const closeActionFlow = (): void => {
    setPendingAction(null)
    setActionCandidates([])
    setSelectedActionRecordId(undefined)
    setVoidingRecord(null)
    setReversingRecord(null)
    if (initialAction) onClose()
  }

  const confirmActionRecord = (): void => {
    const record = actionCandidates.find((item) => item.id === selectedActionRecordId)
    if (!record || !pendingAction) return
    setPendingAction(null)
    setActionCandidates([])
    setSelectedActionRecordId(undefined)
    if (pendingAction === 'void') openVoidModal(record)
    else openReverseModal(record)
  }

  const recordColumns: ColumnsType<InvoiceRecord> = [
    {
      title: '发票号码', dataIndex: 'invoiceNumber', key: 'invoiceNumber', width: 210, align: 'center',
      render: (value: string, record) => (
        <strong className={record.recordKind === 'reversal' ? 'invoice-reversal-no' : ''}>{value || '-'}</strong>
      ),
    },
    {
      title: '金额', dataIndex: 'amount', key: 'amount', width: 150, align: 'center',
      render: (amount: number) => (
        <strong className={`drawer-invoice-amount ${amount < 0 ? 'is-negative' : ''}`}>
          {formatInvoiceCurrency(amount)}
        </strong>
      ),
    },
    {
      title: '发票类型', dataIndex: 'invoiceType', key: 'invoiceType', width: 180, align: 'center',
      render: (type: InvoiceType) => invoiceTypeLabels[type],
    },
    { title: '开票日期', dataIndex: 'invoiceDate', key: 'invoiceDate', width: 140, align: 'center' },
    { title: '经办人', dataIndex: 'operator', key: 'operator', width: 110, align: 'center' },
    {
      title: '状态', dataIndex: 'status', key: 'status', width: 110, align: 'center',
      render: (status: InvoiceRecord['status']) => <InvoiceRecordStatusTag status={status} />,
    },
    {
      title: '附件', key: 'attachment', width: 140, align: 'center',
      render: (_, record) => record.attachment ? (
        <Button
          type="link"
          className="invoice-attachment-view"
          icon={<EyeOutlined />}
          title={record.attachment.name}
          onClick={() => setPreviewingAttachment(record.attachment)}
        >
          查看附件
        </Button>
      ) : <span className="invoice-attachment-empty">-</span>,
    },
  ]

  const detail = detailQuery.data
  const isLoading = detailQuery.isLoading
    || recordsQuery.isLoading
    || activitiesQuery.isLoading
  const paymentComplete = detail?.paymentStatus === 'paid'
  const invoiceComplete = detail?.invoiceStatus === 'invoiced'
  const closeConditionMet = paymentComplete && invoiceComplete

  return (
    <>
      <Drawer
        open={Boolean(orderId) && !initialAction}
        size={1280}
        title={detail ? <span><ContractNumberLink contractNo={detail.orderNo} /><span> · 开票详情</span></span> : '开票详情'}
        onClose={onClose}
        className="invoice-management-drawer"
        destroyOnHidden
      >
        {isLoading || !detail ? (
          <div className="invoice-drawer-loading"><Skeleton active /><Skeleton active /><Skeleton active /></div>
        ) : (
          <div className="invoice-drawer-content">
            <Card id="invoice-section-overview" className="invoice-overview-card" variant="borderless" title="开票概览">
              <div className="invoice-overview-top">
                <div className="invoice-overview-identity">
                  <Typography.Title level={4}>{detail.customerName}</Typography.Title>
                  <ContractNumberLink contractNo={detail.orderNo} />
                </div>
                <InvoiceStatusTag status={detail.invoiceStatus} latestInvoiceAt={detail.latestInvoiceAt} />
              </div>
              <div className="invoice-amount-summary">
                <Statistic title="应开票金额" value={detail.invoiceAmount} formatter={() => formatInvoiceCurrency(detail.invoiceAmount)} />
                <Statistic title="有效已开金额" value={detail.invoicedAmount} formatter={() => formatInvoiceCurrency(detail.invoicedAmount)} />
                <Statistic title="剩余待开金额" value={detail.remainingInvoiceAmount} formatter={() => formatInvoiceCurrency(detail.remainingInvoiceAmount)} />
              </div>
            </Card>

            <Card
              className="invoice-section-card"
              variant="borderless"
              title="发票记录"
            >
              <Table<InvoiceRecord>
                rowKey="id"
                size="middle"
                className="invoice-record-table"
                columns={recordColumns}
                dataSource={recordsQuery.data ?? []}
                pagination={false}
                scroll={{ x: 1300 }}
                locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无发票记录" /> }}
              />
            </Card>

            <Card className="invoice-section-card" variant="borderless" title={<><HistoryOutlined /> 操作记录</>}>
              {activitiesQuery.data?.length ? (
                <Timeline
                  className="invoice-timeline"
                  items={activitiesQuery.data.map((activity) => ({
                    color: activity.tone === 'success' ? 'green' : activity.tone === 'danger' ? 'red' : activity.tone === 'warning' ? 'orange' : 'gray',
                    content: (
                      <div className="invoice-activity-item">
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

            <Card className="invoice-section-card invoice-close-card" variant="borderless" title="订单关闭条件">
              <div className="invoice-close-condition">
                <div className={paymentComplete ? 'is-complete' : ''}>
                  {paymentComplete ? <CheckCircleFilled /> : <ClockCircleOutlined />}
                  <span>{paymentComplete ? '已全部收款' : '尚未全部收款'}</span>
                </div>
                <div className={invoiceComplete ? 'is-complete' : ''}>
                  {invoiceComplete ? <CheckCircleFilled /> : <ClockCircleOutlined />}
                  <span>{invoiceComplete ? '已全部开票' : '尚未全部开票'}</span>
                </div>
              </div>
              <div className={`invoice-close-result ${closeConditionMet ? 'is-complete' : ''}`}>
                <span>当前状态</span>
                <strong>{paymentStatusLabels[detail.paymentStatus]} · {invoiceStatusLabels[detail.invoiceStatus]}</strong>
                <em>{closeConditionMet ? '已满足订单关闭条件' : '尚未满足订单关闭条件'}</em>
              </div>
            </Card>
          </div>
        )}
      </Drawer>

      <Modal
        open={Boolean(previewingAttachment)}
        title="附件预览"
        width={640}
        zIndex={childOverlayZIndex}
        footer={null}
        onCancel={() => setPreviewingAttachment(null)}
        destroyOnHidden
      >
        {previewingAttachment && (
          <div className="invoice-attachment-preview">
            <FilePdfOutlined />
            <strong>{previewingAttachment.name}</strong>
            <span>{previewingAttachment.type}</span>
            <span>{(previewingAttachment.size / 1024).toFixed(1)} KB</span>
            <Typography.Text type="secondary">当前 Mock 数据仅保存附件信息，接入文件 URL 后可在此直接展示原文件。</Typography.Text>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(pendingAction)}
        title={pendingAction === 'void' ? '选择要作废的发票' : '选择要红冲的发票'}
        zIndex={childOverlayZIndex}
        okText="下一步"
        cancelText="取消"
        onOk={confirmActionRecord}
        onCancel={closeActionFlow}
        destroyOnHidden
      >
        <Select
          value={selectedActionRecordId}
          style={{ width: '100%' }}
          options={actionCandidates.map((record) => ({
            value: record.id,
            label: `${record.invoiceNo} · ${record.invoiceDate} · ${formatInvoiceCurrency(record.amount)}`,
          }))}
          onChange={setSelectedActionRecordId}
        />
      </Modal>

      <Modal
        open={Boolean(voidingRecord)}
        title={`作废 ${voidingRecord?.invoiceNo ?? ''}`}
        zIndex={childOverlayZIndex}
        okText="确认作废"
        okButtonProps={{ danger: true }}
        cancelText="取消"
        confirmLoading={voidMutation.isPending}
        onCancel={closeActionFlow}
        onOk={() => voidForm.submit()}
        destroyOnHidden
        forceRender
      >
        {voidingRecord && (
          <Alert showIcon type="warning" className="invoice-modal-alert" title={`原发票金额 ${formatInvoiceCurrency(voidingRecord.amount)}`} description="作废后保留原记录，但该金额不再计入有效已开票金额。" />
        )}
        <Form<VoidFormValues> form={voidForm} layout="vertical" onFinish={submitVoid}>
          <Form.Item label="作废原因" name="reason" rules={[{ required: true, message: '请输入作废原因' }]}>
            <Input.TextArea rows={3} maxLength={300} showCount />
          </Form.Item>
          <div className="invoice-modal-grid">
            <Form.Item label="操作日期" name="operationDate" rules={[{ required: true, message: '请选择操作日期' }]}>
              <Input type="date" />
            </Form.Item>
            <Form.Item label="经办人" name="operator" rules={[{ required: true, message: '请输入经办人' }]}>
              <Input disabled />
            </Form.Item>
          </div>
          <Form.Item label="备注" name="remark"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      <Modal
        open={Boolean(reversingRecord)}
        title={`红冲 ${reversingRecord?.invoiceNo ?? ''}`}
        zIndex={childOverlayZIndex}
        okText="确认红冲"
        okButtonProps={{ danger: true }}
        cancelText="取消"
        width={680}
        confirmLoading={reverseMutation.isPending}
        onCancel={closeActionFlow}
        onOk={() => reverseForm.submit()}
        destroyOnHidden
        forceRender
      >
        {reversingRecord && (
          <Descriptions bordered size="small" column={2} className="invoice-reverse-origin">
            <Descriptions.Item label="原发票">{reversingRecord.invoiceNo}</Descriptions.Item>
            <Descriptions.Item label="原发票金额">{formatInvoiceCurrency(reversingRecord.amount)}</Descriptions.Item>
            <Descriptions.Item label="已红冲金额">{formatInvoiceCurrency(getRecordReversedAmount(reversingRecord.id))}</Descriptions.Item>
            <Descriptions.Item label="可红冲金额">{formatInvoiceCurrency(reversingRecord.amount - getRecordReversedAmount(reversingRecord.id))}</Descriptions.Item>
          </Descriptions>
        )}
        <Form<ReverseFormValues> form={reverseForm} layout="vertical" onFinish={submitReverse}>
          <div className="invoice-modal-grid">
            <Form.Item label="红冲金额" name="amount" rules={[{ required: true, message: '请输入红冲金额' }]}>
              <InputNumber min={0.01} precision={2} prefix="¥" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="红冲日期" name="reverseDate" rules={[{ required: true, message: '请选择红冲日期' }]}>
              <Input type="date" />
            </Form.Item>
          </div>
          <Form.Item label="红冲原因" name="reason" rules={[{ required: true, message: '请输入红冲原因' }]}>
            <Input.TextArea rows={3} maxLength={300} showCount />
          </Form.Item>
          <div className="invoice-modal-grid">
            <Form.Item label="红冲凭证">
              <Upload
                accept=".pdf,.png,.jpg,.jpeg"
                beforeUpload={() => false}
                fileList={reverseFiles}
                maxCount={1}
                onChange={({ fileList }) => setReverseFiles(fileList.slice(-1))}
              >
                <Button icon={<UploadOutlined />}>选择红冲凭证</Button>
              </Upload>
            </Form.Item>
            <Form.Item label="经办人" name="operator" rules={[{ required: true, message: '请输入经办人' }]}>
              <Input disabled />
            </Form.Item>
          </div>
          <Form.Item label="备注" name="remark"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

    </>
  )
}

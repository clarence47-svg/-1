import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileSearchOutlined,
  PieChartOutlined,
  SearchOutlined,
  StopOutlined,
  SwapOutlined,
  UploadOutlined,
} from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  App,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Statistic,
  Table,
  Tooltip,
  Typography,
  Upload,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { UploadFile } from 'antd/es/upload/interface'
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import {
  createInvoiceRecord,
  getInvoiceOrders,
  getInvoiceSummary,
} from '../../api/invoices'
import { InvoiceDrawer, type InvoiceAction } from '../../components/invoices/InvoiceDrawer'
import { InvoiceStatusTag } from '../../components/invoices/InvoiceStatus'
import { ContractNumberLink } from '../../components/contracts/ContractDetailDrawer'
import type {
  InvoiceAttachment,
  InvoiceOrderListItem,
  InvoiceOrderQueryParams,
  InvoiceStatus,
  InvoiceSummary,
  InvoiceTab,
} from '../../types/invoices'
import { getAuthUser } from '../../utils/auth'
import { getErrorMessage } from '../../utils/error'
import { formatInvoiceCurrency } from '../../utils/invoices'
import './Invoices.css'

interface DateInputValue {
  format: (template: string) => string
}

interface InvoiceFilterValues {
  keyword?: string
  dateRange?: [DateInputValue | null, DateInputValue | null]
}

interface QuickInvoiceFormValues {
  invoiceScope: 'full' | 'partial'
  partialAmount?: number
}

interface StatCardConfig {
  key: keyof InvoiceSummary
  label: string
  icon: ReactNode
  tab: InvoiceTab
}

const pageSize = 8

const statCards: StatCardConfig[] = [
  { key: 'unissuedOrderCount', label: '待开票', icon: <ClockCircleOutlined />, tab: 'unissued' },
  { key: 'partialOrderCount', label: '部分开票', icon: <PieChartOutlined />, tab: 'partial' },
  { key: 'invoicedOrderCount', label: '已开票', icon: <CheckCircleOutlined />, tab: 'invoiced' },
]

const trackingTitles: Record<InvoiceTab, string> = {
  all: '订单开票跟踪',
  unissued: '待开票跟踪',
  partial: '部分开票跟踪',
  invoiced: '已开票跟踪',
  pending: '待开票跟踪',
}

const currentDateValue = (): string => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const buildAttachment = (file: UploadFile): InvoiceAttachment => ({
  uid: file.uid,
  name: file.name,
  size: file.size ?? 0,
  type: file.type ?? 'application/pdf',
})

export const InvoicesPage = () => {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const [form] = Form.useForm<InvoiceFilterValues>()
  const [quickInvoiceForm] = Form.useForm<QuickInvoiceFormValues>()
  const [activeTab, setActiveTab] = useState<InvoiceTab>('all')
  const [activeStatKey, setActiveStatKey] = useState<keyof InvoiceSummary | null>(null)
  const [activeDrawerOrderId, setActiveDrawerOrderId] = useState<string | null>(null)
  const [activeDrawerAction, setActiveDrawerAction] = useState<InvoiceAction | null>(null)
  const [quickInvoiceOrder, setQuickInvoiceOrder] = useState<InvoiceOrderListItem | null>(null)
  const [quickInvoiceFiles, setQuickInvoiceFiles] = useState<UploadFile[]>([])
  const [filters, setFilters] = useState<InvoiceOrderQueryParams>({
    tab: 'all',
    page: 1,
    pageSize,
  })
  const summaryQuery = useQuery({
    queryKey: ['invoices', 'summary'],
    queryFn: getInvoiceSummary,
  })
  const ordersQuery = useQuery({
    queryKey: ['invoices', 'orders', filters],
    queryFn: () => getInvoiceOrders(filters),
  })

  useEffect(() => {
    if (summaryQuery.isError) {
      message.error(getErrorMessage(summaryQuery.error, '开票汇总加载失败'))
    }
  }, [message, summaryQuery.error, summaryQuery.isError])

  useEffect(() => {
    if (ordersQuery.isError) {
      message.error(getErrorMessage(ordersQuery.error, '开票订单加载失败'))
    }
  }, [message, ordersQuery.error, ordersQuery.isError])

  const selectStatCard = (card: StatCardConfig): void => {
    const isCancelling = activeStatKey === card.key
    const nextTab: InvoiceTab = isCancelling ? 'all' : card.tab
    setActiveStatKey(isCancelling ? null : card.key)
    setActiveTab(nextTab)
    setFilters((current) => ({ ...current, tab: nextTab, page: 1 }))
  }

  const submitFilters = (values: InvoiceFilterValues): void => {
    setFilters({
      keyword: values.keyword?.trim() || undefined,
      startDate: values.dateRange?.[0]?.format('YYYY-MM-DD'),
      endDate: values.dateRange?.[1]?.format('YYYY-MM-DD'),
      tab: activeTab,
      page: 1,
      pageSize,
    })
  }

  const resetFilters = (): void => {
    form.resetFields()
    setActiveTab('all')
    setActiveStatKey(null)
    setFilters({ tab: 'all', page: 1, pageSize })
  }

  const openInvoiceDrawer = (orderId: string, action: InvoiceAction | null = null): void => {
    setActiveDrawerOrderId(orderId)
    setActiveDrawerAction(action)
  }

  const closeQuickInvoice = (): void => {
    setQuickInvoiceOrder(null)
    setQuickInvoiceFiles([])
    quickInvoiceForm.resetFields()
  }

  const quickInvoiceMutation = useMutation({
    mutationFn: async ({
      order,
      values,
      attachment,
    }: {
      order: InvoiceOrderListItem
      values: QuickInvoiceFormValues
      attachment: InvoiceAttachment
    }) => {
      const amount = values.invoiceScope === 'full'
        ? order.remainingInvoiceAmount
        : values.partialAmount ?? 0
      const serial = Date.now().toString().slice(-10)
      return createInvoiceRecord(order.id, {
        amount,
        invoiceType: 'electronic',
        invoiceTitle: order.customerName,
        taxId: '',
        invoiceDate: currentDateValue(),
        invoiceNumber: `ET${serial}`,
        invoiceCode: '',
        itemName: order.productName,
        taxRate: null,
        totalWithTax: amount,
        attachment,
        operator: getAuthUser()?.name ?? '系统管理员',
        remark: values.invoiceScope === 'full' ? '快捷登记：全部开票' : '快捷登记：部分开票',
        status: 'issued',
      })
    },
    onSuccess: async () => {
      message.success('电子发票已登记，开票状态已更新')
      closeQuickInvoice()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['invoices', 'summary'] }),
        queryClient.invalidateQueries({ queryKey: ['invoices', 'orders'] }),
        queryClient.invalidateQueries({ queryKey: ['invoices', 'detail'] }),
        queryClient.invalidateQueries({ queryKey: ['invoices', 'records'] }),
        queryClient.invalidateQueries({ queryKey: ['invoices', 'activities'] }),
      ])
    },
    onError: (error) => message.error(getErrorMessage(error, '快捷开票失败')),
  })

  const openQuickInvoice = (order: InvoiceOrderListItem): void => {
    if (order.remainingInvoiceAmount <= 0) {
      message.info('该订单已全部开票')
      return
    }
    setQuickInvoiceOrder(order)
    setQuickInvoiceFiles([])
    quickInvoiceForm.setFieldsValue({ invoiceScope: 'full', partialAmount: undefined })
  }

  const submitQuickInvoice = async (): Promise<void> => {
    if (!quickInvoiceOrder) return
    try {
      const values = await quickInvoiceForm.validateFields()
      const file = quickInvoiceFiles[0]
      if (!file) {
        message.error('请上传电子发票')
        return
      }
      if (values.invoiceScope === 'partial') {
        const partialAmount = values.partialAmount ?? 0
        if (partialAmount <= 0 || partialAmount >= quickInvoiceOrder.remainingInvoiceAmount) {
          message.error(`部分开票金额必须大于 0 且小于 ${formatInvoiceCurrency(quickInvoiceOrder.remainingInvoiceAmount)}`)
          return
        }
      }
      quickInvoiceMutation.mutate({
        order: quickInvoiceOrder,
        values,
        attachment: buildAttachment(file),
      })
    } catch {
      return
    }
  }

  const columns: ColumnsType<InvoiceOrderListItem> = [
    {
      title: '合同编号',
      dataIndex: 'orderNo',
      key: 'orderNo',
      width: 150,
      align: 'center',
      render: (orderNo: string) => <ContractNumberLink contractNo={orderNo} className="invoice-order-link" />,
    },
    {
      title: '开票状态',
      dataIndex: 'invoiceStatus',
      key: 'invoiceStatus',
      width: 126,
      align: 'center',
      render: (status: InvoiceStatus, order) => (
        <InvoiceStatusTag
          status={status}
          latestInvoiceAt={order.latestInvoiceAt}
          clickable
          onClick={() => openInvoiceDrawer(order.id)}
        />
      ),
    },
    {
      title: '应开金额',
      dataIndex: 'invoiceAmount',
      key: 'invoiceAmount',
      width: 132,
      align: 'right',
      render: (amount: number) => <span className="invoice-money">{formatInvoiceCurrency(amount)}</span>,
    },
    {
      title: '已开金额',
      dataIndex: 'invoicedAmount',
      key: 'invoicedAmount',
      width: 132,
      align: 'right',
      render: (amount: number) => <span className="invoice-money is-invoiced">{formatInvoiceCurrency(amount)}</span>,
    },
    {
      title: '待开金额',
      dataIndex: 'remainingInvoiceAmount',
      key: 'remainingInvoiceAmount',
      width: 132,
      align: 'right',
      render: (amount: number) => <span className="invoice-money is-remaining">{formatInvoiceCurrency(amount)}</span>,
    },
    {
      title: '操作',
      key: 'action',
      width: 210,
      fixed: 'right',
      align: 'center',
      render: (_, order) => (
        <div className="invoice-main-actions">
          <Button
            type="link"
            size="small"
            className="invoice-quick-action"
            disabled={order.remainingInvoiceAmount <= 0}
            onClick={() => openQuickInvoice(order)}
          >
            开票
          </Button>
          {(order.invoiceStatus === 'partial' || order.invoiceStatus === 'invoiced') && (
            <>
              <Button
                type="link"
                danger
                size="small"
                icon={<StopOutlined />}
                onClick={() => openInvoiceDrawer(order.id, 'void')}
              >
                作废
              </Button>
              <Button
                type="link"
                danger
                size="small"
                icon={<SwapOutlined />}
                onClick={() => openInvoiceDrawer(order.id, 'reverse')}
              >
                红冲
              </Button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="invoices-page">
      <div className="invoices-page-heading">
        <div>
          <Typography.Title level={3}>开票管理</Typography.Title>
          <Typography.Paragraph>统一管理订单开票进度、分次开票及发票记录</Typography.Paragraph>
        </div>
      </div>

      <div className="invoices-stat-grid">
        {statCards.map((card) => {
          const value = summaryQuery.data?.[card.key] ?? 0
          return (
            <Card
              key={card.key}
              variant="borderless"
              className={`invoices-stat-card stat-${card.key} ${activeStatKey === card.key ? 'is-active' : ''}`}
              onClick={() => selectStatCard(card)}
            >
              <span className="invoices-stat-icon">{card.icon}</span>
              <Statistic
                title={card.label}
                value={value}
                loading={summaryQuery.isLoading}
                formatter={() => value}
              />
            </Card>
          )
        })}
      </div>

      <Card className="invoices-filter-card" variant="borderless">
        <Form<InvoiceFilterValues>
          form={form}
          className="invoices-filter-form"
          onFinish={submitFilters}
        >
          <Form.Item name="keyword">
            <Input allowClear prefix={<SearchOutlined />} placeholder="搜索合同编号" />
          </Form.Item>
          <Form.Item name="dateRange">
            <DatePicker.RangePicker placeholder={['开票开始日期', '开票结束日期']} />
          </Form.Item>
          <div className="invoices-filter-actions">
            <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>查询</Button>
            <Button onClick={resetFilters}>重置</Button>
          </div>
        </Form>
      </Card>

      <Card className="invoices-table-card" variant="borderless">
        <div className="invoices-table-heading">
          <div>
            <Typography.Title level={4} className="invoices-tracking-title">
              {trackingTitles[activeTab]}
              <Tooltip title="点击合同编号或开票状态查看完整记录">
                <span className="invoices-tracking-help" aria-label="查看说明">?</span>
              </Tooltip>
            </Typography.Title>
          </div>
          <div className="invoices-table-count">
            <FileSearchOutlined /> 共 {ordersQuery.data?.total ?? 0} 个订单
          </div>
        </div>
        <Table<InvoiceOrderListItem>
          rowKey="id"
          columns={columns}
          dataSource={ordersQuery.data?.items ?? []}
          loading={ordersQuery.isLoading}
          scroll={{ x: 1200 }}
          className="invoices-order-table"
          locale={{ emptyText: '暂无符合条件的开票订单' }}
          pagination={{
            current: filters.page,
            pageSize: filters.pageSize,
            total: ordersQuery.data?.total ?? 0,
            showSizeChanger: false,
            hideOnSinglePage: true,
            showTotal: (total) => `共 ${total} 条订单`,
            onChange: (page) => setFilters((current) => ({ ...current, page })),
          }}
        />
      </Card>

      <InvoiceDrawer
        orderId={activeDrawerOrderId}
        initialAction={activeDrawerAction}
        onClose={() => {
          setActiveDrawerOrderId(null)
          setActiveDrawerAction(null)
        }}
      />

      <Modal
        open={Boolean(quickInvoiceOrder)}
        title={quickInvoiceOrder ? <span><ContractNumberLink contractNo={quickInvoiceOrder.orderNo} /><span> · 开票</span></span> : '开票'}
        okText="确认开票"
        cancelText="取消"
        confirmLoading={quickInvoiceMutation.isPending}
        onCancel={closeQuickInvoice}
        onOk={() => void submitQuickInvoice()}
        destroyOnHidden
        forceRender
      >
        {quickInvoiceOrder && (
          <div className="invoice-quick-summary">
            <div><span>剩余待开</span><strong>{formatInvoiceCurrency(quickInvoiceOrder.remainingInvoiceAmount)}</strong></div>
          </div>
        )}
        <Form<QuickInvoiceFormValues> form={quickInvoiceForm} layout="vertical">
          <Form.Item label="电子发票" required>
            <Upload
              accept=".pdf,.png,.jpg,.jpeg"
              beforeUpload={() => false}
              fileList={quickInvoiceFiles}
              maxCount={1}
              onChange={({ fileList }) => setQuickInvoiceFiles(fileList.slice(-1))}
            >
              <Button icon={<UploadOutlined />}>上传电子发票</Button>
            </Upload>
          </Form.Item>
          <Form.Item label="开票情况" name="invoiceScope" rules={[{ required: true, message: '请选择开票情况' }]}>
            <Radio.Group optionType="button" buttonStyle="solid">
              <Radio.Button value="full">全部开票</Radio.Button>
              <Radio.Button value="partial">部分开票</Radio.Button>
            </Radio.Group>
          </Form.Item>
          <Form.Item noStyle shouldUpdate={(previous, current) => previous.invoiceScope !== current.invoiceScope}>
            {({ getFieldValue }) => getFieldValue('invoiceScope') === 'partial' ? (
              <Form.Item label="本次开票金额" name="partialAmount" rules={[{ required: true, message: '请输入本次开票金额' }]}>
                <InputNumber min={0.01} precision={2} prefix="¥" style={{ width: '100%' }} />
              </Form.Item>
            ) : null}
          </Form.Item>
        </Form>
        <Typography.Text type="secondary" className="invoice-quick-hint">
          当前仅保存电子发票文件名和 metadata，不执行真实上传。
        </Typography.Text>
      </Modal>
    </div>
  )
}

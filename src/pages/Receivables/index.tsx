import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileSearchOutlined,
  PieChartOutlined,
  QuestionCircleOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import {
  App,
  Card,
  DatePicker,
  Form,
  Input,
  Select,
  Statistic,
  Table,
  Tooltip,
  Typography,
  Button,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { getReceivableOrders, getReceivableSummary } from '../../api/receivables'
import { ReceivableDrawer } from '../../components/receivables/ReceivableDrawer'
import { ContractNumberLink } from '../../components/contracts/ContractDetailDrawer'
import { DueStatusCard, PaymentStatusCard } from '../../components/receivables/ReceivableStatus'
import type {
  DueStatus,
  PaymentStatus,
  ReceivableOrderListItem,
  ReceivableOrderQueryParams,
  ReceivableSummary,
  ReceivableTab,
} from '../../types/receivables'
import { getErrorMessage } from '../../utils/error'
import { formatCurrency } from '../../utils/receivables'
import './Receivables.css'

interface DateInputValue {
  format: (template: string) => string
}

interface ReceivableFilterValues {
  keyword?: string
  financeOwner?: string
  dueDateRange?: [DateInputValue | null, DateInputValue | null]
}

interface StatCardConfig {
  key: keyof ReceivableSummary
  label: string
  icon: ReactNode
  status: ReceivableTab
}

const pageSize = 8

const statCards: StatCardConfig[] = [
  { key: 'paidOrderCount', label: '全部收款', icon: <CheckCircleOutlined />, status: 'paid' },
  { key: 'unpaidOrderCount', label: '待收款', icon: <ClockCircleOutlined />, status: 'unpaid' },
  { key: 'partialOrderCount', label: '部分收款', icon: <PieChartOutlined />, status: 'partial' },
  { key: 'overdueOrderCount', label: '已逾期', icon: <WarningOutlined />, status: 'overdue' },
  { key: 'notOverdueOrderCount', label: '未逾期', icon: <SafetyCertificateOutlined />, status: 'not_overdue' },
]

const tableTitleLabels: Record<ReceivableTab, string> = {
  paid: '全部收款记录',
  unpaid: '待收款记录',
  partial: '部分收款记录',
  overdue: '已逾期记录',
  not_overdue: '未逾期记录',
}

export const ReceivablesPage = () => {
  const { message } = App.useApp()
  const [form] = Form.useForm<ReceivableFilterValues>()
  const [activeStatus, setActiveStatus] = useState<ReceivableTab | null>(null)
  const [activeStatKey, setActiveStatKey] = useState<keyof ReceivableSummary | null>(null)
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null)
  const [filters, setFilters] = useState<ReceivableOrderQueryParams>({
    page: 1,
    pageSize,
  })
  const summaryQuery = useQuery({
    queryKey: ['receivables', 'summary'],
    queryFn: getReceivableSummary,
  })
  const ordersQuery = useQuery({
    queryKey: ['receivables', 'orders', filters],
    queryFn: () => getReceivableOrders(filters),
  })

  useEffect(() => {
    if (summaryQuery.isError) {
      message.error(getErrorMessage(summaryQuery.error, '收款汇总加载失败'))
    }
  }, [message, summaryQuery.error, summaryQuery.isError])

  useEffect(() => {
    if (ordersQuery.isError) {
      message.error(getErrorMessage(ordersQuery.error, '收款订单加载失败'))
    }
  }, [message, ordersQuery.error, ordersQuery.isError])

  const selectStatCard = (card: StatCardConfig): void => {
    const isCancelling = activeStatus === card.status
    const nextStatus = isCancelling ? null : card.status
    setActiveStatus(nextStatus)
    setActiveStatKey(isCancelling ? null : card.key)
    setFilters((current) => ({
      ...current,
      paymentStatus: undefined,
      dueStatus: undefined,
      tab: nextStatus ?? undefined,
      page: 1,
    }))
  }

  const submitFilters = (values: ReceivableFilterValues): void => {
    setFilters({
      keyword: values.keyword?.trim() || undefined,
      paymentStatus: undefined,
      dueStatus: undefined,
      financeOwner: values.financeOwner,
      dueDateStart: values.dueDateRange?.[0]?.format('YYYY-MM-DD'),
      dueDateEnd: values.dueDateRange?.[1]?.format('YYYY-MM-DD'),
      tab: activeStatus ?? undefined,
      page: 1,
      pageSize,
    })
  }

  const resetFilters = (): void => {
    form.resetFields()
    setActiveStatus(null)
    setActiveStatKey(null)
    setFilters({ page: 1, pageSize })
  }

  const columns: ColumnsType<ReceivableOrderListItem> = [
    {
      title: '合同编号',
      dataIndex: 'orderNo',
      key: 'orderNo',
      width: 142,
      fixed: 'left',
      align: 'center',
      render: (orderNo: string) => <ContractNumberLink contractNo={orderNo} className="receivable-order-link" />,
    },
    {
      title: '应收金额',
      dataIndex: 'receivableAmount',
      key: 'receivableAmount',
      width: 128,
      align: 'right',
      render: (amount: number) => <span className="receivable-money">{formatCurrency(amount)}</span>,
    },
    {
      title: '已收金额',
      dataIndex: 'receivedAmount',
      key: 'receivedAmount',
      width: 128,
      align: 'right',
      render: (amount: number) => <span className="receivable-money is-received">{formatCurrency(amount)}</span>,
    },
    {
      title: '未收金额',
      dataIndex: 'outstandingAmount',
      key: 'outstandingAmount',
      width: 128,
      align: 'right',
      render: (amount: number, order) => (
        <span className={`receivable-money ${order.dueStatus === 'overdue' ? 'is-overdue' : ''}`}>
          {formatCurrency(amount)}
        </span>
      ),
    },
    {
      title: '收款状态',
      dataIndex: 'paymentStatus',
      key: 'paymentStatus',
      width: 154,
      align: 'center',
      render: (status: PaymentStatus, order) => (
        <PaymentStatusCard
          status={status}
          latestPaymentAt={order.latestPaymentAt}
          onClick={() => setActiveOrderId(order.id)}
        />
      ),
    },
    {
      title: '到期状态',
      dataIndex: 'dueStatus',
      key: 'dueStatus',
      width: 214,
      align: 'center',
      render: (status: DueStatus, order) => (
        <DueStatusCard
          status={status}
          dayCount={order.dueDayCount}
          settled={order.paymentStatus === 'paid'}
          onClick={() => setActiveOrderId(order.id)}
        />
      ),
    },
  ]

  if (activeStatus !== 'paid') {
    columns.push({
      title: '操作',
      key: 'action',
      width: 84,
      fixed: 'right',
      align: 'center',
      render: (_, order) => (
        <Button type="link" size="small" onClick={() => setActiveOrderId(order.id)}>
          收款
        </Button>
      ),
    })
  }

  const tableTitle = activeStatus ? tableTitleLabels[activeStatus] : '收款记录'

  return (
    <div className="receivables-page">
      <div className="receivables-page-heading">
        <div>
          <Typography.Title level={3}>收款管理</Typography.Title>
          <Typography.Paragraph>统一管理订单应收、分批收款、逾期及催款情况</Typography.Paragraph>
        </div>
      </div>

      <div className="receivables-stat-grid">
        {statCards.map((card) => {
          const value = summaryQuery.data?.[card.key] ?? 0
          return (
            <Card
              key={card.key}
              variant="borderless"
              className={`receivables-stat-card stat-${card.key} ${activeStatKey === card.key ? 'is-active' : ''}`}
              onClick={() => selectStatCard(card)}
            >
              <span className="receivables-stat-icon">{card.icon}</span>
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

      <Card className="receivables-filter-card" variant="borderless">
        <Form<ReceivableFilterValues>
          form={form}
          className="receivables-filter-form"
          onFinish={submitFilters}
        >
          <Form.Item name="keyword">
            <Input allowClear prefix={<SearchOutlined />} placeholder="搜索合同编号 / 产品" />
          </Form.Item>
          <Form.Item name="financeOwner">
            <Select
              allowClear
              placeholder="财务负责人"
              options={['张三', '李四', '王敏', '赵宁'].map((owner) => ({ value: owner, label: owner }))}
            />
          </Form.Item>
          <Form.Item name="dueDateRange">
            <DatePicker.RangePicker placeholder={['到期开始日期', '到期结束日期']} />
          </Form.Item>
          <div className="receivables-filter-actions">
            <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>查询</Button>
            <Button onClick={resetFilters}>重置</Button>
          </div>
        </Form>
      </Card>

      <Card className="receivables-table-card" variant="borderless">
        <div className="receivables-table-heading">
          <div className="receivables-table-title-row">
            <Typography.Title level={4}>{tableTitle}</Typography.Title>
            <Tooltip title="点击合同编号或收款状态查看分批收款、催款及关闭条件">
              <QuestionCircleOutlined className="receivables-table-help" />
            </Tooltip>
          </div>
          <div className="receivables-table-count">
            <FileSearchOutlined /> 共 {ordersQuery.data?.total ?? 0} 个订单
          </div>
        </div>
        <Table<ReceivableOrderListItem>
          rowKey="id"
          columns={columns}
          dataSource={ordersQuery.data?.items ?? []}
          loading={ordersQuery.isLoading}
          scroll={{ x: activeStatus === 'paid' ? 900 : 980 }}
          className="receivables-order-table"
          locale={{ emptyText: '暂无符合条件的收款订单' }}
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

      <ReceivableDrawer orderId={activeOrderId} onClose={() => setActiveOrderId(null)} />
    </div>
  )
}

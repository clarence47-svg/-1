import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileAddOutlined,
  FileTextOutlined,
  PauseCircleOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import {
  App,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Select,
  Statistic,
  Table,
  Typography,
} from 'antd'
import type { ColumnsType, ColumnType } from 'antd/es/table'
import { useEffect, useState } from 'react'
import { getOrders } from '../../api/orders'
import { BusinessStatus } from '../../components/BusinessStatus'
import { OrderStatusTag } from '../../components/OrderStatusTag'
import { OrderOverviewDrawer } from '../../components/orders/OrderOverviewDrawer'
import { OrderStageDrawer } from '../../components/orders/OrderStageDrawer'
import type {
  OrderListItem,
  OrderOverallStatus,
  OrderStageKey,
  OrdersQueryParams,
} from '../../types/orders'
import { getErrorMessage } from '../../utils/error'
import './Orders.css'

interface DateInputValue {
  format: (template: string) => string
}

interface OrderFilterValues {
  keyword?: string
  status?: OrderOverallStatus
  owner?: string
  dateRange?: [DateInputValue | null, DateInputValue | null]
}

interface ActiveStageDrawer {
  order: OrderListItem
  stage: OrderStageKey
}

const stageColumns: Array<{ key: OrderStageKey; title: string }> = [
  { key: 'order', title: '订单确认' },
  { key: 'technical', title: '技术确认' },
  { key: 'material', title: '领料' },
  { key: 'production', title: '生产' },
  { key: 'inbound', title: '入库' },
  { key: 'outbound', title: '发货' },
  { key: 'payment', title: '收款' },
  { key: 'invoice', title: '开票' },
  { key: 'afterSales', title: '售后' },
]

const statCards = [
  { key: 'all', label: '全部订单', icon: <FileTextOutlined />, className: 'all' },
  { key: 'partial', label: '部分完成', icon: <ClockCircleOutlined />, className: 'partial' },
  { key: 'pending', label: '未完成', icon: <PauseCircleOutlined />, className: 'pending' },
  { key: 'completed', label: '已完成', icon: <CheckCircleOutlined />, className: 'completed' },
] as const

export const OrdersPage = () => {
  const { message } = App.useApp()
  const [form] = Form.useForm<OrderFilterValues>()
  const [filters, setFilters] = useState<OrdersQueryParams>({})
  const [activeStageDrawer, setActiveStageDrawer] = useState<ActiveStageDrawer | null>(null)
  const [activeOrder, setActiveOrder] = useState<OrderListItem | null>(null)
  const ordersQuery = useQuery({
    queryKey: ['orders', filters],
    queryFn: () => getOrders(filters),
  })

  useEffect(() => {
    if (ordersQuery.isError) {
      message.error(getErrorMessage(ordersQuery.error, '订单数据加载失败'))
    }
  }, [message, ordersQuery.error, ordersQuery.isError])

  const submitFilters = (values: OrderFilterValues): void => {
    setFilters({
      keyword: values.keyword?.trim() || undefined,
      status: values.status,
      owner: values.owner,
      startDate: values.dateRange?.[0]?.format('YYYY-MM-DD'),
      endDate: values.dateRange?.[1]?.format('YYYY-MM-DD'),
    })
  }

  const resetFilters = (): void => {
    form.resetFields()
    setFilters({})
  }

  const selectOrderStatus = (status?: OrderOverallStatus): void => {
    form.setFieldValue('status', status)
    setFilters((current) => ({ ...current, status }))
  }

  const createStageColumn = (
    title: string,
    stageKey: OrderStageKey,
  ): ColumnType<OrderListItem> => ({
    title,
    key: stageKey,
    width: 126,
    align: 'center',
    render: (_, order) => (
      <BusinessStatus
        stage={stageKey}
        status={order.stages[stageKey].status}
        updatedAt={order.stages[stageKey].updatedAt}
        onClick={() => setActiveStageDrawer({ order, stage: stageKey })}
      />
    ),
  })

  const columns: ColumnsType<OrderListItem> = [
    {
      title: '订单号',
      dataIndex: 'orderNo',
      key: 'orderNo',
      width: 154,
      fixed: 'left',
      align: 'center',
      render: (orderNo: string, order) => (
        <button type="button" className="orders-order-link" onClick={() => setActiveOrder(order)}>
          {orderNo}
        </button>
      ),
    },
    {
      title: '订单状态',
      dataIndex: 'overallStatus',
      key: 'overallStatus',
      width: 128,
      fixed: 'left',
      align: 'center',
      render: (status: OrderOverallStatus, order) => (
        <OrderStatusTag
          status={status}
          updatedAt={order.updatedAt}
          onClick={() => setActiveOrder(order)}
        />
      ),
    },
    {
      title: '创建日期',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 120,
      align: 'center',
      render: (createdAt: string) => <span className="order-date-cell">{createdAt.slice(0, 10)}</span>,
    },
    {
      title: '交付日期',
      dataIndex: 'deliveryDate',
      key: 'deliveryDate',
      width: 120,
      align: 'center',
      render: (deliveryDate: string) => <span className="order-date-cell">{deliveryDate}</span>,
    },
    ...stageColumns.map((column) => createStageColumn(column.title, column.key)),
  ]

  return (
    <div className="orders-page">
      <div className="orders-page-heading">
        <div>
          <Typography.Title level={3}>订单管理</Typography.Title>
          <Typography.Paragraph>
            统一查看订单从创建、技术、生产、仓储到财务的全流程状态
          </Typography.Paragraph>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => message.info('新建订单功能将在后续阶段开放')}
        >
          新建订单
        </Button>
      </div>

      <div className="order-stat-grid">
        {statCards.map((card) => {
          const status = card.key === 'all' ? undefined : card.key
          const isActive = card.key === 'all' ? !filters.status : filters.status === card.key

          return (
          <Card
            className={`order-stat-card stat-${card.className} ${isActive ? 'is-active' : ''}`}
            variant="borderless"
            key={card.key}
            role="button"
            tabIndex={0}
            onClick={() => selectOrderStatus(status)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                selectOrderStatus(status)
              }
            }}
          >
            <span className="order-stat-icon">{card.icon}</span>
            <Statistic
              title={card.label}
              value={ordersQuery.data?.summary[card.key] ?? 0}
              loading={ordersQuery.isLoading}
            />
          </Card>
          )
        })}
      </div>

      <Card className="orders-filter-card" variant="borderless">
        <Form<OrderFilterValues>
          form={form}
          onFinish={submitFilters}
          className="orders-filter-form"
        >
          <Form.Item name="keyword">
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="搜索订单号 / 合同编号"
            />
          </Form.Item>
          <Form.Item name="status">
            <Select
              allowClear
              placeholder="订单状态"
              options={[
                { value: 'completed', label: '已完成' },
                { value: 'partial', label: '部分完成' },
                { value: 'pending', label: '未完成' },
              ]}
            />
          </Form.Item>
          <Form.Item name="owner">
            <Select
              allowClear
              placeholder="销售负责人"
              options={['王琳', '陈敏', '李杰', '周航'].map((owner) => ({ value: owner, label: owner }))}
            />
          </Form.Item>
          <Form.Item name="dateRange">
            <DatePicker.RangePicker placeholder={['开始日期', '结束日期']} />
          </Form.Item>
          <div className="filter-actions">
            <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>查询</Button>
            <Button onClick={resetFilters}>重置</Button>
          </div>
        </Form>
      </Card>

      <Card className="orders-table-card" variant="borderless">
        <div className="orders-table-heading">
          <div>
            <Typography.Title level={4}>订单全流程状态</Typography.Title>
            <Typography.Text type="secondary">
              状态单元格可点击，详细批次和业务记录在右侧抽屉中查看
            </Typography.Text>
          </div>
          <Button icon={<FileAddOutlined />} onClick={() => message.info('订单导出功能将在后续阶段开放')}>
            导出
          </Button>
        </div>

        <Table<OrderListItem>
          rowKey="id"
          columns={columns}
          dataSource={ordersQuery.data?.items ?? []}
          loading={ordersQuery.isLoading}
          scroll={{ x: 1640 }}
          pagination={{
            pageSize: 8,
            hideOnSinglePage: true,
            showTotal: (total) => `共 ${total} 条订单`,
          }}
          locale={{ emptyText: '暂无符合条件的订单' }}
          className="orders-status-table"
        />
      </Card>

      <OrderStageDrawer
        open={Boolean(activeStageDrawer)}
        order={activeStageDrawer?.order ?? null}
        stage={activeStageDrawer?.stage ?? null}
        onClose={() => setActiveStageDrawer(null)}
      />

      <OrderOverviewDrawer
        open={Boolean(activeOrder)}
        order={activeOrder}
        onClose={() => setActiveOrder(null)}
      />
    </div>
  )
}

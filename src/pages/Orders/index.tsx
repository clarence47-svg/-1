import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  FileAddOutlined,
  PauseCircleOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  SearchOutlined,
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
  Select,
  Statistic,
  Table,
  Tooltip,
  Typography,
} from 'antd'
import type { ColumnsType, ColumnType } from 'antd/es/table'
import { useEffect, useState } from 'react'
import { createOrder, getOrders } from '../../api/orders'
import { BusinessStatus } from '../../components/BusinessStatus'
import { ContractNumberLink } from '../../components/contracts/ContractDetailDrawer'
import { OrderStatusTag } from '../../components/OrderStatusTag'
import { OrderOverviewDrawer } from '../../components/orders/OrderOverviewDrawer'
import { OrderStageDrawer } from '../../components/orders/OrderStageDrawer'
import type {
  OrderListItem,
  OrderOverallStatus,
  OrderProductLine,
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

interface CreateOrderProductValues {
  nameModel?: string
  specification?: string
  unitPrice?: number
  quantity?: number
  amount?: number
}

interface CreateOrderFormValues {
  contractNo: string
  buyerName: string
  products: CreateOrderProductValues[]
  totalPrice: number
  settlementMethod: string
  deliveryDate: DateInputValue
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
  { key: 'pending', label: '未完成', icon: <PauseCircleOutlined />, className: 'pending' },
  { key: 'partial', label: '部分完成', icon: <ClockCircleOutlined />, className: 'partial' },
  { key: 'completed', label: '已完成', icon: <CheckCircleOutlined />, className: 'completed' },
] as const

const flowTitleMap: Record<OrderOverallStatus, string> = {
  pending: '未完成订单流程状态',
  partial: '部分订单流程状态',
  completed: '已完成订单流程状态',
}

export const OrdersPage = () => {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const [form] = Form.useForm<OrderFilterValues>()
  const [createForm] = Form.useForm<CreateOrderFormValues>()
  const [filters, setFilters] = useState<OrdersQueryParams>({})
  const [activeStageDrawer, setActiveStageDrawer] = useState<ActiveStageDrawer | null>(null)
  const [activeOrder, setActiveOrder] = useState<OrderListItem | null>(null)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const ordersQuery = useQuery({
    queryKey: ['orders', filters],
    queryFn: () => getOrders(filters),
  })

  const createMutation = useMutation({
    mutationFn: (values: CreateOrderFormValues) => {
      const products: OrderProductLine[] = values.products.map((product) => {
        const unitPrice = product.unitPrice as number
        const quantity = product.quantity as number
        return {
          nameModel: product.nameModel?.trim() as string,
          specification: product.specification?.trim() as string,
          unitPrice,
          quantity,
          amount: unitPrice * quantity,
        }
      })
      return createOrder({
        contractNo: values.contractNo.trim(),
        buyerName: values.buyerName.trim(),
        products,
        totalPrice: products.reduce((total, product) => total + product.amount, 0),
        settlementMethod: values.settlementMethod.trim(),
        deliveryDate: values.deliveryDate.format('YYYY-MM-DD'),
      })
    },
    onSuccess: async () => {
      message.success('订单新建成功')
      setCreateModalOpen(false)
      createForm.resetFields()
      await queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
    onError: (error) => message.error(getErrorMessage(error, '订单新建失败')),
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

  const selectOrderStatus = (status: OrderOverallStatus): void => {
    const nextStatus = filters.status === status ? undefined : status
    form.setFieldValue('status', nextStatus)
    setFilters((current) => ({ ...current, status: nextStatus }))
  }

  const openCreateOrder = (): void => {
    createForm.resetFields()
    createForm.setFieldsValue({
      products: [{ nameModel: '', specification: '' }],
      settlementMethod: '',
    })
    setCreateModalOpen(true)
  }

  const updateProductAmounts = (_: unknown, values: CreateOrderFormValues): void => {
    const products = (values.products ?? []).map((product) => ({
      ...product,
      amount: (product.unitPrice ?? 0) * (product.quantity ?? 0),
    }))
    const totalPrice = products.reduce((total, product) => total + (product.amount ?? 0), 0)
    const amountsChanged = products.some((product, index) => product.amount !== values.products?.[index]?.amount)
    if (amountsChanged || values.totalPrice !== totalPrice) {
      createForm.setFieldsValue({ products, totalPrice })
    }
  }

  const exportCurrentTable = (): void => {
    const items = ordersQuery.data?.items ?? []
    if (!items.length) {
      message.warning('当前表格暂无可导出数据')
      return
    }
    const headers = ['合同编号', '订单状态', '创建日期', '交付日期', ...stageColumns.map((stageItem) => stageItem.title)]
    const rows = items.map((order) => [
      order.contractNo,
      order.overallStatus === 'pending' ? '未完成' : order.overallStatus === 'partial' ? '部分完成' : '已完成',
      order.createdAt.slice(0, 10),
      order.deliveryDate,
      ...stageColumns.map((stageItem) => {
        const status = order.stages[stageItem.key].status
        return status === 'pending' ? '未完成' : status === 'partial' ? '部分完成' : status === 'completed' ? '已完成' : '已逾期'
      }),
    ])
    const escapeCell = (value: string): string => `"${value.replaceAll('"', '""')}"`
    const csv = [headers, ...rows].map((row) => row.map((value) => escapeCell(String(value))).join(',')).join('\n')
    const downloadUrl = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = `${filters.status ? flowTitleMap[filters.status] : '全部订单流程状态'}_${new Date().toISOString().slice(0, 10)}.csv`
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0)
    message.success(`已导出当前表格 ${items.length} 条订单`)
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
      title: '合同编号',
      dataIndex: 'contractNo',
      key: 'contractNo',
      width: 154,
      fixed: 'left',
      align: 'center',
      render: (contractNo: string) => (
        <ContractNumberLink contractNo={contractNo} className="orders-order-link" />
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
          onClick={openCreateOrder}
        >
          新建订单
        </Button>
      </div>

      <div className="order-stat-grid">
        {statCards.map((card) => {
          const isActive = filters.status === card.key

          return (
          <Card
            className={`order-stat-card stat-${card.className} ${isActive ? 'is-active' : ''}`}
            variant="borderless"
            key={card.key}
            role="button"
            tabIndex={0}
            onClick={() => selectOrderStatus(card.key)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                selectOrderStatus(card.key)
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
              placeholder="搜索合同编号 / 需方"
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
            <div className="orders-flow-title-row">
              <Typography.Title level={4}>{filters.status ? flowTitleMap[filters.status] : '全部订单流程状态'}</Typography.Title>
              <Tooltip title="状态单元格可点击，详细批次和业务记录在右侧抽屉中查看">
                <button type="button" className="orders-flow-help" aria-label="查看流程状态说明"><QuestionCircleOutlined /></button>
              </Tooltip>
            </div>
          </div>
          <Button icon={<FileAddOutlined />} onClick={exportCurrentTable}>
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

      <Modal
        open={createModalOpen}
        title="新建订单"
        width={1080}
        okText="新建订单"
        cancelText="取消"
        confirmLoading={createMutation.isPending}
        onCancel={() => setCreateModalOpen(false)}
        onOk={() => createForm.submit()}
        forceRender
        destroyOnHidden
      >
        <Form<CreateOrderFormValues>
          form={createForm}
          layout="vertical"
          className="create-order-form"
          onValuesChange={updateProductAmounts}
          onFinish={(values) => createMutation.mutate(values)}
        >
          <div className="create-order-base-grid">
            <Form.Item name="contractNo" label="合同编号" rules={[{ required: true, whitespace: true, message: '请输入合同编号' }]}><Input placeholder="请输入合同编号" /></Form.Item>
            <Form.Item name="buyerName" label="需方（公司名称）" rules={[{ required: true, whitespace: true, message: '请输入需方公司名称' }]}><Input placeholder="请输入需方公司名称" /></Form.Item>
            <Form.Item name="deliveryDate" label="交付日期" rules={[{ required: true, message: '请选择交付日期' }]}><DatePicker /></Form.Item>
            <Form.Item name="settlementMethod" label="结算方式" rules={[{ required: true, whitespace: true, message: '请输入结算方式' }]}><Input placeholder="例如：货到付款" /></Form.Item>
          </div>

          <div className="create-order-product-section">
            <div className="create-order-section-heading"><strong>产品明细</strong><span>支持一个合同添加多个产品</span></div>
            <div className="create-order-product-header">
              <span>品名 / 型号</span><span>规格</span><span>单价（元）</span><span>数量</span><span>金额（元）</span><span>操作</span>
            </div>
            <Form.List name="products" rules={[{ validator: async (_, products) => { if (!products?.length) throw new Error('请至少添加一个产品') } }]}>
              {(fields, { add, remove }, { errors }) => (
                <>
                  {fields.map((field) => (
                    <div className="create-order-product-row" key={field.key}>
                      <Form.Item name={[field.name, 'nameModel']} rules={[{ required: true, whitespace: true, message: '请输入品名 / 型号' }]}><Input placeholder="品名 / 型号" /></Form.Item>
                      <Form.Item name={[field.name, 'specification']} rules={[{ required: true, whitespace: true, message: '请输入规格' }]}><Input placeholder="规格" /></Form.Item>
                      <Form.Item name={[field.name, 'unitPrice']} rules={[{ required: true, message: '请输入单价' }]}><InputNumber min={0.01} precision={2} placeholder="0.00" /></Form.Item>
                      <Form.Item name={[field.name, 'quantity']} rules={[{ required: true, message: '请输入数量' }]}><InputNumber min={1} precision={0} placeholder="0" /></Form.Item>
                      <Form.Item name={[field.name, 'amount']}><InputNumber precision={2} disabled /></Form.Item>
                      <Button type="text" danger icon={<DeleteOutlined />} disabled={fields.length === 1} onClick={() => remove(field.name)}>删除</Button>
                    </div>
                  ))}
                  <Form.ErrorList errors={errors} />
                  <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ nameModel: '', specification: '' })}>添加产品</Button>
                </>
              )}
            </Form.List>
          </div>

          <div className="create-order-total-row">
            <Form.Item name="totalPrice" label="总价（元）" rules={[{ required: true, message: '请填写产品信息以计算总价' }]}><InputNumber precision={2} disabled /></Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  )
}

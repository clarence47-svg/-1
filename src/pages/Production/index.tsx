import {
  CheckCircleOutlined,
  FileSearchOutlined,
  InboxOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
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
  Statistic,
  Space,
  Table,
  Tooltip,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useState } from 'react'
import { getProductionOrders, rejectProductionStage } from '../../api/production'
import {
  ProductionManagementDrawer,
  type ProductionDrawerSection,
} from '../../components/production/ProductionManagementDrawer'
import { ProductionOverallStatus } from '../../components/production/ProductionOverallStatus'
import { ProductionStatusCell } from '../../components/production/ProductionStatusCell'
import { ContractNumberLink } from '../../components/contracts/ContractDetailDrawer'
import type {
  ProductionFilterKey,
  ProductionOrderListItem,
  ProductionOrdersQueryParams,
  ProductionRejectStage,
} from '../../types/production'
import { getErrorMessage } from '../../utils/error'
import './Production.css'

interface DateInputValue {
  format: (template: string) => string
}

interface ProductionFilterValues {
  keyword?: string
  dateRange?: [DateInputValue | null, DateInputValue | null]
}

interface ActiveDrawer {
  order: ProductionOrderListItem
  section: ProductionDrawerSection
}

const pageSize = 6

const filterCards = [
  { key: 'pendingMaterial', label: '待领料', icon: <PauseCircleOutlined /> },
  { key: 'producing', label: '生产中', icon: <PlayCircleOutlined /> },
  { key: 'pendingInbound', label: '待入库', icon: <InboxOutlined /> },
  { key: 'completed', label: '生产完成', icon: <CheckCircleOutlined /> },
] as const

export const ProductionPage = () => {
  const { message, modal } = App.useApp()
  const queryClient = useQueryClient()
  const [form] = Form.useForm<ProductionFilterValues>()
  const [filters, setFilters] = useState<ProductionOrdersQueryParams>({ category: 'all', page: 1, pageSize })
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer | null>(null)
  const ordersQuery = useQuery({
    queryKey: ['production-orders', filters],
    queryFn: () => getProductionOrders(filters),
  })
  const rejectMutation = useMutation({
    mutationFn: ({ order, stage }: { order: ProductionOrderListItem; stage: ProductionRejectStage }) =>
      rejectProductionStage(order.id, {
        stage,
        reason: stage === 'material' ? '返回上一阶段技术确认' : '当前阶段审批驳回',
      }),
    onSuccess: async (_, variables) => {
      const successText = variables.stage === 'material'
        ? '已驳回并返回技术确认'
        : variables.stage === 'production' ? '已驳回当前生产阶段' : '已驳回入库申请'
      message.success(successText)
      await queryClient.invalidateQueries({ queryKey: ['production-orders'] })
    },
    onError: (error) => message.error(getErrorMessage(error, '驳回失败')),
  })

  useEffect(() => {
    if (ordersQuery.isError) {
      message.error(getErrorMessage(ordersQuery.error, '生产订单加载失败'))
    }
  }, [message, ordersQuery.error, ordersQuery.isError])

  const selectCategory = (category: ProductionFilterKey): void => {
    setFilters((current) => ({
      ...current,
      category: current.category === category ? 'all' : category,
      page: 1,
    }))
  }

  const activeCategoryLabel = filterCards.find((card) => card.key === filters.category)?.label
  const tableTitle = activeCategoryLabel ? `${activeCategoryLabel}生产订单状态` : '生产订单状态'

  const submitFilters = (values: ProductionFilterValues): void => {
    setFilters((current) => ({
      ...current,
      keyword: values.keyword?.trim() || undefined,
      startDate: values.dateRange?.[0]?.format('YYYY-MM-DD'),
      endDate: values.dateRange?.[1]?.format('YYYY-MM-DD'),
      page: 1,
    }))
  }

  const resetFilters = (): void => {
    form.resetFields()
    setFilters({ category: 'all', page: 1, pageSize })
  }

  const openDrawer = (order: ProductionOrderListItem, section: ProductionDrawerSection): void => {
    setActiveDrawer({ order, section })
  }

  const rejectOrder = (order: ProductionOrderListItem, stage: ProductionRejectStage): void => {
    const stageLabel = stage === 'material' ? '待领料' : stage === 'production' ? '生产中' : '待入库'
    modal.confirm({
      title: `确认驳回${stageLabel}状态？`,
      content: stage === 'material'
        ? `${order.orderNo} 将返回上一阶段技术确认。`
        : `${order.orderNo} 的现有业务记录会保留。`,
      okText: '确认驳回',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: () => rejectMutation.mutateAsync({ order, stage }),
    })
  }

  const getRejectStage = (order: ProductionOrderListItem): ProductionRejectStage => {
    if (filters.category === 'producing') return 'production'
    if (filters.category === 'pendingInbound') return 'inbound'
    if (filters.category === 'pendingMaterial') return 'material'
    if (order.material.status !== 'completed') return 'material'
    if (order.production.status !== 'completed') return 'production'
    return 'inbound'
  }

  const columns: ColumnsType<ProductionOrderListItem> = [
    {
      title: '合同编号', dataIndex: 'orderNo', key: 'orderNo', width: 150, fixed: 'left', align: 'center',
      render: (orderNo: string, order) => (
        <div className="production-order-source">
          <ContractNumberLink contractNo={orderNo} className="production-order-link" />
          {order.sourceLabel && <span>{order.sourceLabel}</span>}
        </div>
      ),
    },
    {
      title: '产品 / 数量', key: 'productQuantity', width: 190, fixed: 'left', align: 'center',
      render: (_, order) => (
        <div className="production-customer-cell">
          <strong>{order.productName}</strong>
          <span>执行数量 {order.executionQuantity}</span>
        </div>
      ),
    },
    {
      title: '状态', key: 'category', width: 126, fixed: 'left', align: 'center',
      render: (_, order) => (
        <ProductionOverallStatus
          category={order.category}
          updatedAt={order.updatedAt}
          onClick={() => openDrawer(order, 'flow')}
        />
      ),
    },
    {
      title: '技术状态', key: 'technicalStatus', width: 126, align: 'center',
      render: (_, order) => (
        <button type="button" className={`production-technical-link is-${order.technicalStatus}`} onClick={() => openDrawer(order, 'technical')}>
          <strong>{order.technicalStatus === 'reconfirm' ? '待重新确认' : '已确认'}</strong>
          <span>{order.technicalStatus === 'reconfirm' ? '等待技术确认' : '资料可读取'}</span>
        </button>
      ),
    },
    {
      title: '领料', key: 'material', width: 126, align: 'center',
      render: (_, order) => <ProductionStatusCell kind="material" status={order.material.status} updatedAt={order.material.updatedAt} onClick={() => openDrawer(order, 'material')} />,
    },
    {
      title: '生产', key: 'production', width: 126, align: 'center',
      render: (_, order) => <ProductionStatusCell kind="production" status={order.production.status} updatedAt={order.production.updatedAt} onClick={() => openDrawer(order, 'production')} />,
    },
    {
      title: '入库申请', key: 'inbound', width: 126, align: 'center',
      render: (_, order) => <ProductionStatusCell kind="inbound" status={order.inbound.status} updatedAt={order.inbound.updatedAt} onClick={() => openDrawer(order, 'inbound')} />,
    },
    {
      title: '异常 / 返工', key: 'exception', width: 126, align: 'center',
      render: (_, order) => <ProductionStatusCell kind="exception" status={order.exception.status} updatedAt={order.exception.updatedAt} onClick={() => openDrawer(order, 'exception')} />,
    },
    {
      title: '操作', key: 'action', width: 150, fixed: 'right', align: 'center',
      render: (_, order) => {
        if (filters.category === 'completed') return <span className="production-empty-action">-</span>
        const canInbound = filters.category === 'producing'
          || filters.category === 'pendingInbound'
          || (filters.category === 'all' && order.production.status !== 'pending' && order.inbound.status !== 'applied')
        return (
          <Space size={4}>
            <Button type="link" danger size="small" onClick={() => rejectOrder(order, getRejectStage(order))}>
              驳回
            </Button>
            {canInbound && (
              <Button type="link" size="small" onClick={() => openDrawer(order, 'inbound')}>
                入库
              </Button>
            )}
          </Space>
        )
      },
    },
  ]

  return (
    <div className="production-page">
      <div className="production-page-heading">
        <div>
          <Typography.Title level={3}>生产管理</Typography.Title>
          <Typography.Paragraph>统一管理订单领料、生产执行、异常返工及入库申请</Typography.Paragraph>
        </div>
      </div>

      <div className="production-stat-grid">
        {filterCards.map((card) => (
          <Card
            key={card.key}
            variant="borderless"
            className={`production-stat-card stat-${card.key} ${filters.category === card.key ? 'is-active' : ''}`}
            onClick={() => selectCategory(card.key)}
          >
            <span className="production-stat-icon">{card.icon}</span>
            <Statistic title={card.label} value={ordersQuery.data?.summary[card.key] ?? 0} loading={ordersQuery.isLoading} />
          </Card>
        ))}
      </div>

      <Card className="production-filter-card" variant="borderless">
        <Form<ProductionFilterValues> form={form} className="production-filter-form" onFinish={submitFilters}>
          <Form.Item name="keyword"><Input allowClear prefix={<SearchOutlined />} placeholder="搜索合同编号 / 产品" /></Form.Item>
          <Form.Item name="dateRange"><DatePicker.RangePicker placeholder={['开始日期', '结束日期']} /></Form.Item>
          <div className="production-filter-actions"><Button type="primary" htmlType="submit" icon={<SearchOutlined />}>查询</Button><Button onClick={resetFilters}>重置</Button></div>
        </Form>
      </Card>

      <Card className="production-table-card" variant="borderless">
        <div className="production-table-heading">
          <div className="production-table-title-row">
            <Typography.Title level={4}>{tableTitle}</Typography.Title>
            <Tooltip title="点击状态查看完整历史，主表只保留当前汇总状态">
              <QuestionCircleOutlined className="production-table-help" aria-label="查看表格说明" />
            </Tooltip>
          </div>
          <div className="production-order-count"><FileSearchOutlined /><span>共 {ordersQuery.data?.total ?? 0} 个订单</span></div>
        </div>
        <Table<ProductionOrderListItem>
          rowKey="id" columns={columns} dataSource={ordersQuery.data?.items ?? []} loading={ordersQuery.isLoading}
          scroll={{ x: 1180 }} className="production-status-table" locale={{ emptyText: '暂无符合条件的生产订单' }}
          pagination={{ current: filters.page, pageSize: filters.pageSize, total: ordersQuery.data?.total ?? 0, showSizeChanger: false, hideOnSinglePage: true, showTotal: (total) => `共 ${total} 条`, onChange: (page) => setFilters((current) => ({ ...current, page })) }}
        />
      </Card>

      <ProductionManagementDrawer
        open={Boolean(activeDrawer)}
        order={activeDrawer?.order ?? null}
        section={activeDrawer?.section ?? 'overview'}
        onClose={() => setActiveDrawer(null)}
        onSectionChange={(section) => setActiveDrawer((current) => current ? { ...current, section } : current)}
      />
    </div>
  )
}

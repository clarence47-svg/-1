import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileSearchOutlined,
  QuestionCircleOutlined,
  PauseCircleOutlined,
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
  Tooltip,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useState } from 'react'
import { getTechnicalPreparations } from '../../api/technicalPreparations'
import {
  TechnicalPreparationDrawer,
  type TechnicalDrawerSection,
} from '../../components/technical/TechnicalPreparationDrawer'
import { TechnicalStatusCell } from '../../components/TechnicalStatusCell'
import { ContractNumberLink } from '../../components/contracts/ContractDetailDrawer'
import type {
  TechnicalPreparationListItem,
  TechnicalPreparationQueryParams,
  TechnicalPreparationStatus,
  TechnicalSectionStatus,
} from '../../types/technicalPreparation'
import { getErrorMessage } from '../../utils/error'
import './TechnicalPreparation.css'

interface DateInputValue {
  format: (template: string) => string
}

interface TechnicalFilterValues {
  keyword?: string
  status?: TechnicalPreparationStatus
  owner?: string
  drawingStatus?: TechnicalSectionStatus
  dateRange?: [DateInputValue | null, DateInputValue | null]
}

const pageSize = 6

const statCards = [
  { key: 'pending', label: '待确认', icon: <PauseCircleOutlined /> },
  { key: 'inProgress', label: '确认中', icon: <ClockCircleOutlined /> },
  { key: 'confirmed', label: '已确认', icon: <CheckCircleOutlined /> },
] as const

const statusTitles: Record<TechnicalPreparationStatus, string> = {
  pending: '待确认技术准备状态',
  inProgress: '确认中技术准备状态',
  confirmed: '已确认技术准备状态',
}

interface ActiveTechnicalDrawer {
  orderId: string
  section: TechnicalDrawerSection
}

export const TechnicalPreparationPage = () => {
  const { message } = App.useApp()
  const [form] = Form.useForm<TechnicalFilterValues>()
  const [filters, setFilters] = useState<TechnicalPreparationQueryParams>({
    page: 1,
    pageSize,
  })
  const [activeDrawer, setActiveDrawer] = useState<ActiveTechnicalDrawer | null>(null)
  const preparationsQuery = useQuery({
    queryKey: ['technical-preparations', filters],
    queryFn: () => getTechnicalPreparations(filters),
  })

  useEffect(() => {
    if (preparationsQuery.isError) {
      message.error(getErrorMessage(preparationsQuery.error, '技术准备数据加载失败'))
    }
  }, [message, preparationsQuery.error, preparationsQuery.isError])

  const submitFilters = (values: TechnicalFilterValues): void => {
    setFilters({
      keyword: values.keyword?.trim() || undefined,
      status: values.status,
      owner: values.owner,
      drawingStatus: values.drawingStatus,
      startDate: values.dateRange?.[0]?.format('YYYY-MM-DD'),
      endDate: values.dateRange?.[1]?.format('YYYY-MM-DD'),
      page: 1,
      pageSize,
    })
  }

  const resetFilters = (): void => {
    form.resetFields()
    setFilters({ page: 1, pageSize })
  }

  const selectStatus = (status: TechnicalPreparationStatus): void => {
    if (filters.status === status) {
      resetFilters()
      return
    }
    form.resetFields()
    form.setFieldValue('status', status)
    setFilters({ status, page: 1, pageSize })
  }

  const openDrawer = (orderId: string, section: TechnicalDrawerSection): void => {
    setActiveDrawer({ orderId, section })
  }

  const tableTitle = filters.status ? statusTitles[filters.status] : '全部技术准备状态'

  const columns: ColumnsType<TechnicalPreparationListItem> = [
    {
      title: '合同编号',
      dataIndex: 'orderNo',
      key: 'orderNo',
      width: 150,
      fixed: 'left',
      align: 'center',
      render: (orderNo: string, order) => (
        <div className="technical-order-source">
          <ContractNumberLink contractNo={orderNo} className="technical-order-link" />
          {order.sourceLabel && <span>{order.sourceLabel}</span>}
        </div>
      ),
    },
    {
      title: '产品',
      key: 'product',
      width: 190,
      fixed: 'left',
      align: 'center',
      render: (_, order) => (
        <div className="technical-product-cell">
          <strong>{order.productName}</strong>
          <span>执行数量 {order.executionQuantity}</span>
        </div>
      ),
    },
    {
      title: '技术状态',
      key: 'status',
      width: 128,
      fixed: 'left',
      align: 'center',
      render: (_, order) => (
        <TechnicalStatusCell
          status={order.status}
          updatedAt={order.updatedAt}
          onClick={() => openDrawer(order.id, 'overview')}
        />
      ),
    },
    {
      title: '原材料',
      key: 'materialStatus',
      width: 128,
      align: 'center',
      render: (_, order) => (
        <TechnicalStatusCell
          status={order.materialStatus}
          updatedAt={order.materialUpdatedAt}
          onClick={() => openDrawer(order.id, 'materials')}
        />
      ),
    },
    {
      title: '图纸',
      key: 'drawingStatus',
      width: 128,
      align: 'center',
      render: (_, order) => (
        <TechnicalStatusCell
          status={order.drawingStatus}
          updatedAt={order.drawingUpdatedAt}
          onClick={() => openDrawer(order.id, 'drawings')}
        />
      ),
    },
    {
      title: '负责人',
      dataIndex: 'owner',
      key: 'owner',
      width: 86,
      align: 'center',
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 136,
      align: 'center',
      render: (updatedAt: string) => <span className="technical-date-cell">{updatedAt.slice(5)}</span>,
    },
    {
      title: '操作',
      key: 'action',
      width: 84,
      fixed: 'right',
      align: 'center',
      render: (_, order) => {
        const canConfirm = order.status === 'inProgress'
          && order.materialStatus === 'confirmed'
          && order.drawingStatus === 'confirmed'
        return order.status === 'confirmed'
          ? <Button type="link" size="small" onClick={() => openDrawer(order.id, 'overview')}>查看</Button>
          : canConfirm
            ? <Button type="link" size="small" onClick={() => openDrawer(order.id, 'overview')}>确认</Button>
            : <span className="technical-empty-value">-</span>
      },
    },
  ]

  return (
    <div className="technical-page">
      <div className="technical-page-heading">
        <div>
          <Typography.Title level={3}>技术准备</Typography.Title>
          <Typography.Paragraph>确认订单生产所需原材料及图纸资料</Typography.Paragraph>
        </div>
      </div>

      <div className="technical-stat-grid">
        {statCards.map((card) => (
          <Card
            key={card.key}
            variant="borderless"
            className={`technical-stat-card stat-${card.key} ${filters.status === card.key ? 'is-active' : ''}`}
            onClick={() => selectStatus(card.key)}
          >
            <span className="technical-stat-icon">{card.icon}</span>
            <Statistic
              title={card.label}
              value={preparationsQuery.data?.summary?.[card.key] ?? 0}
              loading={preparationsQuery.isLoading}
            />
          </Card>
        ))}
      </div>

      <Card className="technical-filter-card" variant="borderless">
        <Form<TechnicalFilterValues>
          form={form}
          className="technical-filter-form"
          onFinish={submitFilters}
        >
          <Form.Item name="keyword">
            <Input allowClear prefix={<SearchOutlined />} placeholder="搜索合同编号 / 产品" />
          </Form.Item>
          <Form.Item name="status">
            <Select
              allowClear
              placeholder="技术状态"
              options={statCards.map((item) => ({ value: item.key, label: item.label }))}
            />
          </Form.Item>
          <Form.Item name="owner">
            <Select
              allowClear
              placeholder="技术负责人"
              options={['张工', '刘工', '王工', '陈工'].map((owner) => ({ value: owner, label: owner }))}
            />
          </Form.Item>
          <Form.Item name="drawingStatus">
            <Select
              allowClear
              placeholder="图纸状态"
              options={[
                { value: 'pending', label: '待确认' },
                { value: 'partial', label: '部分确认' },
                { value: 'confirmed', label: '已确认' },
              ]}
            />
          </Form.Item>
          <Form.Item name="dateRange">
            <DatePicker.RangePicker placeholder={['开始日期', '结束日期']} />
          </Form.Item>
          <div className="technical-filter-actions">
            <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>查询</Button>
            <Button onClick={resetFilters}>重置</Button>
          </div>
        </Form>
      </Card>

      <Card className="technical-table-card" variant="borderless">
        <div className="technical-table-heading">
          <div className="technical-table-title-row">
            <Typography.Title level={4}>{tableTitle}</Typography.Title>
            <Tooltip title="点击合同编号查看订单详细信息；点击技术、原材料或图纸状态查看对应业务详情。再次点击已选中的顶部卡片可恢复全部订单。">
              <QuestionCircleOutlined className="technical-table-help" />
            </Tooltip>
          </div>
          <div className="technical-table-count">
            <FileSearchOutlined /> 共 {preparationsQuery.data?.total ?? 0} 个订单
          </div>
        </div>
        <Table<TechnicalPreparationListItem>
          rowKey="id"
          columns={columns}
          dataSource={preparationsQuery.data?.items ?? []}
          loading={preparationsQuery.isLoading}
          scroll={{ x: 1090 }}
          className="technical-status-table"
          locale={{ emptyText: '暂无符合条件的技术准备订单' }}
          pagination={{
            current: filters.page,
            pageSize: filters.pageSize,
            total: preparationsQuery.data?.total ?? 0,
            showSizeChanger: false,
            hideOnSinglePage: true,
            showTotal: (total) => `共 ${total} 条订单`,
            onChange: (page) => setFilters((current) => ({ ...current, page })),
          }}
        />
      </Card>

      <TechnicalPreparationDrawer
        open={Boolean(activeDrawer)}
        orderId={activeDrawer?.orderId ?? null}
        section={activeDrawer?.section ?? 'overview'}
        onClose={() => setActiveDrawer(null)}
      />
    </div>
  )
}

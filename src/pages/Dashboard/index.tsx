import {
  AuditOutlined,
  ClockCircleOutlined,
  CreditCardOutlined,
  DeliveredProcedureOutlined,
  DollarOutlined,
  FileProtectOutlined,
  InboxOutlined,
  LoadingOutlined,
  ReconciliationOutlined,
  SendOutlined,
  ToolOutlined,
} from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import {
  App,
  Badge,
  Button,
  Card,
  Empty,
  Skeleton,
  Space,
  Table,
  Tabs,
  Tag,
  Timeline,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { ReactNode } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { getDashboard } from '../../api/dashboard'
import { DepartmentChart } from '../../components/DepartmentChart'
import { ContractNumberLink } from '../../components/contracts/ContractDetailDrawer'
import type {
  BusinessReminder,
  DashboardSummary,
  ReminderCategory,
  ReminderPriority,
} from '../../types/dashboard'
import { getErrorMessage } from '../../utils/error'
import './Dashboard.css'

interface SummaryCardConfig {
  key: keyof DashboardSummary
  label: string
  hint: string
  icon: ReactNode
  tone?: 'primary' | 'danger' | 'warning'
}

type ReminderTabKey = 'all' | ReminderCategory

const summaryCards: SummaryCardConfig[] = [
  { key: 'pendingApproval', label: '待审批', hint: '需要管理员处理', icon: <AuditOutlined />, tone: 'primary' },
  { key: 'pendingTechnical', label: '待技术确认', hint: '等待技术评审', icon: <FileProtectOutlined /> },
  { key: 'pendingMaterial', label: '待领料', hint: '等待生产领料', icon: <DeliveredProcedureOutlined /> },
  { key: 'producing', label: '生产中', hint: '正在执行生产', icon: <LoadingOutlined /> },
  { key: 'pendingInbound', label: '待入库', hint: '等待仓库入库', icon: <InboxOutlined /> },
  { key: 'pendingOutbound', label: '待发货', hint: '等待安排发货', icon: <SendOutlined /> },
  { key: 'pendingReceivable', label: '待收款', hint: '应收款待跟进', icon: <CreditCardOutlined /> },
  { key: 'overdueReceivable', label: '逾期款', hint: '需优先跟进', icon: <DollarOutlined />, tone: 'danger' },
  { key: 'pendingInvoice', label: '待开票', hint: '等待开票处理', icon: <ReconciliationOutlined /> },
  { key: 'afterSales', label: '售后处理中', hint: '包含异常事项', icon: <ToolOutlined />, tone: 'warning' },
]

const reminderTabs: Array<{ key: ReminderTabKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'approval', label: '审批' },
  { key: 'production', label: '生产' },
  { key: 'warehouse', label: '仓库' },
  { key: 'finance', label: '财务' },
  { key: 'afterSales', label: '售后' },
]

const priorityDisplay: Record<ReminderPriority, { label: string; color: string }> = {
  high: { label: '紧急', color: 'error' },
  medium: { label: '普通', color: 'processing' },
  low: { label: '低', color: 'default' },
}

const activityColors = {
  blue: '#246bfd',
  green: '#26a269',
  orange: '#d98b25',
  gray: '#98a2b3',
}

export const DashboardPage = () => {
  const { message } = App.useApp()
  const [activeTab, setActiveTab] = useState<ReminderTabKey>('all')
  const dashboardQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: getDashboard,
  })

  useEffect(() => {
    if (dashboardQuery.isError) {
      message.error(getErrorMessage(dashboardQuery.error, '工作台数据加载失败'))
    }
  }, [dashboardQuery.error, dashboardQuery.isError, message])

  const filteredReminders = useMemo(() => {
    if (!dashboardQuery.data) {
      return []
    }

    if (activeTab === 'all') {
      return dashboardQuery.data.reminders
    }

    return dashboardQuery.data.reminders.filter((item) => item.category === activeTab)
  }, [activeTab, dashboardQuery.data])

  const openFeature = (label: string): void => {
    message.info(`${label}功能开发中`)
  }

  const reminderColumns: ColumnsType<BusinessReminder> = [
    {
      title: '优先级',
      dataIndex: 'priority',
      width: 88,
      render: (priority: ReminderPriority) => (
        <Tag color={priorityDisplay[priority].color}>{priorityDisplay[priority].label}</Tag>
      ),
    },
    {
      title: '合同编号',
      dataIndex: 'orderNo',
      width: 138,
      render: (orderNo: string, record) => <div className="dashboard-order-source"><ContractNumberLink contractNo={orderNo} className="order-number" />{record.sourceLabel && <small>{record.sourceLabel}</small>}</div>,
    },
    {
      title: '提醒类型',
      dataIndex: 'type',
      width: 112,
      render: (type: string, record) => (
        <Space size={7}>
          <Badge status={record.priority === 'high' ? 'error' : 'processing'} />
          <span>{type}</span>
        </Space>
      ),
    },
    {
      title: '提醒内容',
      dataIndex: 'content',
      ellipsis: true,
      render: (content: string) => <span className="reminder-content">{content}</span>,
    },
    {
      title: '负责人/部门',
      dataIndex: 'owner',
      width: 116,
      render: (owner: string) => <Tag className="owner-tag">{owner}</Tag>,
    },
    {
      title: '时间',
      dataIndex: 'time',
      width: 120,
      render: (time: string) => <span className="reminder-time">{time}</span>,
    },
    {
      title: '操作',
      dataIndex: 'action',
      width: 76,
      fixed: 'right',
      render: (action: string, record) => (
        <Button
          type="link"
          size="small"
          onClick={(event) => {
            event.stopPropagation()
            openFeature(`${record.orderNo} ${action}`)
          }}
        >
          {action}
        </Button>
      ),
    },
  ]

  if (dashboardQuery.isLoading) {
    return (
      <div className="dashboard-loading" aria-label="工作台加载中">
        <Skeleton active paragraph={{ rows: 1 }} />
        <div className="loading-card-grid">
          {Array.from({ length: 10 }).map((_, index) => (
            <Skeleton.Button key={index} active block />
          ))}
        </div>
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    )
  }

  if (!dashboardQuery.data) {
    return (
      <div className="page-card dashboard-empty">
        <Empty description="工作台数据暂不可用">
          <Button type="primary" onClick={() => void dashboardQuery.refetch()}>
            重新加载
          </Button>
        </Empty>
      </div>
    )
  }

  const data = dashboardQuery.data

  return (
    <div className="dashboard-page">
      <section className="dashboard-section">
        <div className="section-heading">
          <div>
            <Typography.Title level={4}>核心待办</Typography.Title>
            <Typography.Text type="secondary">聚合今日需要关注的业务节点</Typography.Text>
          </div>
          <span className="data-status"><span /> 数据已同步</span>
        </div>

        <div className="summary-grid">
          {summaryCards.map((item) => (
            <button
              type="button"
              key={item.key}
              className={`summary-card ${item.tone ? `summary-card-${item.tone}` : ''}`}
              onClick={() => openFeature(item.label)}
            >
              <span className="summary-icon">{item.icon}</span>
              <span className="summary-body">
                <span className="summary-label">{item.label}</span>
                <strong>{data.summary[item.key]}</strong>
                <span className="summary-hint">{item.hint}</span>
              </span>
              <span className="summary-arrow">→</span>
            </button>
          ))}
        </div>
      </section>

      <section className="dashboard-section">
        <Card className="dashboard-card reminder-card" variant="borderless">
          <div className="card-heading">
            <div>
              <Typography.Title level={4}>业务提醒 / 待办</Typography.Title>
              <Typography.Text type="secondary">优先处理审批、逾期和异常事项</Typography.Text>
            </div>
            <Button type="link" onClick={() => openFeature('全部待办')}>查看全部</Button>
          </div>

          <Tabs
            activeKey={activeTab}
            onChange={(key) => setActiveTab(key as ReminderTabKey)}
            items={reminderTabs.map((tab) => ({
              key: tab.key,
              label: tab.label,
            }))}
          />

          <Table<BusinessReminder>
            rowKey="id"
            columns={reminderColumns}
            dataSource={filteredReminders}
            pagination={false}
            size="middle"
            scroll={{ x: 980 }}
            locale={{ emptyText: '当前分类暂无待办事项' }}
            rowClassName="clickable-table-row"
            onRow={(record) => ({
              onClick: () => openFeature(`${record.orderNo} 详情`),
            })}
          />
        </Card>
      </section>

      <section className="dashboard-bottom-grid">
        <Card className="dashboard-card department-card" variant="borderless">
          <div className="card-heading compact-heading">
            <div>
              <Typography.Title level={4}>部门待办概览</Typography.Title>
              <Typography.Text type="secondary">各部门待处理与异常数量</Typography.Text>
            </div>
          </div>
          <DepartmentChart data={data.departmentSummary} />
        </Card>

        <Card className="dashboard-card activity-card" variant="borderless">
          <div className="card-heading compact-heading">
            <div>
              <Typography.Title level={4}>最近业务动态</Typography.Title>
              <Typography.Text type="secondary">全流程关键操作记录</Typography.Text>
            </div>
            <ClockCircleOutlined className="heading-icon" />
          </div>
          <Timeline
            className="activity-timeline"
            items={data.activities.map((activity) => ({
              color: activityColors[activity.tone],
              children: (
                <div className="activity-item">
                  <span className="activity-main">
                    <span className="dashboard-order-source"><ContractNumberLink contractNo={activity.orderNo} />{activity.sourceLabel && <small>{activity.sourceLabel}</small>}</span>
                    <span>{activity.content}</span>
                  </span>
                  <time>{activity.time}</time>
                </div>
              ),
            }))}
          />
        </Card>
      </section>
    </div>
  )
}

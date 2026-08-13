import {
  AuditOutlined,
  BankOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  DownloadOutlined,
  EditOutlined,
  FileProtectOutlined,
  HistoryOutlined,
  LockOutlined,
  MinusCircleOutlined,
  PlusCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  UserOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  App,
  Avatar,
  Button,
  Card,
  Checkbox,
  Divider,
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
  Tag,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useMemo, useState } from 'react'
import {
  confirmSalaryRecord,
  createSalaryAdjustment,
  getSalaryMeta,
  getSalaryRecord,
  getSalaryRecords,
  getSalarySummary,
  paySalaryRecord,
  recalculateSalaryRecord,
  rejectSalaryRecord,
  reviewSalaryRecord,
  updateSalaryRecord,
} from '../../api/salary'
import type {
  SalaryAdjustmentInput,
  SalaryConfirmationInput,
  SalaryEditableFields,
  SalaryPaymentInput,
  SalaryQueryParams,
  SalaryRecord,
  SalaryRejectInput,
  SalaryReviewInput,
  SalaryStatus,
} from '../../types/salary'
import { getAuthUser } from '../../utils/auth'
import { getErrorMessage } from '../../utils/error'
import './Salary.css'

const pageSize = 10

interface SalaryFilterValues {
  salaryMonth: string
  keyword?: string
  department?: string
  salaryStatus?: SalaryStatus
}

interface SalaryAdjustmentFormValues extends Omit<SalaryAdjustmentInput, 'operator'> {}

interface SalaryReviewFormValues extends Omit<SalaryReviewInput, 'operator'> {}

interface SalaryConfirmationFormValues extends Omit<SalaryConfirmationInput, 'operator'> {}

interface SalaryRejectFormValues extends Omit<SalaryRejectInput, 'operator'> {}

interface SalaryPaymentFormValues extends Omit<SalaryPaymentInput, 'operator'> {}

type SalaryWorkflowAction = 'review' | 'confirm' | 'reject' | 'payment'

const salaryStatusMeta: Record<SalaryStatus, { label: string; color: string; className: string }> = {
  pending_review: { label: '待核对', color: 'warning', className: 'pending-review' },
  pending_confirmation: { label: '待确认', color: 'processing', className: 'pending-confirmation' },
  pending_payment: { label: '待发工资', color: 'purple', className: 'pending-payment' },
  paid: { label: '已发工资', color: 'success', className: 'paid' },
}

const salaryStatusDescriptions: Record<SalaryStatus, string> = {
  pending_review: '人事部核对天数与考勤',
  pending_confirmation: '管理员填写补贴并确认',
  pending_payment: '财务登记工资发放',
  paid: '工资已完成发放',
}

const formatCurrency = (value: number): string =>
  new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)

const formatDeduction = (value: number): string => value ? `-${formatCurrency(value)}` : formatCurrency(0)

const formatMonth = (month: string): string => {
  const [year, value] = month.split('-')
  return `${year}年${value}月`
}

const currentDateValue = (): string => {
  const date = new Date()
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const bonusAndAllowanceTotal = (record: SalaryRecord): number =>
  record.fullAttendanceBonus
    + record.housingAllowance
    + record.mealAllowance
    + record.variableAllowance
    + record.holidayAllowance
    + record.otherBonus
    + record.otherAllowance

const overtimePayTotal = (record: SalaryRecord): number =>
  record.normalOvertimePay + record.holidayOvertimePay

const statusTag = (status: SalaryStatus, onClick?: () => void) => {
  const meta = salaryStatusMeta[status]
  if (!onClick) return <Tag color={meta.color}>{meta.label}</Tag>
  return (
    <button type="button" className={`salary-status-button is-${meta.className}`} onClick={onClick}>
      <span />
      {meta.label}
    </button>
  )
}

const salaryStatusCard = (status: SalaryStatus, updatedAt: string, onClick: () => void) => {
  const meta = salaryStatusMeta[status]
  return (
    <button
      type="button"
      className={`salary-status-card is-${meta.className}`}
      onClick={onClick}
      aria-label={`${meta.label}，最近更新时间 ${updatedAt}`}
    >
      <strong>{meta.label}</strong>
      <span>{updatedAt ? updatedAt.slice(5, 16) : '暂无更新'}</span>
    </button>
  )
}

const MoneyLine = ({
  label,
  value,
  tone = 'default',
  description,
}: {
  label: string
  value: number
  tone?: 'default' | 'addition' | 'deduction' | 'total'
  description?: string
}) => (
  <div className={`salary-slip-line tone-${tone}`}>
    <div>
      <span>{label}</span>
      {description && <small>{description}</small>}
    </div>
    <strong>
      {tone === 'deduction' ? formatDeduction(value) : tone === 'addition' && value > 0 ? `+${formatCurrency(value)}` : formatCurrency(value)}
    </strong>
  </div>
)

const ReadonlyAttendanceLine = ({ label, value, unit }: { label: string; value: number; unit: string }) => (
  <div className="salary-slip-line is-attendance-source">
    <div>
      <span>{label}</span>
      <small>来源：出勤记录</small>
    </div>
    <strong>{value}{unit}</strong>
  </div>
)

const editFieldGroups: Array<{
  title: string
  fields: Array<{ name: keyof SalaryEditableFields; label: string }>
}> = [
  {
    title: '应发项目',
    fields: [
      { name: 'baseSalary', label: '基本工资' },
      { name: 'fullAttendanceBonus', label: '全勤奖' },
      { name: 'housingAllowance', label: '房补' },
      { name: 'mealAllowance', label: '餐补' },
      { name: 'variableAllowance', label: '浮动补贴' },
      { name: 'holidayAllowance', label: '过节费' },
      { name: 'otherBonus', label: '其他奖金' },
      { name: 'otherAllowance', label: '其他补贴' },
    ],
  },
  {
    title: '五险一金及税费',
    fields: [
      { name: 'pensionInsurance', label: '养老保险' },
      { name: 'medicalInsurance', label: '医疗保险' },
      { name: 'unemploymentInsurance', label: '失业保险' },
      { name: 'housingProvidentFund', label: '住房公积金' },
      { name: 'otherSocialDeduction', label: '其他代缴' },
      { name: 'personalIncomeTax', label: '个税' },
    ],
  },
]

export const SalaryPage = () => {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const operator = getAuthUser()?.name ?? '系统管理员'
  const [filterForm] = Form.useForm<SalaryFilterValues>()
  const [editForm] = Form.useForm<SalaryEditableFields>()
  const [adjustmentForm] = Form.useForm<SalaryAdjustmentFormValues>()
  const [reviewForm] = Form.useForm<SalaryReviewFormValues>()
  const [confirmationForm] = Form.useForm<SalaryConfirmationFormValues>()
  const [rejectForm] = Form.useForm<SalaryRejectFormValues>()
  const [paymentForm] = Form.useForm<SalaryPaymentFormValues>()
  const [selectedSalaryId, setSelectedSalaryId] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [adjustmentOpen, setAdjustmentOpen] = useState(false)
  const [workflowAction, setWorkflowAction] = useState<SalaryWorkflowAction | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [activeStatusCard, setActiveStatusCard] = useState<SalaryStatus | null>(null)
  const [filters, setFilters] = useState<SalaryQueryParams>({
    salaryMonth: '2026-08',
    page: 1,
    pageSize,
  })

  const metaQuery = useQuery({ queryKey: ['salary-meta'], queryFn: getSalaryMeta })
  const summaryQuery = useQuery({
    queryKey: ['salary-summary', filters.salaryMonth],
    queryFn: () => getSalarySummary(filters.salaryMonth),
  })
  const recordsQuery = useQuery({
    queryKey: ['salary-records', filters],
    queryFn: () => getSalaryRecords(filters),
  })
  const detailQuery = useQuery({
    queryKey: ['salary-detail', selectedSalaryId],
    queryFn: () => getSalaryRecord(selectedSalaryId!),
    enabled: Boolean(selectedSalaryId),
  })

  const invalidateSalary = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['salary-summary'] }),
      queryClient.invalidateQueries({ queryKey: ['salary-records'] }),
      queryClient.invalidateQueries({ queryKey: ['salary-detail'] }),
    ])
  }

  const editMutation = useMutation({
    mutationFn: (values: SalaryEditableFields) => updateSalaryRecord(selectedSalaryId!, values),
    onSuccess: async () => {
      message.success('工资项目已保存，金额已重新汇总')
      setEditing(false)
      await invalidateSalary()
    },
    onError: (error) => message.error(getErrorMessage(error, '工资项目保存失败')),
  })

  const adjustmentMutation = useMutation({
    mutationFn: (values: SalaryAdjustmentFormValues) => createSalaryAdjustment(selectedSalaryId!, {
      ...values,
      operator,
    }),
    onSuccess: async () => {
      message.success('人工调整记录已创建，未直接改写最终工资')
      setAdjustmentOpen(false)
      adjustmentForm.resetFields()
      await invalidateSalary()
    },
    onError: (error) => message.error(getErrorMessage(error, '人工调整创建失败')),
  })

  const recalculateMutation = useMutation({
    mutationFn: () => recalculateSalaryRecord(selectedSalaryId!, { operator }),
    onSuccess: async () => {
      message.success('已按出勤记录与当前薪资规则重新计算')
      await invalidateSalary()
    },
    onError: (error) => message.error(getErrorMessage(error, '薪资重新计算失败')),
  })

  const reviewMutation = useMutation({
    mutationFn: (values: SalaryReviewFormValues) => reviewSalaryRecord(selectedSalaryId!, {
      ...values,
      operator,
    }),
    onSuccess: async () => {
      message.success('考勤已核对，工资条进入待确认')
      setWorkflowAction(null)
      reviewForm.resetFields()
      await invalidateSalary()
    },
    onError: (error) => message.error(getErrorMessage(error, '考勤核对提交失败')),
  })

  const confirmMutation = useMutation({
    mutationFn: (values: SalaryConfirmationFormValues) => confirmSalaryRecord(selectedSalaryId!, {
      ...values,
      operator,
    }),
    onSuccess: async () => {
      message.success('薪资已保存确认并冻结工资条，等待财务发工资')
      setEditing(false)
      setWorkflowAction(null)
      confirmationForm.resetFields()
      await invalidateSalary()
    },
    onError: (error) => message.error(getErrorMessage(error, '薪资确认失败')),
  })

  const rejectMutation = useMutation({
    mutationFn: (values: SalaryRejectFormValues) => rejectSalaryRecord(selectedSalaryId!, {
      ...values,
      operator,
    }),
    onSuccess: async () => {
      message.success('工资条已驳回至待核对')
      setWorkflowAction(null)
      rejectForm.resetFields()
      await invalidateSalary()
    },
    onError: (error) => message.error(getErrorMessage(error, '工资条驳回失败')),
  })

  const payMutation = useMutation({
    mutationFn: (values: SalaryPaymentFormValues) => paySalaryRecord(selectedSalaryId!, {
      ...values,
      operator,
    }),
    onSuccess: async () => {
      message.success('工资已发放并保存付款信息')
      setWorkflowAction(null)
      paymentForm.resetFields()
      await invalidateSalary()
    },
    onError: (error) => message.error(getErrorMessage(error, '工资发放登记失败')),
  })

  useEffect(() => {
    if (metaQuery.data && !filterForm.getFieldValue('salaryMonth')) {
      filterForm.setFieldValue('salaryMonth', metaQuery.data.months[0])
    }
  }, [filterForm, metaQuery.data])

  useEffect(() => {
    if (detailQuery.data && editing) {
      const detail = detailQuery.data
      editForm.setFieldsValue({
        baseSalary: detail.baseSalary,
        fullAttendanceBonus: detail.fullAttendanceBonus,
        housingAllowance: detail.housingAllowance,
        mealAllowance: detail.mealAllowance,
        variableAllowance: detail.variableAllowance,
        holidayAllowance: detail.holidayAllowance,
        otherBonus: detail.otherBonus,
        otherAllowance: detail.otherAllowance,
        pensionInsurance: detail.pensionInsurance,
        medicalInsurance: detail.medicalInsurance,
        unemploymentInsurance: detail.unemploymentInsurance,
        housingProvidentFund: detail.housingProvidentFund,
        otherSocialDeduction: detail.otherSocialDeduction,
        personalIncomeTax: detail.personalIncomeTax,
      })
    }
  }, [detailQuery.data, editForm, editing])

  useEffect(() => {
    const detail = detailQuery.data
    if (!detail || !workflowAction) return
    if (workflowAction === 'review') {
      reviewForm.setFieldsValue({ attendanceConfirmed: false, reviewNote: detail.reviewNote })
    }
    if (workflowAction === 'confirm') {
      confirmationForm.setFieldsValue({
        variableAllowance: detail.variableAllowance,
        otherBonus: detail.otherBonus,
        otherAllowance: detail.otherAllowance,
        confirmationNote: detail.confirmationNote,
      })
    }
    if (workflowAction === 'payment') {
      paymentForm.setFieldsValue({
        actualPaidAmount: detail.netSalary,
        paymentDate: currentDateValue(),
        paymentMethod: 'bank_transfer',
        paymentAccount: '公司基本户（尾号 6628）',
        bankTransactionNo: '',
        paymentRemark: '',
      })
    }
  }, [confirmationForm, detailQuery.data, paymentForm, reviewForm, workflowAction])

  useEffect(() => {
    if (recordsQuery.isError) message.error(getErrorMessage(recordsQuery.error, '薪资记录加载失败'))
  }, [message, recordsQuery.error, recordsQuery.isError])

  const summaryCards = useMemo(() => {
    const summary = summaryQuery.data
    return [
      {
        key: 'pending_review' as SalaryStatus,
        label: '待核对',
        description: salaryStatusDescriptions.pending_review,
        value: summary?.pendingReviewCount ?? 0,
        suffix: '份',
        icon: <AuditOutlined />,
        className: 'pending-review',
      },
      {
        key: 'pending_confirmation' as SalaryStatus,
        label: '待确认',
        description: salaryStatusDescriptions.pending_confirmation,
        value: summary?.pendingConfirmationCount ?? 0,
        suffix: '份',
        icon: <FileProtectOutlined />,
        className: 'pending-confirmation',
      },
      {
        key: 'pending_payment' as SalaryStatus,
        label: '待发工资',
        description: salaryStatusDescriptions.pending_payment,
        value: summary?.pendingPaymentCount ?? 0,
        suffix: '份',
        icon: <WalletOutlined />,
        className: 'pending-payment',
      },
      {
        key: 'paid' as SalaryStatus,
        label: '已发工资',
        description: salaryStatusDescriptions.paid,
        value: summary?.paidCount ?? 0,
        suffix: '份',
        icon: <CheckCircleOutlined />,
        className: 'paid',
      },
    ]
  }, [summaryQuery.data])

  const openSalaryDrawer = (record: SalaryRecord): void => {
    setSelectedSalaryId(record.id)
    setDrawerOpen(true)
    setEditing(false)
  }

  const closeSalaryDrawer = (): void => {
    setDrawerOpen(false)
    setSelectedSalaryId(null)
    setEditing(false)
    setAdjustmentOpen(false)
    setWorkflowAction(null)
    editForm.resetFields()
    adjustmentForm.resetFields()
    reviewForm.resetFields()
    confirmationForm.resetFields()
    rejectForm.resetFields()
    paymentForm.resetFields()
  }

  const submitFilters = (values: SalaryFilterValues): void => {
    setActiveStatusCard(values.salaryStatus ?? null)
    setFilters({
      salaryMonth: values.salaryMonth,
      keyword: values.keyword?.trim() || undefined,
      department: values.department,
      salaryStatus: values.salaryStatus,
      page: 1,
      pageSize,
    })
  }

  const resetFilters = (): void => {
    const salaryMonth = metaQuery.data?.months[0] ?? '2026-08'
    filterForm.setFieldsValue({ salaryMonth, keyword: undefined, department: undefined, salaryStatus: undefined })
    setActiveStatusCard(null)
    setFilters({ salaryMonth, page: 1, pageSize })
  }

  const selectStatusCard = (status: SalaryStatus): void => {
    const nextStatus = activeStatusCard === status ? null : status
    setActiveStatusCard(nextStatus)
    filterForm.setFieldValue('salaryStatus', nextStatus ?? undefined)
    setFilters((current) => ({ ...current, salaryStatus: nextStatus ?? undefined, page: 1 }))
  }

  const openWorkflowAction = (record: SalaryRecord, action: SalaryWorkflowAction): void => {
    setSelectedSalaryId(record.id)
    setDrawerOpen(false)
    setEditing(false)
    setWorkflowAction(action)
  }

  const closeWorkflowAction = (): void => {
    setWorkflowAction(null)
    if (!drawerOpen) setSelectedSalaryId(null)
    reviewForm.resetFields()
    confirmationForm.resetFields()
    rejectForm.resetFields()
    paymentForm.resetFields()
  }

  const actionButtons = (record: SalaryRecord) => {
    if (record.salaryStatus === 'pending_review') {
      return <Button type="link" size="small" onClick={() => openWorkflowAction(record, 'review')}>核对</Button>
    }
    if (record.salaryStatus === 'pending_confirmation') {
      return (
        <div className="salary-row-actions">
          <Button type="link" size="small" onClick={() => openWorkflowAction(record, 'confirm')}>保存</Button>
          <Button type="link" danger size="small" onClick={() => openWorkflowAction(record, 'reject')}>驳回</Button>
        </div>
      )
    }
    if (record.salaryStatus === 'pending_payment') {
      return <Button type="link" size="small" onClick={() => openWorkflowAction(record, 'payment')}>发工资</Button>
    }
    return <Button type="link" size="small" onClick={() => openSalaryDrawer(record)}>查看</Button>
  }

  const downloadSalaryRecords = async (): Promise<void> => {
    setDownloading(true)
    try {
      const response = await getSalaryRecords({ ...filters, page: 1, pageSize: 1000 })
      const headers = [
        '工资月份', '姓名', '工号', '部门', '岗位', '基本工资', '加班工资', '奖金补贴',
        '五险一金及扣款', '应发工资', '实发工资', '薪资状态', '更新时间',
      ]
      const escapeCell = (value: string | number): string => `"${String(value).replaceAll('"', '""')}"`
      const rows = response.items.map((record) => [
        record.salaryMonth,
        record.employeeNameSnapshot,
        record.employeeNoSnapshot,
        record.departmentNameSnapshot,
        record.positionNameSnapshot,
        record.baseSalary.toFixed(2),
        overtimePayTotal(record).toFixed(2),
        bonusAndAllowanceTotal(record).toFixed(2),
        record.deductionTotal.toFixed(2),
        record.grossSalary.toFixed(2),
        record.netSalary.toFixed(2),
        salaryStatusMeta[record.salaryStatus].label,
        record.updatedAt,
      ])
      const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n')}`
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${filters.salaryMonth}-${filters.salaryStatus ? salaryStatusMeta[filters.salaryStatus].label : '全部'}工资记录.csv`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      message.success(`已下载 ${response.total} 条工资记录`)
    } catch (error) {
      message.error(getErrorMessage(error, '工资记录下载失败'))
    } finally {
      setDownloading(false)
    }
  }

  const salaryTableTitle = filters.salaryStatus
    ? `${salaryStatusMeta[filters.salaryStatus].label}工资记录`
    : '全部工资记录'

  const columns: ColumnsType<SalaryRecord> = [
    {
      title: '月份',
      dataIndex: 'salaryMonth',
      key: 'salaryMonth',
      width: 94,
      fixed: 'left',
      align: 'center',
      render: (value: string) => <span className="salary-month-cell">{value}</span>,
    },
    {
      title: '姓名 / 工号',
      key: 'employee',
      width: 150,
      fixed: 'left',
      render: (_, record) => (
        <button type="button" className="salary-employee-link" onClick={() => openSalaryDrawer(record)}>
          <strong>{record.employeeNameSnapshot}</strong>
          <span>{record.employeeNoSnapshot}</span>
        </button>
      ),
    },
    {
      title: '薪资状态',
      dataIndex: 'salaryStatus',
      key: 'salaryStatus',
      width: 112,
      fixed: 'left',
      align: 'center',
      render: (value: SalaryStatus, record) => salaryStatusCard(value, record.updatedAt, () => openSalaryDrawer(record)),
    },
    {
      title: '部门 / 岗位',
      key: 'department',
      width: 150,
      render: (_, record) => (
        <div className="salary-two-line-cell">
          <strong>{record.departmentNameSnapshot}</strong>
          <span>{record.positionNameSnapshot}</span>
        </div>
      ),
    },
    {
      title: '基本工资',
      dataIndex: 'baseSalary',
      key: 'baseSalary',
      width: 124,
      align: 'right',
      render: (value: number) => <span className="salary-money-cell">{formatCurrency(value)}</span>,
    },
    {
      title: '加班工资',
      key: 'overtimePay',
      width: 124,
      align: 'right',
      render: (_, record) => <span className="salary-money-cell is-addition">{formatCurrency(overtimePayTotal(record))}</span>,
    },
    {
      title: '奖金补贴',
      key: 'allowance',
      width: 124,
      align: 'right',
      render: (_, record) => <span className="salary-money-cell is-addition">{formatCurrency(bonusAndAllowanceTotal(record))}</span>,
    },
    {
      title: '五险一金 / 扣款',
      dataIndex: 'deductionTotal',
      key: 'deductionTotal',
      width: 148,
      align: 'right',
      render: (value: number) => <span className="salary-money-cell is-deduction">{formatDeduction(value)}</span>,
    },
    {
      title: '应发工资',
      dataIndex: 'grossSalary',
      key: 'grossSalary',
      width: 132,
      align: 'right',
      render: (value: number) => <strong className="salary-money-cell is-gross">{formatCurrency(value)}</strong>,
    },
    {
      title: '实发工资',
      dataIndex: 'netSalary',
      key: 'netSalary',
      width: 138,
      align: 'right',
      render: (value: number) => <strong className="salary-money-cell is-net">{formatCurrency(value)}</strong>,
    },
    {
      title: '操作',
      key: 'actions',
      width: 118,
      fixed: 'right',
      align: 'center',
      render: (_, record) => actionButtons(record),
    },
  ]

  const detail = detailQuery.data
  return (
    <div className="salary-page">
      <div className="salary-page-heading">
        <div>
          <Typography.Title level={3}>薪资管理</Typography.Title>
          <Typography.Paragraph>人事核对考勤、管理员确认薪资、财务登记发放，全流程留痕</Typography.Paragraph>
        </div>
        <div className="salary-heading-note">
          <LockOutlined />
          <span>管理员保存确认后冻结工资条快照，不受后续人员资料和薪资标准变化影响</span>
        </div>
      </div>

      <div className="salary-stat-grid">
        {summaryCards.map((card) => (
          <Card
            key={card.key}
            className={`salary-stat-card stat-${card.className} ${activeStatusCard === card.key ? 'is-active' : ''}`}
            loading={summaryQuery.isLoading}
            onClick={() => selectStatusCard(card.key)}
          >
            <div className="salary-stat-icon">{card.icon}</div>
            <div className="salary-stat-copy">
              <Statistic title={card.label} value={card.value} suffix={card.suffix} />
              <span>{card.description}</span>
            </div>
          </Card>
        ))}
      </div>

      <Card className="salary-filter-card">
        <Form<SalaryFilterValues>
          form={filterForm}
          layout="vertical"
          initialValues={{ salaryMonth: '2026-08' }}
          onFinish={submitFilters}
          className="salary-filter-form"
        >
          <Form.Item name="salaryMonth" label="工资月份" rules={[{ required: true, message: '请选择工资月份' }]}>
            <Select
              options={(metaQuery.data?.months ?? ['2026-08', '2026-07']).map((value) => ({
                value,
                label: formatMonth(value),
              }))}
            />
          </Form.Item>
          <Form.Item name="keyword" label="员工搜索">
            <Input prefix={<SearchOutlined />} allowClear placeholder="姓名 / 工号 / 工资单号" />
          </Form.Item>
          <Form.Item name="department" label="部门">
            <Select
              allowClear
              placeholder="全部部门"
              options={(metaQuery.data?.departments ?? []).map((value) => ({ value, label: value }))}
            />
          </Form.Item>
          <Form.Item name="salaryStatus" label="薪资状态">
            <Select
              allowClear
              placeholder="全部状态"
              options={(Object.keys(salaryStatusMeta) as SalaryStatus[]).map((value) => ({
                value,
                label: salaryStatusMeta[value].label,
              }))}
            />
          </Form.Item>
          <div className="salary-filter-actions">
            <Button onClick={resetFilters}>重置</Button>
            <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>查询</Button>
          </div>
        </Form>
      </Card>

      <Card className="salary-table-card">
        <div className="salary-table-heading">
          <div>
            <Typography.Title level={4}>{salaryTableTitle}</Typography.Title>
            <Typography.Text type="secondary">主表仅展示汇总，点击员工姓名或薪资状态查看完整工资条</Typography.Text>
          </div>
          <div className="salary-table-tools">
            <div className="salary-table-count">
              <AuditOutlined /> 共 {recordsQuery.data?.total ?? 0} 份工资条
            </div>
            <Button icon={<DownloadOutlined />} loading={downloading} onClick={() => void downloadSalaryRecords()}>
              下载
            </Button>
          </div>
        </div>
        <Table<SalaryRecord>
          rowKey="id"
          className="salary-record-table"
          columns={columns}
          dataSource={recordsQuery.data?.items ?? []}
          loading={recordsQuery.isLoading}
          scroll={{ x: 1438 }}
          pagination={{
            current: filters.page,
            pageSize: filters.pageSize,
            total: recordsQuery.data?.total ?? 0,
            showSizeChanger: false,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page) => setFilters((current) => ({ ...current, page })),
          }}
        />
      </Card>

      <Drawer
        size="large"
        open={drawerOpen}
        onClose={closeSalaryDrawer}
        className="salary-slip-drawer"
        title={null}
        destroyOnHidden
      >
        {detailQuery.isLoading && <Skeleton active paragraph={{ rows: 12 }} />}
        {!detailQuery.isLoading && !detail && <Empty description="工资条不存在" />}
        {detail && (
          <div className="salary-slip-content">
            <div className="salary-slip-header">
              <div className="salary-employee-profile">
                <Avatar size={54} icon={<UserOutlined />} />
                <div>
                  <div className="salary-slip-title-row">
                    <Typography.Title level={3}>{detail.employeeNameSnapshot} · {formatMonth(detail.salaryMonth)}工资条</Typography.Title>
                    {statusTag(detail.salaryStatus)}
                  </div>
                  <p>
                    {detail.employeeNoSnapshot} · {detail.departmentNameSnapshot} · {detail.positionNameSnapshot}
                    <span>工资单号 {detail.salaryNo}</span>
                  </p>
                </div>
              </div>
              <div className="salary-slip-actions">
                {detail.salaryStatus === 'pending_review' && !editing && (
                  <>
                    <Button
                      icon={<ReloadOutlined />}
                      loading={recalculateMutation.isPending}
                      onClick={() => recalculateMutation.mutate()}
                    >
                      重新计算
                    </Button>
                    <Button type="primary" icon={<AuditOutlined />} onClick={() => setWorkflowAction('review')}>核对</Button>
                  </>
                )}
                {detail.salaryStatus === 'pending_confirmation' && !editing && (
                  <>
                    <Button icon={<PlusCircleOutlined />} onClick={() => setAdjustmentOpen(true)}>人工调整</Button>
                    <Button icon={<EditOutlined />} onClick={() => setEditing(true)}>编辑工资项目</Button>
                    <Button
                      icon={<ReloadOutlined />}
                      loading={recalculateMutation.isPending}
                      onClick={() => recalculateMutation.mutate()}
                    >
                      重新计算
                    </Button>
                    <Button danger onClick={() => setWorkflowAction('reject')}>驳回</Button>
                    <Button type="primary" icon={<FileProtectOutlined />} onClick={() => setWorkflowAction('confirm')}>保存</Button>
                  </>
                )}
                {detail.salaryStatus === 'pending_payment' && (
                  <Button type="primary" icon={<WalletOutlined />} onClick={() => setWorkflowAction('payment')}>发工资</Button>
                )}
              </div>
            </div>

            {detail.rejectionReason && detail.salaryStatus === 'pending_review' && (
              <Alert
                type="error"
                showIcon
                title="工资条曾被驳回，请重新核对"
                description={`${detail.rejectedBy ?? '管理员'}：${detail.rejectionReason}（${detail.rejectedAt ?? '—'}）`}
                className="salary-snapshot-alert"
              />
            )}

            {detail.salaryStatus === 'pending_confirmation' && (
              <Alert
                type="info"
                showIcon
                title="人事部已完成考勤核对"
                description={`${detail.reviewedBy ?? '人事专员'} · ${detail.reviewedAt ?? '—'}${detail.reviewNote ? ` · ${detail.reviewNote}` : ''}`}
                className="salary-snapshot-alert"
              />
            )}

            {['pending_payment', 'paid'].includes(detail.salaryStatus) && (
              <Alert
                type="success"
                showIcon
                icon={<LockOutlined />}
                title="工资条快照已冻结"
                description={`管理员 ${detail.confirmedBy ?? '—'} 于 ${detail.confirmedAt ?? '—'} 保存确认。员工工资标准、部门、岗位或补贴以后发生变化，也不会影响本工资条。`}
                className="salary-snapshot-alert"
              />
            )}

            <div className="salary-key-amounts">
              <div>
                <span>应发工资</span>
                <strong>{formatCurrency(detail.grossSalary)}</strong>
              </div>
              <div className="is-deduction">
                <span>扣款合计</span>
                <strong>{formatDeduction(detail.deductionTotal)}</strong>
              </div>
              <div className="is-net">
                <span>实发工资</span>
                <strong>{formatCurrency(detail.netSalary)}</strong>
              </div>
            </div>

            {editing ? (
              <Card className="salary-edit-card" title="编辑人工配置工资项目">
                <Alert
                  type="info"
                  showIcon
                  title="出勤字段不可在薪资页面修改"
                  description="加班时长、病假天数、缺勤天数有误时，请先在出勤记录中修正，再重新计算薪资。"
                />
                <Form<SalaryEditableFields>
                  form={editForm}
                  layout="vertical"
                  onFinish={(values) => editMutation.mutate(values)}
                >
                  {editFieldGroups.map((group) => (
                    <div key={group.title} className="salary-edit-group">
                      <Typography.Title level={5}>{group.title}</Typography.Title>
                      <div className="salary-edit-grid">
                        {group.fields.map((field) => (
                          <Form.Item
                            key={field.name}
                            name={field.name}
                            label={field.label}
                            rules={[{ required: true, message: `请输入${field.label}` }]}
                          >
                            <InputNumber min={0} precision={2} prefix="¥" style={{ width: '100%' }} />
                          </Form.Item>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="salary-edit-actions">
                    <Button onClick={() => setEditing(false)}>取消</Button>
                    <Button type="primary" htmlType="submit" loading={editMutation.isPending}>保存并重新汇总</Button>
                  </div>
                </Form>
              </Card>
            ) : (
              <div className="salary-slip-cards">
                <Card className="salary-slip-card" title={<><DollarOutlined /> 应发工资</>}>
                  <MoneyLine label="基本工资" value={detail.baseSalary} />
                  <ReadonlyAttendanceLine label="非节假日加班时长" value={detail.normalOvertimeHours} unit="小时" />
                  <MoneyLine label="非节假日加班工资" value={detail.normalOvertimePay} tone="addition" />
                  <ReadonlyAttendanceLine label="节假日加班时长" value={detail.holidayOvertimeHours} unit="小时" />
                  <MoneyLine label="节假日加班工资" value={detail.holidayOvertimePay} tone="addition" />
                  <ReadonlyAttendanceLine label="病假天数" value={detail.sickLeaveDays} unit="天" />
                  <MoneyLine label="病假扣款" value={detail.sickLeaveDeduction} tone="deduction" />
                  <ReadonlyAttendanceLine label="缺勤天数" value={detail.absenceDays} unit="天" />
                  <MoneyLine label="缺勤扣款" value={detail.absenceDeduction} tone="deduction" />
                  <MoneyLine label="全勤奖" value={detail.fullAttendanceBonus} tone="addition" />
                  <MoneyLine label="房补" value={detail.housingAllowance} tone="addition" />
                  <MoneyLine label="餐补" value={detail.mealAllowance} tone="addition" />
                  <MoneyLine label="浮动补贴" value={detail.variableAllowance} tone="addition" />
                  <MoneyLine label="过节费" value={detail.holidayAllowance} tone="addition" />
                  <MoneyLine label="其他奖金" value={detail.otherBonus} tone="addition" />
                  <MoneyLine label="其他补贴" value={detail.otherAllowance} tone="addition" />
                  {detail.adjustments.filter((item) => item.type === 'addition').map((item) => (
                    <MoneyLine
                      key={item.id}
                      label={item.itemName}
                      value={item.amount}
                      tone="addition"
                      description={`人工调整 · ${item.reason}`}
                    />
                  ))}
                  <Divider />
                  <MoneyLine label="应发工资小计" value={detail.grossSalary} tone="total" />
                </Card>

                <Card className="salary-slip-card" title={<><BankOutlined /> 五险一金代缴</>}>
                  <MoneyLine label="养老保险" value={detail.pensionInsurance} tone="deduction" />
                  <MoneyLine label="医疗保险" value={detail.medicalInsurance} tone="deduction" />
                  <MoneyLine label="失业保险" value={detail.unemploymentInsurance} tone="deduction" />
                  <MoneyLine label="住房公积金" value={detail.housingProvidentFund} tone="deduction" />
                  <MoneyLine label="其他代缴" value={detail.otherSocialDeduction} tone="deduction" />
                  <Divider />
                  <MoneyLine label="个人代缴小计" value={detail.socialSecurityDeductionTotal} tone="deduction" />
                </Card>

                <Card className="salary-slip-card" title={<><MinusCircleOutlined /> 税费 / 其他扣款</>}>
                  <MoneyLine label="个税" value={detail.personalIncomeTax} tone="deduction" />
                  {detail.adjustments.filter((item) => item.type === 'deduction').map((item) => (
                    <MoneyLine
                      key={item.id}
                      label={item.itemName}
                      value={item.amount}
                      tone="deduction"
                      description={`人工调整 · ${item.reason}`}
                    />
                  ))}
                  {!detail.adjustments.some((item) => item.type === 'deduction') && (
                    <MoneyLine label="其他扣款" value={detail.otherDeduction} tone="deduction" />
                  )}
                  <Divider />
                  <MoneyLine label="扣款小计" value={detail.deductionTotal} tone="deduction" />
                </Card>

                {detail.adjustments.length > 0 && (
                  <Card className="salary-slip-card salary-adjustment-history" title={<><HistoryOutlined /> 人工调整记录</>}>
                    {detail.adjustments.map((item) => (
                      <div key={item.id} className="salary-adjustment-record">
                        <div>
                          <Tag color={item.type === 'addition' ? 'success' : 'error'}>
                            {item.type === 'addition' ? '增加' : '扣减'}
                          </Tag>
                          <strong>{item.itemName}</strong>
                          <span>{item.reason}</span>
                        </div>
                        <div>
                          <strong className={item.type === 'addition' ? 'is-addition' : 'is-deduction'}>
                            {item.type === 'addition' ? '+' : '-'}{formatCurrency(item.amount)}
                          </strong>
                          <small>{item.operator} · {item.createdAt}</small>
                        </div>
                      </div>
                    ))}
                  </Card>
                )}

                <Card className="salary-result-card" title="工资结果">
                  <MoneyLine label="应发工资" value={detail.grossSalary} />
                  <MoneyLine label="扣款合计" value={detail.deductionTotal} tone="deduction" />
                  <Divider />
                  <div className="salary-final-net">
                    <span>实发工资</span>
                    <strong>{formatCurrency(detail.netSalary)}</strong>
                  </div>
                  {detail.salaryStatus === 'paid' && (
                    <div className="salary-paid-note">
                      <CheckCircleOutlined /> 已于 {detail.paymentDate ?? detail.paidAt} 发放，实付 {formatCurrency(detail.actualPaidAmount)}
                      {detail.bankTransactionNo ? ` · 流水号 ${detail.bankTransactionNo}` : ''}
                    </div>
                  )}
                </Card>
              </div>
            )}
          </div>
        )}
      </Drawer>

      <Modal
        title={detail ? `核对考勤 · ${detail.employeeNameSnapshot}` : '核对考勤'}
        open={workflowAction === 'review'}
        onCancel={closeWorkflowAction}
        okText="核对完成"
        cancelText="取消"
        confirmLoading={reviewMutation.isPending}
        onOk={() => reviewForm.submit()}
        destroyOnHidden
      >
        {detail && (
          <>
            <Alert
              type="info"
              showIcon
              title="请由人事部核对出勤数据"
              description="如加班时长、病假或缺勤天数有误，请先到出勤记录修正，再返回重新计算薪资。"
              className="salary-workflow-alert"
            />
            <div className="salary-attendance-check-grid">
              <div><span>非节假日加班</span><strong>{detail.normalOvertimeHours} 小时</strong></div>
              <div><span>节假日加班</span><strong>{detail.holidayOvertimeHours} 小时</strong></div>
              <div><span>病假</span><strong>{detail.sickLeaveDays} 天</strong></div>
              <div><span>缺勤</span><strong>{detail.absenceDays} 天</strong></div>
            </div>
          </>
        )}
        <Form<SalaryReviewFormValues> form={reviewForm} layout="vertical" onFinish={(values) => reviewMutation.mutate(values)}>
          <Form.Item
            name="attendanceConfirmed"
            valuePropName="checked"
            rules={[{ validator: (_, value) => value ? Promise.resolve() : Promise.reject(new Error('请确认考勤数据已核对')) }]}
          >
            <Checkbox>已核对本月出勤天数、加班、病假和缺勤数据</Checkbox>
          </Form.Item>
          <Form.Item name="reviewNote" label="核对说明" rules={[{ required: true, message: '请填写核对说明' }]}>
            <Input.TextArea rows={3} placeholder="例如：已与考勤月报核对，数据无误" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={detail ? `保存薪资确认 · ${detail.employeeNameSnapshot}` : '保存薪资确认'}
        open={workflowAction === 'confirm'}
        onCancel={closeWorkflowAction}
        okText="保存并提交财务"
        cancelText="取消"
        confirmLoading={confirmMutation.isPending}
        onOk={() => confirmationForm.submit()}
        destroyOnHidden
      >
        <Alert
          type="warning"
          showIcon
          title="保存后工资条将冻结并进入待发工资"
          description="请管理员核对浮动补贴、其他奖金和其他补贴。保存后将生成完整 SalarySnapshot。"
          className="salary-workflow-alert"
        />
        <Form<SalaryConfirmationFormValues>
          form={confirmationForm}
          layout="vertical"
          onFinish={(values) => confirmMutation.mutate(values)}
        >
          <div className="salary-workflow-money-grid">
            <Form.Item name="variableAllowance" label="浮动补贴" rules={[{ required: true, message: '请填写浮动补贴' }]}>
              <InputNumber min={0} precision={2} prefix="¥" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="otherBonus" label="其他奖金" rules={[{ required: true, message: '请填写其他奖金' }]}>
              <InputNumber min={0} precision={2} prefix="¥" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="otherAllowance" label="其他补贴" rules={[{ required: true, message: '请填写其他补贴' }]}>
              <InputNumber min={0} precision={2} prefix="¥" style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <Form.Item name="confirmationNote" label="确认说明" rules={[{ required: true, message: '请填写确认说明' }]}>
            <Input.TextArea rows={3} placeholder="例如：浮动补贴已按本月绩效填写，工资组成核对无误" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={detail ? `驳回工资条 · ${detail.employeeNameSnapshot}` : '驳回工资条'}
        open={workflowAction === 'reject'}
        onCancel={closeWorkflowAction}
        okText="确认驳回"
        okButtonProps={{ danger: true }}
        cancelText="取消"
        confirmLoading={rejectMutation.isPending}
        onOk={() => rejectForm.submit()}
        destroyOnHidden
      >
        <Alert
          type="error"
          showIcon
          title="工资条将退回人事部重新核对"
          description="请明确填写需要重新核对的考勤或薪资问题。"
          className="salary-workflow-alert"
        />
        <Form<SalaryRejectFormValues> form={rejectForm} layout="vertical" onFinish={(values) => rejectMutation.mutate(values)}>
          <Form.Item name="reason" label="驳回原因" rules={[{ required: true, message: '请填写驳回原因' }]}>
            <Input.TextArea rows={4} placeholder="例如：节假日加班时长与审批单不一致，请重新核对" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={detail ? `发工资 · ${detail.employeeNameSnapshot}` : '发工资'}
        open={workflowAction === 'payment'}
        onCancel={closeWorkflowAction}
        okText="确认发工资"
        cancelText="取消"
        confirmLoading={payMutation.isPending}
        onOk={() => paymentForm.submit()}
        destroyOnHidden
      >
        {detail && (
          <div className="salary-payment-amount">
            <span>本次应发实付金额</span>
            <strong>{formatCurrency(detail.netSalary)}</strong>
          </div>
        )}
        <Form<SalaryPaymentFormValues> form={paymentForm} layout="vertical" onFinish={(values) => payMutation.mutate(values)}>
          <div className="salary-workflow-money-grid">
            <Form.Item name="actualPaidAmount" label="实付金额" rules={[{ required: true, message: '请填写实付金额' }]}>
              <InputNumber min={0} precision={2} prefix="¥" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="paymentDate" label="发放日期" rules={[{ required: true, message: '请填写发放日期' }]}>
              <Input placeholder="YYYY-MM-DD" />
            </Form.Item>
          </div>
          <Form.Item name="paymentMethod" label="发放方式" rules={[{ required: true, message: '请选择发放方式' }]}>
            <Select options={[
              { value: 'bank_transfer', label: '银行转账 / 工资代发' },
              { value: 'cash', label: '现金' },
              { value: 'other', label: '其他' },
            ]} />
          </Form.Item>
          <Form.Item name="paymentAccount" label="付款账户" rules={[{ required: true, message: '请填写付款账户' }]}>
            <Input placeholder="例如：公司基本户（尾号 6628）" />
          </Form.Item>
          <Form.Item name="bankTransactionNo" label="银行流水号 / 付款凭证号" rules={[{ required: true, message: '请填写流水号或凭证号' }]}>
            <Input placeholder="请输入银行流水号或付款凭证号" />
          </Form.Item>
          <Form.Item name="paymentRemark" label="发放备注">
            <Input.TextArea rows={3} placeholder="可填写工资批次、特殊说明等" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="新增人工薪资调整"
        open={adjustmentOpen}
        onCancel={() => {
          setAdjustmentOpen(false)
          adjustmentForm.resetFields()
        }}
        okText="创建调整记录"
        cancelText="取消"
        confirmLoading={adjustmentMutation.isPending}
        onOk={() => adjustmentForm.submit()}
        destroyOnHidden
      >
        <Alert
          type="warning"
          showIcon
          title="人工加减项必须独立留痕"
          description="系统会创建 SalaryAdjustment 记录并重新汇总工资，不会直接修改实发工资。"
          className="salary-adjustment-alert"
        />
        <Form<SalaryAdjustmentFormValues>
          form={adjustmentForm}
          layout="vertical"
          initialValues={{ type: 'deduction' }}
          onFinish={(values) => adjustmentMutation.mutate(values)}
        >
          <Form.Item name="type" label="调整类型" rules={[{ required: true }]}>
            <Select options={[
              { value: 'addition', label: '增加（计入应发工资）' },
              { value: 'deduction', label: '扣减（计入其他扣款）' },
            ]} />
          </Form.Item>
          <Form.Item name="itemName" label="调整项目" rules={[{ required: true, message: '请输入调整项目' }]}>
            <Input placeholder="例如：绩效奖励、赔偿扣款" />
          </Form.Item>
          <Form.Item name="amount" label="金额" rules={[{ required: true, message: '请输入金额' }]}>
            <InputNumber min={0.01} precision={2} prefix="¥" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="reason" label="调整原因" rules={[{ required: true, message: '请输入调整原因' }]}>
            <Input.TextArea rows={3} placeholder="请填写完整原因，方便后续审计" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

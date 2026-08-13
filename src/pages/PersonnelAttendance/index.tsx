import {
  CalendarOutlined,
  ClockCircleOutlined,
  CoffeeOutlined,
  EditOutlined,
  FileTextOutlined,
  LinkOutlined,
  QuestionCircleOutlined,
  SearchOutlined,
  SettingOutlined,
  SyncOutlined,
  TeamOutlined,
  UploadOutlined,
  UserAddOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  App,
  Avatar,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Skeleton,
  Space,
  Statistic,
  Steps,
  Switch,
  Table,
  Tag,
  Timeline,
  Tooltip,
  Typography,
  Upload,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { UploadFile } from 'antd/es/upload/interface'
import { useEffect, useMemo, useState } from 'react'
import {
  addAttendanceAdjustment,
  approveLeave,
  approveLeaveCancellation,
  createEmployee,
  createLeave,
  getAttendancePolicy,
  getAttendanceRecord,
  getAttendanceRecords,
  getEmployee,
  getCurrentEmployee,
  getPersonnel,
  getPersonnelMeta,
  getPersonnelSummary,
  getTodayAttendance,
  getLeaves,
  requestLeaveCancellation,
  syncAttendance,
  updateAttendancePolicy,
  updateEmployee,
  updateEmploymentStatus,
} from '../../api/personnelAttendance'
import type {
  AttendanceAdjustmentInput,
  AttendanceCategory,
  AttendancePolicyInput,
  AttendanceRecord,
  AttendanceSource,
  AttendanceStatus,
  Employee,
  EmployeeInput,
  EmployeeQueryParams,
  EmploymentStatus,
  LeaveInput,
  LeaveApprovalInput,
  LeaveApprovalRole,
  LeaveRecord,
  PersonnelSummary,
  TodayAttendanceQueryParams,
  TodaySummaryFilter,
} from '../../types/personnelAttendance'
import { getAuthUser } from '../../utils/auth'
import { getErrorMessage } from '../../utils/error'
import './PersonnelAttendance.css'

interface DateInputValue {
  format: (template: string) => string
}

interface UploadValue {
  fileList?: UploadFile[]
}

interface PersonnelFilterValues {
  keyword?: string
  department?: string
  position?: string
  employmentStatus?: EmployeeQueryParams['employmentStatus']
  role?: string
  attendanceBinding?: EmployeeQueryParams['attendanceBinding']
}

interface TodayFilterValues {
  keyword?: string
  department?: string
  date?: DateInputValue
}

interface EmployeeFormValues extends EmployeeInput {}

interface AdjustmentFormValues extends Omit<AttendanceAdjustmentInput, 'operator' | 'note'> {}

interface LeaveFormValues extends LeaveInput {
  attachmentsValue?: UploadFile[] | UploadValue
}

interface LeaveApprovalFormValues {
  decision: LeaveApprovalInput['decision']
  operator: string
  comment?: string
}

interface LeaveCancellationFormValues {
  reason: string
  expectedReturnTime: string
  checkInTime: string
  checkOutTime: string
}

interface AttendancePolicyFormValues extends AttendancePolicyInput {}

const pageSize = 10
const mockToday = '2026-08-11'

const attendanceStatusMeta: Record<AttendanceStatus, { label: string; color: string; tone: string }> = {
  normal: { label: '正常', color: 'success', tone: 'success' },
  late: { label: '迟到', color: 'error', tone: 'danger' },
  early: { label: '早退', color: 'error', tone: 'danger' },
  late_early: { label: '迟到且早退', color: 'error', tone: 'danger' },
  insufficient_hours: { label: '时长不足', color: 'error', tone: 'danger' },
  missing_card: { label: '缺卡', color: 'error', tone: 'danger' },
  absent: { label: '缺勤', color: 'error', tone: 'danger' },
  leave: { label: '请假', color: 'purple', tone: 'leave' },
  overtime: { label: '加班', color: 'blue', tone: 'info' },
  not_started: { label: '未到考勤时间', color: 'default', tone: 'muted' },
}

const employmentStatusMeta: Record<EmploymentStatus, { label: string; color: string }> = {
  active: { label: '在职', color: 'success' },
  suspended: { label: '停职', color: 'warning' },
  resigned: { label: '离职', color: 'default' },
}

const sourceLabels: Record<AttendanceSource, string> = {
  local: '本地',
  dingtalk: '钉钉',
  wecom: '企业微信',
  external: '外部考勤系统',
  manual: '人工录入',
}

const adjustmentMethodLabels: Record<AttendanceAdjustmentInput['method'], string> = {
  supplement_punch: '补录打卡',
  correct_time: '修正时间',
  confirm_exception: '确认异常',
  convert_leave: '转为请假',
  ignore_exception: '忽略异常',
  other: '其他',
}

const attendanceCorrectionMethodOptions = Object.entries(adjustmentMethodLabels)
  .filter(([value]) => value !== 'confirm_exception' && value !== 'other')
  .map(([value, label]) => ({ value, label }))

const attendanceStatCards: Array<{
  key: keyof PersonnelSummary
  label: string
  icon: React.ReactNode
  filter: TodaySummaryFilter
  className: string
}> = [
  { key: 'expectedToday', label: '今日考勤记录', icon: <CalendarOutlined />, filter: 'all', className: 'expected' },
  { key: 'exception', label: '考勤异常', icon: <WarningOutlined />, filter: 'exception', className: 'exception' },
  { key: 'overtime', label: '加班', icon: <ClockCircleOutlined />, filter: 'overtime', className: 'overtime' },
  { key: 'leave', label: '请假', icon: <CoffeeOutlined />, filter: 'leave', className: 'leave' },
  { key: 'pending', label: '待审核', icon: <FileTextOutlined />, filter: 'pending', className: 'pending' },
]

const attendanceViewMeta: Record<TodaySummaryFilter, { title: string; tooltip: string }> = {
  all: {
    title: '今日考勤记录',
    tooltip: '显示所选日期的全部考勤记录。点击上方状态卡可筛选，再次点击同一状态卡可恢复全部记录。',
  },
  normal: {
    title: '正常考勤记录',
    tooltip: '显示在规定上班时间内完成上班打卡，且没有待审核、请假或异常事项的记录。',
  },
  exception: {
    title: '考勤异常记录',
    tooltip: '包括缺勤、迟到、早退、下班缺卡及工作时长不足等异常记录。',
  },
  overtime: {
    title: '加班记录',
    tooltip: '包括超过规定下班时间仍未打卡，或超过规定下班时间完成打卡的记录。',
  },
  leave: {
    title: '请假记录',
    tooltip: '仅显示部门主管和管理员均审核通过，考勤状态已正式变更为请假的记录。',
  },
  pending: {
    title: '待审核记录',
    tooltip: '显示请假或销假尚未完成部门主管、管理员两级审核的记录。',
  },
}

const attendanceCategoryMeta: Record<AttendanceCategory, { label: string; tone: string }> = {
  normal: { label: '正常', tone: 'success' },
  exception: { label: '异常', tone: 'danger' },
  overtime: { label: '加班', tone: 'info' },
  leave: { label: '请假', tone: 'leave' },
  pending: { label: '待审核', tone: 'pending' },
}

const maskPhone = (phone: string): string => phone.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2')

const attachmentNames = (value?: UploadFile[] | UploadValue): string[] => {
  const list = Array.isArray(value) ? value : value?.fileList ?? []
  return list.map((file) => file.name)
}

const attendanceTag = (status: AttendanceStatus, clickable = false, onClick?: () => void) => {
  const item = attendanceStatusMeta[status]
  return (
    <button
      type='button'
      className={`attendance-status-chip tone-${item.tone} ${clickable ? 'is-clickable' : ''}`}
      onClick={onClick}
      disabled={!clickable}
    >
      <span className='attendance-status-dot' />
      {item.label}
    </button>
  )
}

const attendanceCategoryTag = (category: AttendanceCategory, onClick?: () => void) => {
  const item = attendanceCategoryMeta[category]
  return (
    <button
      type='button'
      className={`attendance-status-chip tone-${item.tone} ${onClick ? 'is-clickable' : ''}`}
      onClick={onClick}
      disabled={!onClick}
    >
      <span className='attendance-status-dot' />
      {item.label}
    </button>
  )
}

const approvalStepStatus = (status: LeaveRecord['approvals'][number]['status']) => {
  if (status === 'approved') return 'finish' as const
  if (status === 'rejected') return 'error' as const
  return 'wait' as const
}

export interface PersonnelAttendancePageProps {
  view?: 'attendance' | 'personnel'
}

export const PersonnelAttendancePage = ({ view = 'attendance' }: PersonnelAttendancePageProps) => {
  const { message, modal } = App.useApp()
  const queryClient = useQueryClient()
  const personnelOnly = view === 'personnel'
  const currentAccountName = getAuthUser()?.name ?? '系统管理员'
  const [personnelForm] = Form.useForm<PersonnelFilterValues>()
  const [todayForm] = Form.useForm<TodayFilterValues>()
  const [employeeForm] = Form.useForm<EmployeeFormValues>()
  const [adjustmentForm] = Form.useForm<AdjustmentFormValues>()
  const [leaveForm] = Form.useForm<LeaveFormValues>()
  const [leaveApprovalForm] = Form.useForm<LeaveApprovalFormValues>()
  const [leaveCancellationForm] = Form.useForm<LeaveCancellationFormValues>()
  const [attendancePolicyForm] = Form.useForm<AttendancePolicyFormValues>()

  const [activeStatKey, setActiveStatKey] = useState<keyof PersonnelSummary | null>(null)
  const [personnelFilters, setPersonnelFilters] = useState<EmployeeQueryParams>({ page: 1, pageSize })
  const [todayFilters, setTodayFilters] = useState<TodayAttendanceQueryParams>({ date: mockToday })
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)
  const [employeeDrawerId, setEmployeeDrawerId] = useState<string | null>(null)
  const [attendanceDrawerId, setAttendanceDrawerId] = useState<string | null>(null)
  const [adjustmentModalOpen, setAdjustmentModalOpen] = useState(false)
  const [adjustmentRecordId, setAdjustmentRecordId] = useState<string | null>(null)
  const [leaveModalOpen, setLeaveModalOpen] = useState(false)
  const [leaveTargetRecord, setLeaveTargetRecord] = useState<AttendanceRecord | null>(null)
  const [leaveApprovalTarget, setLeaveApprovalTarget] = useState<{ leave: LeaveRecord; kind: 'leave' | 'cancellation'; role: LeaveApprovalRole } | null>(null)
  const [leaveCancellationTarget, setLeaveCancellationTarget] = useState<LeaveRecord | null>(null)
  const [syncResultOpen, setSyncResultOpen] = useState(false)
  const [attendancePolicyModalOpen, setAttendancePolicyModalOpen] = useState(false)

  const selectedDepartmentId = Form.useWatch('departmentId', employeeForm)
  const flexibleEnabled = Form.useWatch('flexibleEnabled', attendancePolicyForm)

  const summaryQuery = useQuery({
    queryKey: ['personnel-summary', todayFilters.date],
    queryFn: () => getPersonnelSummary({ date: todayFilters.date }),
  })
  const metaQuery = useQuery({ queryKey: ['personnel-meta'], queryFn: getPersonnelMeta })
  const attendancePolicyQuery = useQuery({
    queryKey: ['attendance-policy'],
    queryFn: getAttendancePolicy,
    enabled: !personnelOnly,
  })
  const personnelQuery = useQuery({
    queryKey: ['personnel', personnelFilters],
    queryFn: () => getPersonnel(personnelFilters),
    enabled: personnelOnly,
  })
  const todayQuery = useQuery({
    queryKey: ['attendance-today', todayFilters],
    queryFn: () => getTodayAttendance(todayFilters),
    enabled: !personnelOnly,
  })
  const employeeQuery = useQuery({
    queryKey: ['personnel-detail', employeeDrawerId],
    queryFn: () => getEmployee(employeeDrawerId!),
    enabled: Boolean(employeeDrawerId),
  })
  const employeeRecentQuery = useQuery({
    queryKey: ['attendance-records', 'employee-recent', employeeDrawerId],
    queryFn: () => getAttendanceRecords({ employeeId: employeeDrawerId!, page: 1, pageSize: 5 }),
    enabled: Boolean(employeeDrawerId),
  })
  const currentEmployeeQuery = useQuery({
    queryKey: ['personnel-current'],
    queryFn: getCurrentEmployee,
    enabled: !personnelOnly,
  })
  const attendanceDetailQuery = useQuery({
    queryKey: ['attendance-record-detail', attendanceDrawerId],
    queryFn: () => getAttendanceRecord(attendanceDrawerId!),
    enabled: Boolean(attendanceDrawerId),
  })
  const leavesQuery = useQuery({
    queryKey: ['leaves'],
    queryFn: getLeaves,
    enabled: !personnelOnly,
  })

  const invalidateAll = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['personnel-summary'] }),
      queryClient.invalidateQueries({ queryKey: ['personnel-meta'] }),
      queryClient.invalidateQueries({ queryKey: ['personnel'] }),
      queryClient.invalidateQueries({ queryKey: ['personnel-detail'] }),
      queryClient.invalidateQueries({ queryKey: ['attendance-today'] }),
      queryClient.invalidateQueries({ queryKey: ['attendance-records'] }),
      queryClient.invalidateQueries({ queryKey: ['attendance-record-detail'] }),
      queryClient.invalidateQueries({ queryKey: ['attendance-exceptions'] }),
      queryClient.invalidateQueries({ queryKey: ['leaves'] }),
      queryClient.invalidateQueries({ queryKey: ['attendance-policy'] }),
    ])
  }

  const employeeMutation = useMutation({
    mutationFn: (values: EmployeeFormValues) => editingEmployee
      ? updateEmployee(editingEmployee.id, values)
      : createEmployee(values),
    onSuccess: async () => {
      message.success(editingEmployee ? '人员信息已更新' : '人员已新增')
      setEmployeeModalOpen(false)
      setEditingEmployee(null)
      employeeForm.resetFields()
      await invalidateAll()
    },
    onError: (error) => message.error(getErrorMessage(error, '人员信息保存失败')),
  })

  const employmentMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: EmploymentStatus }) => updateEmploymentStatus(id, status),
    onSuccess: async () => {
      message.success('人员在职状态已更新，历史业务记录继续保留')
      await invalidateAll()
    },
    onError: (error) => message.error(getErrorMessage(error, '状态更新失败')),
  })

  const adjustmentMutation = useMutation({
    mutationFn: (values: AdjustmentFormValues) => addAttendanceAdjustment(adjustmentRecordId!, {
      ...values,
      operator: currentAccountName,
    }),
    onSuccess: async () => {
      const recordId = adjustmentRecordId
      message.success('考勤修正已保存')
      setAdjustmentModalOpen(false)
      setAdjustmentRecordId(null)
      adjustmentForm.resetFields()
      await invalidateAll()
      if (recordId) setAttendanceDrawerId(recordId)
    },
    onError: (error) => message.error(getErrorMessage(error, '考勤操作失败')),
  })

  const leaveMutation = useMutation({
    mutationFn: (values: LeaveInput) => createLeave(values),
    onSuccess: async () => {
      message.success('请假申请已提交，审批完成后才会更新考勤状态')
      setLeaveModalOpen(false)
      setLeaveTargetRecord(null)
      leaveForm.resetFields()
      await invalidateAll()
    },
    onError: (error) => message.error(getErrorMessage(error, '请假登记失败')),
  })

  const leaveApprovalMutation = useMutation({
    mutationFn: ({ target, values }: { target: NonNullable<typeof leaveApprovalTarget>; values: LeaveApprovalFormValues }) => {
      const input: LeaveApprovalInput = { role: target.role, ...values }
      return target.kind === 'leave'
        ? approveLeave(target.leave.id, input)
        : approveLeaveCancellation(target.leave.id, input)
    },
    onSuccess: async (_, variables) => {
      const stageName = variables.target.role === 'supervisor' ? '部门主管审核' : '管理员审核'
      message.success(variables.values.decision === 'approved' ? `${stageName}已通过` : `${stageName}已驳回`)
      setLeaveApprovalTarget(null)
      leaveApprovalForm.resetFields()
      await invalidateAll()
    },
    onError: (error) => message.error(getErrorMessage(error, '审批操作失败')),
  })

  const leaveCancellationMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: LeaveCancellationFormValues }) => requestLeaveCancellation(id, values),
    onSuccess: async () => {
      message.success('销假申请已提交，审核期间仍可同步实际打卡')
      setLeaveCancellationTarget(null)
      leaveCancellationForm.resetFields()
      await invalidateAll()
    },
    onError: (error) => message.error(getErrorMessage(error, '销假申请提交失败')),
  })

  const syncMutation = useMutation({
    mutationFn: syncAttendance,
    onSuccess: async () => {
      message.success('考勤数据同步完成')
      setSyncResultOpen(true)
      await invalidateAll()
    },
    onError: (error) => message.error(getErrorMessage(error, '考勤同步失败')),
  })

  const attendancePolicyMutation = useMutation({
    mutationFn: (values: AttendancePolicyFormValues) => updateAttendancePolicy(values),
    onSuccess: async () => {
      message.success('公司上班时间规定已更新')
      setAttendancePolicyModalOpen(false)
      await invalidateAll()
    },
    onError: (error) => message.error(getErrorMessage(error, '上班时间设置保存失败')),
  })

  useEffect(() => {
    const failedQuery = [summaryQuery, metaQuery, personnelQuery, todayQuery]
      .find((query) => query.isError)
    if (failedQuery?.error) message.error(getErrorMessage(failedQuery.error, '人员考勤数据加载失败'))
  }, [message, metaQuery, personnelQuery, summaryQuery, todayQuery])

  const positionOptions = useMemo(
    () => (metaQuery.data?.positions ?? [])
      .filter((item) => !selectedDepartmentId || item.departmentId === selectedDepartmentId)
      .map((item) => ({ value: item.id, label: item.name })),
    [metaQuery.data?.positions, selectedDepartmentId],
  )

  const openEmployeeModal = (employee?: Employee): void => {
    setEditingEmployee(employee ?? null)
    setEmployeeModalOpen(true)
    if (employee) {
      employeeForm.setFieldsValue({
        employeeNo: employee.employeeNo,
        name: employee.name,
        phone: employee.phone,
        email: employee.email,
        departmentId: employee.departmentId,
        positionId: employee.positionId,
        hireDate: employee.hireDate,
        supervisor: employee.supervisor,
        role: employee.role,
        employmentStatus: employee.employmentStatus,
        attendanceSource: employee.attendanceSource,
        attendanceEmployeeId: employee.attendanceEmployeeId,
        shiftId: employee.shiftId,
        note: employee.note,
      })
    } else {
      employeeForm.resetFields()
      employeeForm.setFieldsValue({
        employmentStatus: 'active',
        attendanceSource: 'local',
        shiftId: 'S001',
      })
    }
  }

  const requestEmploymentStatus = (employee: Employee, status: EmploymentStatus): void => {
    if (status === employee.employmentStatus) return
    const submit = () => employmentMutation.mutate({ id: employee.id, status })
    if (status === 'resigned') {
      modal.confirm({
        title: `确认将${employee.name}设为离职？`,
        content: '人员档案及生产、审批、仓库、考勤等历史记录都会保留，系统账号将停用。',
        okText: '确认离职',
        cancelText: '取消',
        onOk: submit,
      })
      return
    }
    submit()
  }

  const selectStatCard = (key: keyof PersonnelSummary, filter: TodaySummaryFilter): void => {
    const deselecting = activeStatKey === key && filter !== 'all'
    setActiveStatKey(deselecting || filter === 'all' ? null : key)
    setTodayFilters((current) => ({
      ...current,
      summaryFilter: deselecting || filter === 'all' ? undefined : filter,
    }))
  }

  const leaveForRecord = (record: AttendanceRecord): LeaveRecord | undefined =>
    leavesQuery.data?.find((leave) => leave.employeeId === record.employeeId && leave.startTime.slice(0, 10) === record.date)

  const nextApprovalRole = (leave: LeaveRecord, kind: 'leave' | 'cancellation'): LeaveApprovalRole | null => {
    const status = kind === 'leave' ? leave.status : leave.cancellationStatus
    if (status === 'pending_supervisor') return 'supervisor'
    if (status === 'pending_admin') return 'admin'
    return null
  }

  const openLeaveApproval = (leave: LeaveRecord, kind: 'leave' | 'cancellation'): void => {
    const role = nextApprovalRole(leave, kind)
    if (!role) return
    setLeaveApprovalTarget({ leave, kind, role })
    leaveApprovalForm.resetFields()
    leaveApprovalForm.setFieldsValue({ decision: 'approved', operator: role === 'supervisor' ? '部门主管' : '系统管理员', comment: '' })
  }

  const openLeaveCancellation = (leave: LeaveRecord): void => {
    setLeaveCancellationTarget(leave)
    leaveCancellationForm.resetFields()
    leaveCancellationForm.setFieldsValue({
      reason: '员工提前返岗，申请销假',
      expectedReturnTime: `${leave.startTime.slice(0, 10)}T13:30`,
      checkInTime: leave.cancellationCheckIn ?? '08:28',
      checkOutTime: leave.cancellationCheckOut ?? '17:36',
    })
  }

  const openLeaveModal = (record?: AttendanceRecord): void => {
    const policy = attendancePolicyQuery.data
    setLeaveTargetRecord(record ?? null)
    leaveForm.resetFields()
    leaveForm.setFieldsValue({
      type: 'personal',
      startTime: `${record?.date ?? todayFilters.date ?? mockToday}T${policy?.startTime ?? '08:30'}`,
      endTime: `${record?.date ?? todayFilters.date ?? mockToday}T${policy?.endTime ?? '17:30'}`,
    })
    setLeaveModalOpen(true)
  }

  const openAttendancePolicyModal = (): void => {
    attendancePolicyForm.setFieldsValue(attendancePolicyQuery.data ?? {
      startTime: '08:30',
      endTime: '17:30',
      flexibleEnabled: false,
      flexibleMinutes: 30,
    })
    setAttendancePolicyModalOpen(true)
  }

  const leaveAction = (record: AttendanceRecord) => {
    const leave = leaveForRecord(record)
    if (!leave) return <Button type='link' size='small' onClick={() => openLeaveModal(record)}>补假</Button>
    if (leave.status === 'pending_supervisor' || leave.status === 'pending_admin') {
      return <Button type='link' size='small' onClick={() => openLeaveApproval(leave, 'leave')}>{leave.status === 'pending_supervisor' ? '主管审核' : '管理员审核'}</Button>
    }
    if (leave.status === 'rejected') return <Tag color='error'>请假已驳回</Tag>
    if (leave.cancellationStatus === 'none') return <Button type='link' size='small' danger onClick={() => openLeaveCancellation(leave)}>销假</Button>
    if (leave.cancellationStatus === 'pending_supervisor' || leave.cancellationStatus === 'pending_admin') {
      return <Button type='link' size='small' onClick={() => openLeaveApproval(leave, 'cancellation')}>{leave.cancellationStatus === 'pending_supervisor' ? '主管审核销假' : '管理员审核销假'}</Button>
    }
    if (leave.cancellationStatus === 'approved') return <Tag color='success'>已销假</Tag>
    if (leave.cancellationStatus === 'rejected') return <Tag color='error'>销假驳回</Tag>
    return <span className='muted-value'>—</span>
  }

  const openAdjustment = (): void => {
    const record = attendanceDetailQuery.data
    if (!record) return
    adjustmentForm.resetFields()
    adjustmentForm.setFieldsValue({
      method: 'correct_time',
      adjustedCheckIn: record.effectiveCheckIn,
      adjustedCheckOut: record.effectiveCheckOut,
      adjustedStatus: record.effectiveStatus,
      reason: '',
    })
    setAdjustmentRecordId(record.id)
    setAttendanceDrawerId(null)
    setAdjustmentModalOpen(true)
  }

  const closeAdjustment = (): void => {
    const recordId = adjustmentRecordId
    setAdjustmentModalOpen(false)
    setAdjustmentRecordId(null)
    adjustmentForm.resetFields()
    if (recordId) setAttendanceDrawerId(recordId)
  }

  const submitLeave = (values: LeaveFormValues): void => {
    const { attachmentsValue, ...input } = values
    const employeeId = leaveTargetRecord?.employeeId ?? currentEmployeeQuery.data?.id
    leaveMutation.mutate({ ...input, employeeId, attachments: attachmentNames(attachmentsValue), createdBy: currentEmployeeQuery.data?.name ?? '系统管理员' })
  }

  const personnelColumns: ColumnsType<Employee> = [
    {
      title: '姓名', dataIndex: 'name', key: 'name', width: 110, fixed: 'left',
      render: (name: string, employee) => (
        <button type='button' className='personnel-name-link' onClick={() => setEmployeeDrawerId(employee.id)}>{name}</button>
      ),
    },
    { title: '工号', dataIndex: 'employeeNo', key: 'employeeNo', width: 88 },
    { title: '部门', dataIndex: 'departmentName', key: 'departmentName', width: 105 },
    { title: '岗位', dataIndex: 'positionName', key: 'positionName', width: 110 },
    { title: '系统角色', dataIndex: 'role', key: 'role', width: 96, render: (role: string) => <Tag color='blue'>{role}</Tag> },
    { title: '联系方式', dataIndex: 'phone', key: 'phone', width: 132, render: maskPhone },
    {
      title: '在职状态', dataIndex: 'employmentStatus', key: 'employmentStatus', width: 118,
      render: (status: EmploymentStatus, employee) => (
        <Select
          variant='borderless'
          value={status}
          className='employment-status-select'
          onChange={(value) => requestEmploymentStatus(employee, value)}
          options={Object.entries(employmentStatusMeta).map(([value, item]) => ({ value, label: item.label }))}
        />
      ),
    },
    {
      title: '考勤绑定', dataIndex: 'attendanceBindingStatus', key: 'attendanceBindingStatus', width: 110,
      render: (status: Employee['attendanceBindingStatus']) => (
        <Tag color={status === 'bound' ? 'success' : status === 'error' ? 'error' : 'default'} icon={<LinkOutlined />}>
          {status === 'bound' ? '已绑定' : status === 'error' ? '绑定异常' : '未绑定'}
        </Tag>
      ),
    },
    { title: '最近更新时间', dataIndex: 'updatedAt', key: 'updatedAt', width: 142, render: (value: string) => value.slice(5) },
    {
      title: '操作', key: 'action', width: 80, fixed: 'right',
      render: (_, employee) => <Button type='link' size='small' icon={<EditOutlined />} onClick={() => openEmployeeModal(employee)}>编辑</Button>,
    },
  ]

  const todayColumns: ColumnsType<AttendanceRecord> = [
    {
      title: '姓名', dataIndex: 'employeeName', key: 'employeeName', width: 110, fixed: 'left',
      render: (name: string, record) => (
        <button type='button' className='personnel-name-link' onClick={() => setEmployeeDrawerId(record.employeeId)}>{name}</button>
      ),
    },
    {
      title: '考勤状态', dataIndex: 'effectiveCategory', key: 'effectiveCategory', width: 118, align: 'center', fixed: 'left',
      render: (category: AttendanceCategory, record) => attendanceCategoryTag(category, () => setAttendanceDrawerId(record.id)),
    },
    {
      title: '部门 / 岗位', key: 'organization', width: 170,
      render: (_, record) => <div className='organization-cell'><strong>{record.departmentName}</strong><span>{record.positionName}</span></div>,
    },
    {
      title: '排班', key: 'shift', width: 150,
      render: (_, record) => <div className='shift-cell'><strong>{record.shiftName}</strong><span>{record.scheduledStart} - {record.scheduledEnd}</span></div>,
    },
    { title: '上班时间', dataIndex: 'effectiveCheckIn', key: 'checkIn', width: 96, align: 'center', render: (value: string | null) => value ?? '—' },
    { title: '下班时间', dataIndex: 'effectiveCheckOut', key: 'checkOut', width: 96, align: 'center', render: (value: string | null) => value ?? '—' },
    { title: '异常情况', dataIndex: 'anomaly', key: 'anomaly', width: 180, render: (value: string) => <span className={value === '—' ? 'muted-value' : 'exception-text'}>{value}</span> },
    { title: '数据来源', dataIndex: 'sourceLabel', key: 'source', width: 120, render: (value: string) => <Tag>{value}</Tag> },
    { title: '操作', key: 'leaveAction', width: 132, fixed: 'right', align: 'center', render: (_, record) => leaveAction(record) },
  ]

  const departmentOptions = (metaQuery.data?.departments ?? []).map((item) => ({ value: item.id, label: item.name }))
  const allPositionOptions = (metaQuery.data?.positions ?? []).map((item) => ({ value: item.id, label: item.name }))
  const attendanceStatusOptions = Object.entries(attendanceStatusMeta).map(([value, item]) => ({ value, label: item.label }))
  const activeAttendanceView = attendanceViewMeta[todayFilters.summaryFilter ?? 'all']

  const personnelTab = (
    <div className='attendance-tab-content'>
      <Card className='attendance-filter-card' variant='borderless'>
        <Form<PersonnelFilterValues>
          form={personnelForm}
          className='attendance-filter-form personnel-filter-form'
          onFinish={(values) => setPersonnelFilters({ ...values, keyword: values.keyword?.trim() || undefined, page: 1, pageSize })}
        >
          <Form.Item name='keyword'><Input allowClear prefix={<SearchOutlined />} placeholder='姓名 / 工号 / 手机号' /></Form.Item>
          <Form.Item name='department'><Select allowClear placeholder='部门' options={departmentOptions} /></Form.Item>
          <Form.Item name='position'><Select allowClear placeholder='岗位' options={allPositionOptions} /></Form.Item>
          <Form.Item name='employmentStatus'><Select allowClear placeholder='在职状态' options={Object.entries(employmentStatusMeta).map(([value, item]) => ({ value, label: item.label }))} /></Form.Item>
          <Form.Item name='role'><Select allowClear placeholder='系统角色' options={(metaQuery.data?.roles ?? []).map((value) => ({ value, label: value }))} /></Form.Item>
          <Form.Item name='attendanceBinding'><Select allowClear placeholder='考勤绑定' options={[{ value: 'bound', label: '已绑定' }, { value: 'unbound', label: '未绑定' }, { value: 'error', label: '绑定异常' }]} /></Form.Item>
          <div className='attendance-filter-actions'>
            <Button type='primary' htmlType='submit' icon={<SearchOutlined />}>查询</Button>
            <Button onClick={() => { personnelForm.resetFields(); setPersonnelFilters({ page: 1, pageSize }) }}>重置</Button>
          </div>
        </Form>
      </Card>
      <Card className='attendance-table-card' variant='borderless'>
        <div className='attendance-table-heading'>
          <div><Typography.Title level={4}>人员档案</Typography.Title><Typography.Text type='secondary'>离职人员仅停用账号，历史业务与考勤记录永久保留</Typography.Text></div>
          <span className='attendance-table-count'><TeamOutlined /> 共 {personnelQuery.data?.total ?? 0} 人</span>
        </div>
        <Table<Employee>
          rowKey='id'
          columns={personnelColumns}
          dataSource={personnelQuery.data?.items ?? []}
          loading={personnelQuery.isLoading}
          scroll={{ x: 1180 }}
          className='attendance-table'
          pagination={{
            current: personnelFilters.page,
            pageSize: personnelFilters.pageSize,
            total: personnelQuery.data?.total ?? 0,
            showSizeChanger: false,
            hideOnSinglePage: true,
            showTotal: (total) => `共 ${total} 人`,
            onChange: (page) => setPersonnelFilters((current) => ({ ...current, page })),
          }}
        />
      </Card>
    </div>
  )

  const todayTab = (
    <div className='attendance-tab-content'>
      <Card className='attendance-filter-card' variant='borderless'>
        <Form<TodayFilterValues>
          form={todayForm}
          className='attendance-filter-form today-filter-form'
          onFinish={(values) => {
            setActiveStatKey(null)
            setTodayFilters({
              keyword: values.keyword?.trim() || undefined,
              department: values.department,
              date: values.date?.format('YYYY-MM-DD') ?? todayFilters.date ?? mockToday,
            })
          }}
        >
          <Form.Item name='keyword'><Input allowClear prefix={<SearchOutlined />} placeholder='搜索姓名 / 工号' /></Form.Item>
          <Form.Item name='department'><Select allowClear placeholder='部门' options={departmentOptions} /></Form.Item>
          <Form.Item name='date'><DatePicker placeholder='日期' format='YYYY-MM-DD' /></Form.Item>
          <div className='attendance-filter-actions'>
            <Button type='primary' htmlType='submit' icon={<SearchOutlined />}>查询</Button>
            <Button onClick={() => { todayForm.resetFields(); setActiveStatKey(null); setTodayFilters({ date: mockToday }) }}>重置</Button>
          </div>
        </Form>
      </Card>
      <Card className='attendance-table-card' variant='borderless'>
        <div className='attendance-table-heading'>
          <div className='attendance-table-title-group'>
            <div className='attendance-table-title-row'>
              <Typography.Title level={4}>{activeAttendanceView.title}</Typography.Title>
              <Tooltip title={activeAttendanceView.tooltip} placement='top'>
                <button type='button' className='attendance-help-button' aria-label={`${activeAttendanceView.title}说明`}>
                  <QuestionCircleOutlined />
                </button>
              </Tooltip>
            </div>
            <Typography.Text type='secondary'>{todayFilters.date ?? mockToday}</Typography.Text>
          </div>
          <Space>
            {todayFilters.summaryFilter && todayFilters.summaryFilter !== 'all' && <Tag closable onClose={() => { setActiveStatKey(null); setTodayFilters((current) => ({ ...current, summaryFilter: undefined })) }}>统计筛选已生效</Tag>}
          </Space>
        </div>
        <Table<AttendanceRecord>
          rowKey='id'
          columns={todayColumns}
          dataSource={todayQuery.data ?? []}
          loading={todayQuery.isLoading}
          scroll={{ x: 1120 }}
          className='attendance-table'
          pagination={{
            pageSize: 10,
            showSizeChanger: false,
            hideOnSinglePage: true,
            showTotal: (total) => `共 ${total} 人`,
          }}
          locale={{ emptyText: '暂无符合条件的今日考勤记录' }}
        />
      </Card>
    </div>
  )

  const activeEmployee = employeeQuery.data
  const activeRecord = attendanceDetailQuery.data
  const approvalSteps = leaveApprovalTarget
    ? leaveApprovalTarget.kind === 'leave'
      ? leaveApprovalTarget.leave.approvals
      : leaveApprovalTarget.leave.cancellationApprovals
    : []
  const supervisorApproval = approvalSteps.find((step) => step.role === 'supervisor')
  const adminApproval = approvalSteps.find((step) => step.role === 'admin')
  const approvalModalTitle = leaveApprovalTarget
    ? `${leaveApprovalTarget.role === 'supervisor' ? '部门主管' : '管理员'}${leaveApprovalTarget.kind === 'cancellation' ? '销假审核' : '请假审核'}`
    : '审核'

  return (
    <div className='personnel-attendance-page'>
      <div className='attendance-page-heading'>
        <div>
          <Typography.Title level={3}>{personnelOnly ? '人员管理' : '考勤记录'}</Typography.Title>
          <Typography.Paragraph>
            {personnelOnly ? '统一管理人员档案、部门岗位及考勤身份绑定' : '统一管理每日出勤、历史记录及考勤异常'}
          </Typography.Paragraph>
        </div>
        <Space>
          {personnelOnly ? (
            <Button type='primary' icon={<UserAddOutlined />} onClick={() => openEmployeeModal()}>新增人员</Button>
          ) : (
            <>
              <Button
                icon={<SettingOutlined />}
                loading={attendancePolicyQuery.isLoading}
                onClick={openAttendancePolicyModal}
              >上班时间设置</Button>
              <Button icon={<CoffeeOutlined />} onClick={() => openLeaveModal()}>登记请假</Button>
              <Button type='primary' icon={<SyncOutlined spin={syncMutation.isPending} />} loading={syncMutation.isPending} onClick={() => syncMutation.mutate()}>同步考勤</Button>
            </>
          )}
        </Space>
      </div>

      {personnelOnly ? (
        <div className='personnel-standalone-workspace'>{personnelTab}</div>
      ) : (
        <>
          <div className='attendance-stat-grid'>
            {attendanceStatCards.map((card) => (
              <Card
                key={card.key}
                variant='borderless'
                className={`attendance-stat-card stat-${card.className} ${activeStatKey === card.key ? 'is-active' : ''}`}
                onClick={() => selectStatCard(card.key, card.filter)}
              >
                <span className='attendance-stat-icon'>{card.icon}</span>
                <Statistic title={card.label} value={summaryQuery.data?.[card.key] ?? 0} loading={summaryQuery.isLoading} />
              </Card>
            ))}
          </div>

          <Card className='attendance-workspace-card attendance-single-workspace' variant='borderless'>
            {todayTab}
          </Card>
        </>
      )}

      <Modal
        open={attendancePolicyModalOpen}
        title='公司上班时间规定'
        width={580}
        okText='保存设置'
        cancelText='取消'
        confirmLoading={attendancePolicyMutation.isPending}
        onOk={() => attendancePolicyForm.submit()}
        onCancel={() => setAttendancePolicyModalOpen(false)}
        forceRender
        destroyOnHidden
      >
        <Alert
          className='attendance-modal-alert'
          type='info'
          showIcon
          title='设置适用于标准班。保存后将按新规则重新计算标准班考勤状态。'
        />
        <Form<AttendancePolicyFormValues>
          form={attendancePolicyForm}
          layout='vertical'
          onFinish={(values) => attendancePolicyMutation.mutate(values)}
        >
          <div className='attendance-form-grid'>
            <Form.Item label='上班时间' name='startTime' rules={[{ required: true, message: '请选择上班时间' }]}>
              <Input type='time' />
            </Form.Item>
            <Form.Item label='下班时间' name='endTime' rules={[{ required: true, message: '请选择下班时间' }]}>
              <Input type='time' />
            </Form.Item>
          </div>
          <Form.Item label='弹性上班' name='flexibleEnabled' valuePropName='checked'>
            <Switch checkedChildren='启用' unCheckedChildren='关闭' />
          </Form.Item>
          <Form.Item
            label='弹性时长'
            name='flexibleMinutes'
            rules={flexibleEnabled ? [
              { required: true, message: '请填写弹性时长' },
              { type: 'number', min: 1, message: '弹性时长至少为 1 分钟' },
            ] : []}
            extra={flexibleEnabled ? '在规定上班时间后的弹性时长内打卡，不计为迟到。' : undefined}
          >
            <InputNumber min={flexibleEnabled ? 1 : 0} max={180} precision={0} addonAfter='分钟' disabled={!flexibleEnabled} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={employeeModalOpen}
        title={editingEmployee ? '编辑人员' : '新增人员'}
        width={760}
        okText='保存'
        cancelText='取消'
        confirmLoading={employeeMutation.isPending}
        onOk={() => employeeForm.submit()}
        onCancel={() => { setEmployeeModalOpen(false); setEditingEmployee(null); employeeForm.resetFields() }}
        forceRender
        destroyOnHidden
      >
        <Alert className='attendance-modal-alert' type='info' showIcon title='内部工号与外部考勤编号相互独立，请按实际考勤平台填写。' />
        <Form<EmployeeFormValues> form={employeeForm} layout='vertical' className='attendance-modal-form' onFinish={(values) => employeeMutation.mutate(values)}>
          <div className='attendance-form-grid'>
            <Form.Item label='姓名' name='name' rules={[{ required: true, message: '请输入姓名' }]}><Input placeholder='请输入姓名' /></Form.Item>
            <Form.Item label='工号' name='employeeNo' rules={[{ required: true, message: '请输入工号' }]}><Input placeholder='例如 E001' /></Form.Item>
            <Form.Item label='手机号' name='phone' rules={[{ required: true, message: '请输入手机号' }]}><Input placeholder='请输入手机号' /></Form.Item>
            <Form.Item label='邮箱' name='email' rules={[{ type: 'email', message: '请输入正确的邮箱' }]}><Input placeholder='请输入邮箱' /></Form.Item>
            <Form.Item label='部门' name='departmentId' rules={[{ required: true, message: '请选择部门' }]}><Select placeholder='请选择部门' options={departmentOptions} onChange={() => employeeForm.setFieldValue('positionId', undefined)} /></Form.Item>
            <Form.Item label='岗位' name='positionId' rules={[{ required: true, message: '请选择岗位' }]}><Select placeholder='请选择岗位' options={positionOptions} /></Form.Item>
            <Form.Item label='入职日期' name='hireDate' rules={[{ required: true, message: '请选择入职日期' }]}><Input type='date' /></Form.Item>
            <Form.Item label='直属负责人' name='supervisor'><Input placeholder='请输入直属负责人' /></Form.Item>
            <Form.Item label='系统角色' name='role' rules={[{ required: true, message: '请选择系统角色' }]}><Select placeholder='请选择角色' options={(metaQuery.data?.roles ?? []).map((value) => ({ value, label: value }))} /></Form.Item>
            <Form.Item label='在职状态' name='employmentStatus' rules={[{ required: true }]}><Select options={Object.entries(employmentStatusMeta).map(([value, item]) => ({ value, label: item.label }))} /></Form.Item>
            <Form.Item label='基础班次' name='shiftId' rules={[{ required: true, message: '请选择基础班次' }]}><Select options={(metaQuery.data?.shifts ?? []).map((item) => ({ value: item.id, label: `${item.name} · ${item.start} - ${item.end}` }))} /></Form.Item>
            <div />
          </div>
          <Divider titlePlacement='left'>考勤系统</Divider>
          <div className='attendance-form-grid'>
            <Form.Item label='考勤来源' name='attendanceSource' rules={[{ required: true }]}><Select options={Object.entries(sourceLabels).filter(([value]) => value !== 'manual').map(([value, label]) => ({ value, label }))} /></Form.Item>
            <Form.Item label='外部人员编号' name='attendanceEmployeeId'><Input placeholder='例如 DT83920' /></Form.Item>
          </div>
          <Form.Item label='备注' name='note'><Input.TextArea rows={3} placeholder='选填' /></Form.Item>
        </Form>
      </Modal>

      <Drawer
        open={Boolean(employeeDrawerId)}
        size={680}
        title={activeEmployee ? `${activeEmployee.name} · 人员档案` : '人员档案'}
        onClose={() => setEmployeeDrawerId(null)}
        extra={activeEmployee && <Button icon={<EditOutlined />} onClick={() => openEmployeeModal(activeEmployee)}>编辑人员</Button>}
        className='attendance-detail-drawer'
      >
        {employeeQuery.isLoading ? <Skeleton active /> : activeEmployee ? (
          <>
            <div className='employee-profile-hero'>
              <Avatar size={68}>{activeEmployee.name.slice(-2)}</Avatar>
              <div><Typography.Title level={4}>{activeEmployee.name}</Typography.Title><Typography.Text>{activeEmployee.employeeNo} · {activeEmployee.departmentName} · {activeEmployee.positionName}</Typography.Text></div>
              <Tag color={employmentStatusMeta[activeEmployee.employmentStatus].color}>{employmentStatusMeta[activeEmployee.employmentStatus].label}</Tag>
            </div>
            <section className='drawer-section'><Typography.Title level={5}>基本信息</Typography.Title><Descriptions column={2} size='small' items={[
              { key: 'name', label: '姓名', children: activeEmployee.name },
              { key: 'no', label: '工号', children: activeEmployee.employeeNo },
              { key: 'phone', label: '手机号', children: activeEmployee.phone },
              { key: 'email', label: '邮箱', children: activeEmployee.email || '—' },
              { key: 'hireDate', label: '入职日期', children: activeEmployee.hireDate },
            ]} /></section>
            <section className='drawer-section'><Typography.Title level={5}>组织信息</Typography.Title><Descriptions column={2} size='small' items={[
              { key: 'department', label: '部门', children: activeEmployee.departmentName },
              { key: 'position', label: '岗位', children: activeEmployee.positionName },
              { key: 'supervisor', label: '直属负责人', children: activeEmployee.supervisor || '—' },
              { key: 'shift', label: '基础班次', children: metaQuery.data?.shifts.find((item) => item.id === activeEmployee.shiftId)?.name ?? '—' },
            ]} /></section>
            <section className='drawer-section'><Typography.Title level={5}>系统账号</Typography.Title><Descriptions column={2} size='small' items={[
              { key: 'account', label: '登录账号', children: activeEmployee.loginAccount },
              { key: 'role', label: '角色', children: activeEmployee.role },
              { key: 'status', label: '账号状态', children: <Tag color={activeEmployee.accountStatus === 'enabled' ? 'success' : 'default'}>{activeEmployee.accountStatus === 'enabled' ? '启用' : '停用'}</Tag> },
              { key: 'login', label: '最近登录', children: activeEmployee.lastLoginAt ?? '—' },
            ]} /></section>
            <section className='drawer-section'><Typography.Title level={5}>考勤绑定</Typography.Title><Descriptions column={2} size='small' items={[
              { key: 'source', label: '考勤来源', children: sourceLabels[activeEmployee.attendanceSource] },
              { key: 'externalId', label: '外部人员 ID', children: <Typography.Text copyable={Boolean(activeEmployee.attendanceEmployeeId)}>{activeEmployee.attendanceEmployeeId ?? '未绑定'}</Typography.Text> },
              { key: 'syncTime', label: '最近同步', children: activeEmployee.lastSyncAt ?? '—' },
              { key: 'syncStatus', label: '同步状态', children: <Tag color={activeEmployee.syncStatus === 'success' ? 'success' : activeEmployee.syncStatus === 'failed' ? 'error' : 'default'}>{activeEmployee.syncStatus === 'success' ? '成功' : activeEmployee.syncStatus === 'failed' ? '失败' : '未同步'}</Tag> },
            ]} /></section>
            <section className='drawer-section'>
              <Typography.Title level={5}>最近考勤</Typography.Title>
              {employeeRecentQuery.data?.items.length ? <div className='recent-attendance-list'>{employeeRecentQuery.data.items.map((record) => <button type='button' key={record.id} onClick={() => { setEmployeeDrawerId(null); setAttendanceDrawerId(record.id) }}><span>{record.date}</span>{attendanceTag(record.effectiveStatus)}<span>{record.effectiveCheckIn ?? '—'} / {record.effectiveCheckOut ?? '—'}</span></button>)}</div> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description='暂无考勤记录' />}
            </section>
            <section className='drawer-section'><Typography.Title level={5}>业务记录</Typography.Title><div className='business-stats-grid'>
              <div><strong>{activeEmployee.businessStats.technicalConfirmations}</strong><span>技术确认</span></div>
              <div><strong>{activeEmployee.businessStats.productionTasks}</strong><span>生产任务</span></div>
              <div><strong>{activeEmployee.businessStats.warehouseOperations}</strong><span>仓库操作</span></div>
              <div><strong>{activeEmployee.businessStats.approvals}</strong><span>审批</span></div>
            </div></section>
          </>
        ) : <Empty description='人员不存在' />}
      </Drawer>

      <Drawer
        open={Boolean(attendanceDrawerId)}
        width={680}
        title={activeRecord ? `${activeRecord.employeeName} · ${activeRecord.date} 考勤详情` : '考勤详情'}
        onClose={() => setAttendanceDrawerId(null)}
        extra={activeRecord && <Button type='primary' icon={<EditOutlined />} onClick={openAdjustment}>人工修正</Button>}
        className='attendance-detail-drawer'
        rootClassName='attendance-record-drawer'
      >
        {attendanceDetailQuery.isLoading ? <Skeleton active /> : activeRecord ? (
          <>
            <Alert type='info' showIcon title={`原始来源：${activeRecord.sourceLabel}`} description={activeRecord.hasAdjustment ? '当前展示结果包含人工修正；原始打卡与来源数据仍完整保留。' : '当前暂无人工修正记录。'} />
            <section className='drawer-section attendance-result-section'><Typography.Title level={5}>排班与结果</Typography.Title><Descriptions column={2} items={[
              { key: 'shift', label: '排班', children: activeRecord.shiftName },
              { key: 'schedule', label: '应出勤时间', children: `${activeRecord.scheduledStart} - ${activeRecord.scheduledEnd}` },
              { key: 'checkin', label: '上班打卡', children: activeRecord.effectiveCheckIn ?? '—' },
              { key: 'checkout', label: '下班打卡', children: activeRecord.effectiveCheckOut ?? '—' },
              { key: 'duration', label: '工作时长', children: activeRecord.workDuration },
              { key: 'status', label: '考勤结果', children: attendanceTag(activeRecord.effectiveStatus) },
              { key: 'source', label: '数据来源', children: activeRecord.sourceLabel },
            ]} /></section>
            <section className='drawer-section'>
              <Typography.Title level={5}>原始打卡记录</Typography.Title>
              {activeRecord.rawPunches.length ? <Timeline items={activeRecord.rawPunches.map((punch) => ({ color: 'blue', content: <div className='punch-timeline-item'><strong>{punch.time}</strong><span>{punch.event} · {punch.device}</span></div> }))} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description='无原始打卡记录' />}
            </section>
            <section className='drawer-section'>
              <Typography.Title level={5}>人工修改记录</Typography.Title>
              {activeRecord.adjustments.length ? <Timeline items={activeRecord.adjustments.map((item) => ({ color: 'gold', content: <div className='adjustment-record'><div><Tag color='gold'>{adjustmentMethodLabels[item.method]}</Tag><strong>{item.operator}</strong><span>{item.createdAt}</span></div><p>原始：{item.originalCheckIn ?? '无上班打卡'} / {item.originalCheckOut ?? '无下班打卡'} · {attendanceStatusMeta[item.originalStatus].label}</p><p>修正：{item.adjustedCheckIn ?? '—'} / {item.adjustedCheckOut ?? '—'} · {attendanceStatusMeta[item.adjustedStatus].label}</p><p>原因：{item.reason}{item.note ? `；${item.note}` : ''}</p></div> }))} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description='暂无人工修改记录' />}
            </section>
          </>
        ) : <Empty description='考勤记录不存在' />}
      </Drawer>

      <Modal
        open={adjustmentModalOpen}
        title='人工修正考勤'
        okText='保存记录'
        cancelText='取消'
        confirmLoading={adjustmentMutation.isPending}
        onOk={() => adjustmentForm.submit()}
        onCancel={closeAdjustment}
        forceRender
        destroyOnHidden
      >
        <Alert className='attendance-modal-alert' type='warning' showIcon title='本次操作将新增人工修改记录，不会覆盖原始考勤数据。' />
        <Form<AdjustmentFormValues> form={adjustmentForm} layout='vertical' onFinish={(values) => adjustmentMutation.mutate(values)}>
          <Form.Item label='处理方式' name='method' rules={[{ required: true }]}><Select options={attendanceCorrectionMethodOptions} /></Form.Item>
          <div className='attendance-form-grid'>
            <Form.Item label='修正后的上班时间' name='adjustedCheckIn'><Input type='time' /></Form.Item>
            <Form.Item label='修正后的下班时间' name='adjustedCheckOut'><Input type='time' /></Form.Item>
          </div>
          <Form.Item label='修正后的考勤状态' name='adjustedStatus' rules={[{ required: true }]}><Select options={attendanceStatusOptions} /></Form.Item>
          <Form.Item label='处理原因' name='reason' rules={[{ required: true, message: '请输入处理原因' }]}><Input.TextArea rows={3} /></Form.Item>
        </Form>
      </Modal>

      <Modal
        open={leaveModalOpen}
        title={leaveTargetRecord ? `补假 · ${leaveTargetRecord.employeeName}` : '申请请假'}
        width={620}
        okText='提交请假申请'
        cancelText='取消'
        confirmLoading={leaveMutation.isPending}
        onOk={() => leaveForm.submit()}
        onCancel={() => { setLeaveModalOpen(false); setLeaveTargetRecord(null) }}
        forceRender
        destroyOnHidden
      >
        <Alert
          className='attendance-modal-alert'
          type='info'
          showIcon
          title={leaveTargetRecord
            ? `正在为 ${leaveTargetRecord.employeeName} 补假；部门主管和管理员全部通过后，考勤才变更为请假。`
            : `系统已自动识别当前账号：${currentEmployeeQuery.data?.name ?? '读取中'}；请假统一由部门主管和管理员依次审批。`}
        />
        <Form<LeaveFormValues> form={leaveForm} layout='vertical' onFinish={submitLeave}>
          <div className='attendance-form-grid'>
            <Form.Item label='请假类型' name='type' rules={[{ required: true }]}><Select options={[{ value: 'personal', label: '事假' }, { value: 'sick', label: '病假' }, { value: 'annual', label: '年假' }, { value: 'compensatory', label: '调休' }, { value: 'other', label: '其他' }]} /></Form.Item>
            <div />
            <Form.Item label='开始时间' name='startTime' rules={[{ required: true }]}><Input type='datetime-local' /></Form.Item>
            <Form.Item label='结束时间' name='endTime' rules={[{ required: true }]}><Input type='datetime-local' /></Form.Item>
          </div>
          <Form.Item label='请假原因' name='reason' rules={[{ required: true, message: '请输入请假原因' }]}><Input.TextArea rows={3} /></Form.Item>
          <Form.Item label='附件' name='attachmentsValue' valuePropName='fileList' getValueFromEvent={(event: UploadValue) => event.fileList}><Upload beforeUpload={() => false} maxCount={3}><Button icon={<UploadOutlined />}>选择附件</Button></Upload></Form.Item>
          <Form.Item label='备注' name='note'><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      <Modal
        open={Boolean(leaveApprovalTarget)}
        title={approvalModalTitle}
        width={560}
        okText={leaveApprovalTarget?.role === 'supervisor' ? '提交主管审核' : '提交管理员审核'}
        cancelText='取消'
        confirmLoading={leaveApprovalMutation.isPending}
        onOk={() => leaveApprovalForm.submit()}
        onCancel={() => setLeaveApprovalTarget(null)}
        forceRender
        destroyOnHidden
      >
        {leaveApprovalTarget && <>
          <Alert
            className='attendance-modal-alert'
            type={leaveApprovalTarget.role === 'supervisor' ? 'info' : 'warning'}
            showIcon
            title={leaveApprovalTarget.role === 'supervisor'
              ? '当前为部门主管审核。主管审核通过后，申请才会进入管理员审核。'
              : '部门主管已审核通过，当前由管理员进行最终审核。管理员通过后才会更新考勤状态。'}
          />
          <Steps
            className='attendance-approval-steps'
            size='small'
            current={leaveApprovalTarget.role === 'supervisor' ? 0 : 1}
            items={[
              {
                title: '部门主管审核',
                status: supervisorApproval ? approvalStepStatus(supervisorApproval.status) : 'wait',
                description: supervisorApproval?.approver ?? '待部门主管处理',
              },
              {
                title: '管理员审核',
                status: adminApproval ? approvalStepStatus(adminApproval.status) : 'wait',
                description: adminApproval?.approver ?? '主管通过后处理',
              },
            ]}
          />
          <Descriptions className='exception-modal-summary' size='small' column={2} items={[
            { key: 'person', label: '人员', children: leaveApprovalTarget.leave.employeeName },
            { key: 'role', label: '当前审核', children: leaveApprovalTarget.role === 'supervisor' ? '部门主管审核' : '管理员审核' },
            { key: 'range', label: '请假时间', span: 2, children: `${leaveApprovalTarget.leave.startTime} 至 ${leaveApprovalTarget.leave.endTime}` },
            { key: 'reason', label: leaveApprovalTarget.kind === 'cancellation' ? '销假原因' : '请假原因', span: 2, children: leaveApprovalTarget.kind === 'cancellation' ? leaveApprovalTarget.leave.cancellationReason : leaveApprovalTarget.leave.reason },
          ]} />
          <Form<LeaveApprovalFormValues>
            form={leaveApprovalForm}
            layout='vertical'
            onFinish={(values) => leaveApprovalMutation.mutate({ target: leaveApprovalTarget, values })}
          >
            <Form.Item label='审核结果' name='decision' rules={[{ required: true }]}><Select options={[{ value: 'approved', label: '通过' }, { value: 'rejected', label: '驳回' }]} /></Form.Item>
            <Form.Item label='审核人' name='operator' rules={[{ required: true }]}><Input /></Form.Item>
            <Form.Item label='审核意见' name='comment'><Input.TextArea rows={3} /></Form.Item>
          </Form>
        </>}
      </Modal>

      <Modal
        open={Boolean(leaveCancellationTarget)}
        title='申请销假'
        width={540}
        okText='提交销假申请'
        cancelText='取消'
        confirmLoading={leaveCancellationMutation.isPending}
        onOk={() => leaveCancellationForm.submit()}
        onCancel={() => setLeaveCancellationTarget(null)}
        forceRender
        destroyOnHidden
      >
        <Alert className='attendance-modal-alert' type='info' showIcon title='销假审核期间保留实际打卡；部门主管和管理员全部通过后，考勤变为正常，异常说明保留“请假（已销假）”。' />
        <Form<LeaveCancellationFormValues>
          form={leaveCancellationForm}
          layout='vertical'
          onFinish={(values) => leaveCancellationTarget && leaveCancellationMutation.mutate({ id: leaveCancellationTarget.id, values })}
        >
          <Form.Item label='销假原因' name='reason' rules={[{ required: true, message: '请输入销假原因' }]}><Input.TextArea rows={3} /></Form.Item>
          <Form.Item label='预期返岗时间' name='expectedReturnTime' rules={[{ required: true, message: '请选择预期返岗时间' }]}><Input type='datetime-local' /></Form.Item>
          <div className='attendance-form-grid'>
            <Form.Item label='上班打卡时间' name='checkInTime' rules={[{ required: true, message: '请填写上班打卡时间' }]}><Input type='time' /></Form.Item>
            <Form.Item label='下班打卡时间' name='checkOutTime' rules={[{ required: true, message: '请填写下班打卡时间' }]}><Input type='time' /></Form.Item>
          </div>
        </Form>
      </Modal>

      <Modal open={syncResultOpen} title='考勤同步结果' footer={<Button type='primary' onClick={() => setSyncResultOpen(false)}>完成</Button>} onCancel={() => setSyncResultOpen(false)}>
        {syncMutation.data && <>
          <div className='sync-result-grid'>
            <div><strong>{syncMutation.data.success}</strong><span>成功</span></div>
            <div><strong>{syncMutation.data.created}</strong><span>新增</span></div>
            <div><strong>{syncMutation.data.updated}</strong><span>更新</span></div>
            <div className='is-danger'><strong>{syncMutation.data.unmatched}</strong><span>匹配失败</span></div>
          </div>
          <Divider titlePlacement='left'>匹配失败人员</Divider>
          <Table
            rowKey='attendanceEmployeeId'
            size='small'
            pagination={false}
            dataSource={syncMutation.data.failures}
            columns={[
              { title: '外部编号', dataIndex: 'attendanceEmployeeId' },
              { title: '姓名', dataIndex: 'name' },
              { title: '失败原因', dataIndex: 'reason', render: (value: string) => <span className='exception-text'>{value}</span> },
            ]}
          />
          <Alert className='sync-result-alert' type='warning' showIcon title='未匹配人员不会自动创建，请先核对人员档案和外部人员编号。' />
        </>}
      </Modal>
    </div>
  )
}

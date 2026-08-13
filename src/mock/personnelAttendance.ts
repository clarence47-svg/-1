import { delay, http, HttpResponse } from 'msw'
import type {
  AttendanceAdjustment,
  AttendanceAdjustmentInput,
  AttendanceCategory,
  AttendanceException,
  AttendanceExceptionQueryParams,
  AttendancePolicy,
  AttendancePolicyInput,
  AttendanceRecord,
  AttendanceRecordQueryParams,
  AttendanceSource,
  AttendanceStatus,
  Employee,
  EmployeeInput,
  EmployeeQueryParams,
  LeaveInput,
  LeaveApprovalInput,
  LeaveCancellationInput,
  LeaveRecord,
  PersonnelMeta,
  PersonnelPermissions,
  ResolveExceptionInput,
  TodayAttendanceQueryParams,
} from '../types/personnelAttendance'

const TODAY = '2026-08-11'
const ATTENDANCE_REFERENCE_TIME = `${TODAY} 20:30`

let attendancePolicy: AttendancePolicy = {
  startTime: '08:30',
  endTime: '17:30',
  flexibleEnabled: false,
  flexibleMinutes: 30,
}

const permissions: PersonnelPermissions = {
  canCreateEmployee: true,
  canEditEmployee: true,
  canChangeEmploymentStatus: true,
  canBindAttendanceIdentity: true,
  canViewAttendance: true,
  canAdjustAttendance: true,
  canResolveAttendanceException: true,
  canCreateLeave: true,
  canSyncAttendance: true,
}

const meta: PersonnelMeta = {
  departments: [
    { id: 'D001', name: '生产部' },
    { id: 'D002', name: '技术部' },
    { id: 'D003', name: '仓库' },
    { id: 'D004', name: '销售部' },
    { id: 'D005', name: '财务部' },
    { id: 'D006', name: '综合管理部' },
  ],
  positions: [
    { id: 'P001', name: '生产员', departmentId: 'D001' },
    { id: 'P002', name: '生产主管', departmentId: 'D001' },
    { id: 'P003', name: '技术员', departmentId: 'D002' },
    { id: 'P004', name: '技术主管', departmentId: 'D002' },
    { id: 'P005', name: '仓库员', departmentId: 'D003' },
    { id: 'P006', name: '销售专员', departmentId: 'D004' },
    { id: 'P007', name: '会计', departmentId: 'D005' },
    { id: 'P008', name: '行政专员', departmentId: 'D006' },
  ],
  shifts: [
    { id: 'S001', name: '标准班', start: attendancePolicy.startTime, end: attendancePolicy.endTime },
    { id: 'S002', name: '生产早班', start: '07:30', end: '16:30' },
    { id: 'S003', name: '生产晚班', start: '15:30', end: '00:30' },
  ],
  roles: ['管理员', '生产', '技术', '仓库', '销售', '财务', '普通员工'],
}

const departmentName = (id: string): string =>
  meta.departments.find((item) => item.id === id)?.name ?? '未分配'

const positionName = (id: string): string =>
  meta.positions.find((item) => item.id === id)?.name ?? '未分配'

const shiftById = (id: string) => meta.shifts.find((item) => item.id === id) ?? meta.shifts[0]

const now = (): string => {
  const date = new Date()
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const isAuthorized = (request: Request): boolean =>
  request.headers.get('Authorization') === 'Bearer mock-admin-token'

const unauthorized = () => HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })

const basePeople = [
  ['张三', 'D001', 'P001', '生产', 'S001', 'dingtalk', 'DT83920'],
  ['李四', 'D002', 'P003', '技术', 'S001', 'dingtalk', 'DT83921'],
  ['王五', 'D003', 'P005', '仓库', 'S001', 'local', 'LOCAL-E003'],
  ['赵六', 'D001', 'P002', '生产', 'S002', 'wecom', 'WX10231'],
  ['陈晨', 'D004', 'P006', '销售', 'S001', 'external', 'EXT-5205'],
  ['周航', 'D002', 'P004', '技术', 'S001', 'dingtalk', 'DT83925'],
  ['孙杰', 'D005', 'P007', '财务', 'S001', 'wecom', 'WX10236'],
  ['刘敏', 'D006', 'P008', '管理员', 'S001', 'local', 'LOCAL-E008'],
  ['何涛', 'D001', 'P001', '生产', 'S002', 'dingtalk', 'DT83929'],
  ['林雪', 'D004', 'P006', '销售', 'S001', 'external', 'EXT-5210'],
  ['郭鹏', 'D003', 'P005', '仓库', 'S001', 'wecom', 'WX10241'],
  ['唐静', 'D002', 'P003', '技术', 'S001', 'dingtalk', 'DT83932'],
] as const

const surnames = ['许', '郑', '冯', '邓', '曹', '彭', '曾', '蒋', '蔡', '潘', '袁', '于']
const givenNames = ['伟', '婷', '磊', '琳', '强', '悦', '超', '欣', '峰', '倩', '明', '璐']

const makeEmployee = (
  index: number,
  seed?: readonly [string, string, string, string, string, string, string],
): Employee => {
  const serial = String(index + 1).padStart(3, '0')
  const generatedDepartmentId = meta.departments[index % meta.departments.length].id
  const generatedPositions = meta.positions.filter((item) => item.departmentId === generatedDepartmentId)
  const generatedPositionId = generatedPositions[index % generatedPositions.length].id
  const name = seed?.[0] ?? `${surnames[index % surnames.length]}${givenNames[Math.floor(index / surnames.length) % givenNames.length]}`
  const deptId = seed?.[1] ?? generatedDepartmentId
  const posId = seed?.[2] ?? generatedPositionId
  const source = (seed?.[5] ?? (index % 4 === 0 ? 'wecom' : 'dingtalk')) as AttendanceSource
  const employmentStatus = index < 48 ? 'active' : index < 50 ? 'suspended' : 'resigned'

  return {
    id: `EMP-${serial}`,
    employeeNo: `E${serial}`,
    name,
    departmentId: deptId,
    departmentName: departmentName(deptId),
    positionId: posId,
    positionName: positionName(posId),
    role: seed?.[3] ?? (deptId === 'D001' ? '生产' : deptId === 'D002' ? '技术' : deptId === 'D003' ? '仓库' : '普通员工'),
    phone: `138${String(10000000 + index * 713).slice(-8)}`,
    email: `employee${serial}@opm.example.com`,
    hireDate: `202${index % 6}-${String((index % 9) + 1).padStart(2, '0')}-${String((index % 20) + 1).padStart(2, '0')}`,
    supervisor: index % 3 === 0 ? '刘敏' : index % 3 === 1 ? '赵六' : '周航',
    employmentStatus,
    accountStatus: employmentStatus === 'active' ? 'enabled' : 'disabled',
    loginAccount: `employee${serial}`,
    lastLoginAt: employmentStatus === 'active' ? `2026-08-${String(10 - (index % 4)).padStart(2, '0')} ${String(8 + (index % 9)).padStart(2, '0')}:20` : null,
    attendanceSource: source,
    attendanceEmployeeId: seed?.[6] ?? `${source === 'wecom' ? 'WX' : 'DT'}${String(84000 + index)}`,
    attendanceBindingStatus: index === 46 ? 'error' : index === 47 ? 'unbound' : 'bound',
    lastSyncAt: index < 46 ? '2026-08-11 07:45' : null,
    syncStatus: index === 46 ? 'failed' : index === 47 ? 'never' : 'success',
    shiftId: seed?.[4] ?? (deptId === 'D001' && index % 3 === 0 ? 'S002' : 'S001'),
    note: index === 50 ? '离职人员，历史业务记录保留' : '',
    updatedAt: `2026-08-11 ${String(8 + (index % 8)).padStart(2, '0')}:${String((index * 7) % 60).padStart(2, '0')}`,
    businessStats: {
      technicalConfirmations: (index * 3) % 18,
      productionTasks: 12 + ((index * 5) % 38),
      warehouseOperations: (index * 4) % 22,
      approvals: (index * 2) % 11,
    },
  }
}

const employees: Employee[] = Array.from({ length: 52 }, (_, index) =>
  makeEmployee(index, basePeople[index]),
)

const sourceLabel: Record<AttendanceSource, string> = {
  local: '本地',
  dingtalk: '钉钉 Mock',
  wecom: '企业微信 Mock',
  external: '外部考勤',
  manual: '人工录入',
}

const durationBetween = (start: string | null, end: string | null): string => {
  if (!start || !end) return '—'
  const [startHour, startMinute] = start.split(':').map(Number)
  const [endHour, endMinute] = end.split(':').map(Number)
  let minutes = endHour * 60 + endMinute - startHour * 60 - startMinute
  if (minutes < 0) minutes += 24 * 60
  return `${Math.floor(minutes / 60)}小时${String(minutes % 60).padStart(2, '0')}分钟`
}

const minutesOfDay = (time: string): number => {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

const daysBetween = (from: string, to: string): number => {
  const [fromYear, fromMonth, fromDay] = from.split('-').map(Number)
  const [toYear, toMonth, toDay] = to.split('-').map(Number)
  return Math.round((Date.UTC(toYear, toMonth - 1, toDay) - Date.UTC(fromYear, fromMonth - 1, fromDay)) / 86_400_000)
}

const normalizedMinute = (time: string, baseline: number): number => {
  const minute = minutesOfDay(time)
  return minute < baseline ? minute + 24 * 60 : minute
}

interface AttendanceEvaluation {
  status: AttendanceStatus
  category: AttendanceCategory
  anomaly: string
}

const categoryByStatus = (status: AttendanceStatus): AttendanceCategory => {
  if (status === 'leave') return 'leave'
  if (status === 'overtime') return 'overtime'
  if (status === 'normal' || status === 'not_started') return 'normal'
  return 'exception'
}

const evaluateAttendance = (
  date: string,
  scheduledStart: string,
  scheduledEnd: string,
  checkIn: string | null,
  checkOut: string | null,
  flexibleMinutes = 0,
  referenceTime = ATTENDANCE_REFERENCE_TIME,
): AttendanceEvaluation => {
  const startMinute = minutesOfDay(scheduledStart)
  const latestOnTimeMinute = startMinute + flexibleMinutes
  const endMinute = normalizedMinute(scheduledEnd, startMinute)
  const [referenceDate, referenceClock] = referenceTime.split(' ')
  const referenceMinute = daysBetween(date, referenceDate) * 24 * 60 + minutesOfDay(referenceClock)

  if (!checkIn && !checkOut) {
    if (referenceMinute < latestOnTimeMinute) return { status: 'not_started', category: 'normal', anomaly: '—' }
    return { status: 'absent', category: 'exception', anomaly: '缺勤' }
  }

  if (!checkIn) return { status: 'absent', category: 'exception', anomaly: '缺勤' }

  const checkInMinute = minutesOfDay(checkIn)
  const lateMinutes = Math.max(0, checkInMinute - latestOnTimeMinute)

  if (!checkOut) {
    if (referenceMinute >= Math.max(24 * 60, endMinute)) {
      return { status: 'missing_card', category: 'exception', anomaly: '下班缺卡' }
    }
    if (referenceMinute > endMinute) return { status: 'overtime', category: 'overtime', anomaly: '超过下班时间，尚未打卡' }
    if (lateMinutes > 0) return { status: 'late', category: 'exception', anomaly: `迟到${lateMinutes}分钟` }
    return { status: 'normal', category: 'normal', anomaly: '—' }
  }

  const checkOutMinute = normalizedMinute(checkOut, checkInMinute)
  const earlyMinutes = Math.max(0, endMinute - checkOutMinute)
  const workMinutes = checkOutMinute - checkInMinute

  if (lateMinutes > 0 && earlyMinutes > 0) {
    return { status: 'late_early', category: 'exception', anomaly: `迟到${lateMinutes}分钟，早退${earlyMinutes}分钟` }
  }
  if (lateMinutes > 0) return { status: 'late', category: 'exception', anomaly: `迟到${lateMinutes}分钟` }
  if (workMinutes < 8 * 60) return { status: 'insufficient_hours', category: 'exception', anomaly: `时长不足（${durationBetween(checkIn, checkOut)}）` }
  if (earlyMinutes > 0) return { status: 'early', category: 'exception', anomaly: `早退${earlyMinutes}分钟` }
  if (checkOutMinute > endMinute) return { status: 'overtime', category: 'overtime', anomaly: '超过规定下班时间打卡' }
  return { status: 'normal', category: 'normal', anomaly: '—' }
}

const todayStatuses: AttendanceStatus[] = Array.from({ length: 42 }, (_, index) => {
  if (index === 1 || index === 12) return 'late'
  if (index === 4) return 'early'
  if ([2, 18, 27, 36].includes(index)) return 'leave'
  if ([3, 29].includes(index)) return 'missing_card'
  if (index === 5) return 'absent'
  if (index === 6) return 'overtime'
  if (index === 8) return 'insufficient_hours'
  return 'normal'
})

const buildPunches = (
  recordId: string,
  checkIn: string | null,
  checkOut: string | null,
): AttendanceRecord['rawPunches'] => {
  const items: AttendanceRecord['rawPunches'] = []
  if (checkIn) items.push({ id: `${recordId}-P1`, time: checkIn, event: '上班打卡', device: '入口考勤机' })
  if (checkIn && checkOut) {
    items.push({ id: `${recordId}-P2`, time: '12:04', event: '外出', device: '东门考勤机' })
    items.push({ id: `${recordId}-P3`, time: '13:02', event: '返回', device: '东门考勤机' })
  }
  if (checkOut) items.push({ id: `${recordId}-P4`, time: checkOut, event: '下班打卡', device: '出口考勤机' })
  return items
}

const createAttendanceRecord = (
  employee: Employee,
  date: string,
  status: AttendanceStatus,
  index: number,
): AttendanceRecord => {
  const shift = shiftById(employee.shiftId)
  const late = status === 'late' || status === 'late_early'
  const early = status === 'early' || status === 'late_early'
  const normalCheckIn = shift.id === 'S002'
    ? index % 3 === 0 ? '07:26' : '07:29'
    : shift.id === 'S003' ? '15:26' : index % 3 === 0 ? '08:26' : '08:29'
  const normalCheckOut = shift.end
  const earlyCheckOut = shift.id === 'S002' ? '16:18' : shift.id === 'S003' ? '00:18' : '17:18'
  const overtimeCheckOut = shift.id === 'S002' ? '19:16' : shift.id === 'S003' ? '03:16' : '20:16'
  const shortCheckOut = shift.id === 'S002' ? '14:56' : shift.id === 'S003' ? '22:56' : '15:56'
  let checkIn: string | null = ['leave', 'absent', 'not_started'].includes(status)
    ? null
    : late ? `${String(Number(shift.start.slice(0, 2))).padStart(2, '0')}:${String(38 + index % 8).padStart(2, '0')}` : normalCheckIn
  let checkOut: string | null = ['leave', 'absent', 'not_started'].includes(status)
    ? null
    : early ? earlyCheckOut : status === 'overtime' ? overtimeCheckOut : status === 'insufficient_hours' ? shortCheckOut : normalCheckOut
  if (status === 'missing_card') {
    if (index % 2) checkOut = null
    else checkIn = null
  }
  const evaluated = evaluateAttendance(
    date,
    shift.start,
    shift.end,
    checkIn,
    checkOut,
    shift.id === 'S001' && attendancePolicy.flexibleEnabled ? attendancePolicy.flexibleMinutes : 0,
  )
  const finalStatus = status === 'leave' ? 'leave' : status === 'not_started' ? 'not_started' : evaluated.status
  const finalCategory = status === 'leave' ? 'leave' : status === 'not_started' ? 'normal' : evaluated.category
  const finalAnomaly = status === 'leave' ? '全天请假' : status === 'not_started' ? '—' : evaluated.anomaly
  const recordId = date === TODAY ? `ATT-T-${String(index + 1).padStart(3, '0')}` : `ATT-${date.replaceAll('-', '')}-${employee.employeeNo}`

  return {
    id: recordId,
    employeeId: employee.id,
    employeeNo: employee.employeeNo,
    employeeName: employee.name,
    departmentId: employee.departmentId,
    departmentName: employee.departmentName,
    positionName: employee.positionName,
    date,
    shiftId: shift.id,
    shiftName: shift.name,
    scheduledStart: shift.start,
    scheduledEnd: shift.end,
    actualCheckIn: checkIn,
    actualCheckOut: checkOut,
    effectiveCheckIn: checkIn,
    effectiveCheckOut: checkOut,
    workDuration: durationBetween(checkIn, checkOut),
    status: finalStatus,
    effectiveStatus: finalStatus,
    effectiveCategory: finalCategory,
    anomaly: finalAnomaly,
    source: employee.attendanceSource,
    sourceLabel: sourceLabel[employee.attendanceSource],
    hasAdjustment: false,
    note: '',
    rawPunches: buildPunches(recordId, checkIn, checkOut),
    adjustments: [],
    updatedAt: date === TODAY ? `2026-08-11 ${String(9 + index % 8).padStart(2, '0')}:${String(index * 3 % 60).padStart(2, '0')}` : `${date} 18:10`,
  }
}

const todayRecords = employees.slice(0, 42).map((employee, index) =>
  createAttendanceRecord(employee, TODAY, todayStatuses[index], index),
)

const historyDates = ['2026-08-10', '2026-08-09', '2026-08-08', '2026-08-07', '2026-08-06']
const historyRecords = historyDates.flatMap((date, dateIndex) =>
  employees.slice(0, 24).map((employee, index) => {
    let status: AttendanceStatus = 'normal'
    if ((index + dateIndex) % 17 === 0) status = 'late'
    if ((index + dateIndex) % 23 === 0 && index > 0) status = 'missing_card'
    if ((index + dateIndex) % 29 === 0 && index > 0) status = 'leave'
    return createAttendanceRecord(employee, date, status, index + dateIndex)
  }),
)

const attendanceRecords: AttendanceRecord[] = [...todayRecords, ...historyRecords]

const reevaluateRecord = (record: AttendanceRecord): void => {
  const evaluated = evaluateAttendance(
    record.date,
    record.scheduledStart,
    record.scheduledEnd,
    record.actualCheckIn,
    record.actualCheckOut,
    record.shiftId === 'S001' && attendancePolicy.flexibleEnabled ? attendancePolicy.flexibleMinutes : 0,
  )
  record.effectiveCheckIn = record.actualCheckIn
  record.effectiveCheckOut = record.actualCheckOut
  record.status = evaluated.status
  record.effectiveStatus = evaluated.status
  record.effectiveCategory = evaluated.category
  record.anomaly = evaluated.anomaly
  record.workDuration = durationBetween(record.effectiveCheckIn, record.effectiveCheckOut)
}

const exceptionTypeForRecord = (record: AttendanceRecord): AttendanceException['type'] => {
  if (record.status === 'late') return 'late'
  if (record.status === 'early') return 'early'
  if (record.status === 'absent') return 'absent'
  if (record.status === 'missing_card') return record.actualCheckIn ? 'missing_check_out' : 'missing_check_in'
  if (record.status === 'insufficient_hours') return 'insufficient_hours'
  return 'other'
}

let sequence = 300

const nextId = (prefix: string): string => {
  sequence += 1
  return `${prefix}-${sequence}`
}

const exceptions: AttendanceException[] = attendanceRecords
  .filter((record) => ['late', 'early', 'late_early', 'insufficient_hours', 'missing_card', 'absent'].includes(record.status))
  .slice(0, 16)
  .map((record, index) => ({
    id: `AEX-${String(index + 1).padStart(3, '0')}`,
    recordId: record.id,
    employeeId: record.employeeId,
    employeeName: record.employeeName,
    departmentId: record.departmentId,
    departmentName: record.departmentName,
    date: record.date,
    originalStatus: record.status,
    type: exceptionTypeForRecord(record),
    description: record.anomaly,
    resolutionStatus: index > 11 ? 'resolved' : index % 5 === 0 ? 'processing' : 'pending',
    owner: index % 2 === 0 ? '刘敏' : '李四',
    resolution: index > 11 ? '已核实并完成处理' : '',
    updatedAt: record.updatedAt,
  }))

const createApprovalSteps = (): LeaveRecord['approvals'] => [
  { role: 'supervisor' as const, status: 'pending' as const, approver: null, comment: '', operatedAt: null },
  { role: 'admin' as const, status: 'pending' as const, approver: null, comment: '', operatedAt: null },
]

const leaves: LeaveRecord[] = [
  ...todayRecords
    .filter((record) => record.status === 'leave')
    .map((record, index): LeaveRecord => ({
    id: `LEAVE-${String(index + 1).padStart(3, '0')}`,
    employeeId: record.employeeId,
    employeeName: record.employeeName,
    type: index % 2 ? 'sick' : 'personal',
    startTime: `${TODAY} 08:30`,
    endTime: `${TODAY} 17:30`,
    reason: index % 2 ? '身体不适' : '个人事务',
    attachments: [],
    note: '',
    createdBy: '系统管理员',
    createdAt: '2026-08-10 16:20',
    status: 'approved',
    approvals: [
      { role: 'supervisor', status: 'approved', approver: '部门主管', comment: '同意请假', operatedAt: '2026-08-10 16:35' },
      { role: 'admin', status: 'approved', approver: '系统管理员', comment: '审批通过', operatedAt: '2026-08-10 17:00' },
    ],
    cancellationStatus: 'none',
    cancellationReason: '',
    cancellationRequestedBy: null,
    cancellationRequestedAt: null,
    expectedReturnTime: null,
    cancellationCheckIn: null,
    cancellationCheckOut: null,
    cancellationApprovals: [],
    })),
  {
    id: 'LEAVE-PENDING-001',
    employeeId: 'EMP-010',
    employeeName: '林雪',
    type: 'personal',
    startTime: `${TODAY} 13:30`,
    endTime: `${TODAY} 17:30`,
    reason: '临时处理个人事务',
    attachments: [],
    note: '',
    createdBy: '林雪',
    createdAt: '2026-08-11 08:05',
    status: 'pending_supervisor',
    approvals: createApprovalSteps(),
    cancellationStatus: 'none',
    cancellationReason: '',
    cancellationRequestedBy: null,
    cancellationRequestedAt: null,
    expectedReturnTime: null,
    cancellationCheckIn: null,
    cancellationCheckOut: null,
    cancellationApprovals: [],
  },
]

const findLeave = (id: string): LeaveRecord | undefined => leaves.find((item) => item.id === id)

const findLeaveAttendance = (leave: LeaveRecord): AttendanceRecord | undefined =>
  attendanceRecords.find((item) => item.employeeId === leave.employeeId && item.date === leave.startTime.slice(0, 10))

const applyPendingLeave = (leave: LeaveRecord): void => {
  const employee = employees.find((item) => item.id === leave.employeeId)
  if (!employee) return
  const leaveDate = leave.startTime.slice(0, 10)
  let record = findLeaveAttendance(leave)
  if (!record) {
    record = createAttendanceRecord(employee, leaveDate, 'normal', attendanceRecords.length)
    attendanceRecords.unshift(record)
  }
  record.effectiveCategory = 'pending'
  record.anomaly = '请假申请待审核'
  record.updatedAt = now()
}

leaves.filter((leave) => leave.status === 'pending_supervisor' || leave.status === 'pending_admin').forEach(applyPendingLeave)

const applyApprovedLeave = (leave: LeaveRecord): void => {
  const employee = employees.find((item) => item.id === leave.employeeId)
  if (!employee) return
  const leaveDate = leave.startTime.slice(0, 10)
  let record = findLeaveAttendance(leave)
  if (!record) {
    record = createAttendanceRecord(employee, leaveDate, 'normal', attendanceRecords.length)
    attendanceRecords.unshift(record)
  }
  record.effectiveStatus = 'leave'
  record.effectiveCategory = 'leave'
  record.effectiveCheckIn = null
  record.effectiveCheckOut = null
  record.workDuration = '—'
  record.anomaly = `${leave.startTime.slice(11, 16)} - ${leave.endTime.slice(11, 16)} 请假`
  record.updatedAt = now()
}

const applyApprovedCancellation = (leave: LeaveRecord): void => {
  const record = findLeaveAttendance(leave)
  if (!record) return
  record.effectiveCheckIn = record.actualCheckIn
  record.effectiveCheckOut = record.actualCheckOut
  record.effectiveStatus = record.actualCheckIn || record.actualCheckOut ? 'normal' : 'not_started'
  record.effectiveCategory = 'normal'
  record.workDuration = durationBetween(record.effectiveCheckIn, record.effectiveCheckOut)
  record.anomaly = '请假（已销假）'
  record.updatedAt = now()
}

const approveStep = (
  steps: LeaveRecord['approvals'],
  input: LeaveApprovalInput,
): 'approved' | 'rejected' | 'pending' => {
  const step = steps.find((item) => item.role === input.role)
  if (!step) return 'pending'
  step.status = input.decision
  step.approver = input.operator
  step.comment = input.comment ?? ''
  step.operatedAt = now()
  if (input.decision === 'rejected') return 'rejected'
  return steps.every((item) => item.status === 'approved') ? 'approved' : 'pending'
}

const matchesTodaySummaryFilter = (
  record: AttendanceRecord,
  filter: TodayAttendanceQueryParams['summaryFilter'],
): boolean => {
  if (!filter || filter === 'all') return true
  return record.effectiveCategory === filter
}

const paginate = <T,>(items: T[], page = 1, pageSize = 10) => ({
  items: items.slice((page - 1) * pageSize, page * pageSize),
  total: items.length,
  page,
  pageSize,
})

const addAdjustment = (
  record: AttendanceRecord,
  input: AttendanceAdjustmentInput,
): AttendanceAdjustment => {
  const adjustedStatus = input.adjustedStatus ?? (
    input.method === 'convert_leave' ? 'leave' : input.method === 'ignore_exception' ? 'normal' : record.effectiveStatus
  )
  const adjustment: AttendanceAdjustment = {
    id: nextId('ADJ'),
    recordId: record.id,
    method: input.method,
    originalCheckIn: record.actualCheckIn,
    originalCheckOut: record.actualCheckOut,
    adjustedCheckIn: input.adjustedCheckIn ?? record.effectiveCheckIn,
    adjustedCheckOut: input.adjustedCheckOut ?? record.effectiveCheckOut,
    originalStatus: record.status,
    adjustedStatus,
    reason: input.reason,
    operator: input.operator,
    note: input.note ?? '',
    attachments: input.attachments ?? [],
    adjustmentSource: 'manual',
    createdAt: now(),
  }
  record.adjustments.unshift(adjustment)
  record.hasAdjustment = true
  record.effectiveCheckIn = adjustment.adjustedCheckIn
  record.effectiveCheckOut = adjustment.adjustedCheckOut
  record.effectiveStatus = adjustment.adjustedStatus
  record.effectiveCategory = categoryByStatus(adjustment.adjustedStatus)
  record.workDuration = durationBetween(record.effectiveCheckIn, record.effectiveCheckOut)
  record.note = adjustment.note || record.note
  record.updatedAt = adjustment.createdAt
  return adjustment
}

const isPolicyProtectedRecord = (record: AttendanceRecord): boolean => {
  if (record.hasAdjustment || record.effectiveCategory === 'leave' || record.effectiveCategory === 'pending') return true
  return leaves.some((leave) => leave.employeeId === record.employeeId
    && leave.startTime.slice(0, 10) === record.date
    && leave.cancellationStatus === 'approved')
}

export const personnelAttendanceHandlers = [
  http.get('/api/personnel/summary', async ({ request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const date = url.searchParams.get('date') ?? TODAY
    const today = attendanceRecords.filter((item) => item.date === date)
    return HttpResponse.json({
      activeEmployees: employees.filter((item) => item.employmentStatus === 'active').length,
      expectedToday: today.length,
      actualToday: today.filter((item) => item.effectiveCheckIn || item.effectiveCheckOut).length,
      lateOrEarly: today.filter((item) => ['late', 'early', 'late_early'].includes(item.effectiveStatus)).length,
      leave: today.filter((item) => item.effectiveCategory === 'leave').length,
      exception: today.filter((item) => item.effectiveCategory === 'exception').length,
      overtime: today.filter((item) => item.effectiveCategory === 'overtime').length,
      pending: today.filter((item) => item.effectiveCategory === 'pending').length,
    })
  }),

  http.get('/api/personnel/meta', async ({ request }) => {
    await delay(160)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(meta)
  }),

  http.get('/api/personnel', async ({ request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const department = url.searchParams.get('department')
    const position = url.searchParams.get('position')
    const employmentStatus = url.searchParams.get('employmentStatus') as EmployeeQueryParams['employmentStatus'] | null
    const role = url.searchParams.get('role')
    const attendanceBinding = url.searchParams.get('attendanceBinding') as EmployeeQueryParams['attendanceBinding'] | null
    const page = Number(url.searchParams.get('page') ?? 1)
    const pageSize = Number(url.searchParams.get('pageSize') ?? 10)
    const items = employees.filter((employee) => {
      const matchesKeyword = !keyword || [employee.name, employee.employeeNo, employee.phone]
        .some((value) => value.toLowerCase().includes(keyword))
      return matchesKeyword
        && (!department || employee.departmentId === department)
        && (!position || employee.positionId === position)
        && (!employmentStatus || employee.employmentStatus === employmentStatus)
        && (!role || employee.role === role)
        && (!attendanceBinding || employee.attendanceBindingStatus === attendanceBinding)
    })
    return HttpResponse.json({ ...paginate(items, page, pageSize), permissions })
  }),

  http.get('/api/personnel/current', async ({ request }) => {
    await delay(160)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(employees.find((item) => item.id === 'EMP-008'))
  }),

  http.get('/api/personnel/:id', async ({ request, params }) => {
    await delay(280)
    if (!isAuthorized(request)) return unauthorized()
    const employee = employees.find((item) => item.id === String(params.id))
    if (!employee) return HttpResponse.json({ message: '人员不存在' }, { status: 404 })
    return HttpResponse.json(employee)
  }),

  http.post<never, EmployeeInput>('/api/personnel', async ({ request }) => {
    await delay(520)
    if (!isAuthorized(request)) return unauthorized()
    const input = await request.json()
    if (employees.some((item) => item.employeeNo === input.employeeNo)) {
      return HttpResponse.json({ message: '工号已存在' }, { status: 409 })
    }
    const employee = makeEmployee(employees.length)
    Object.assign(employee, input, {
      id: nextId('EMP'),
      departmentName: departmentName(input.departmentId),
      positionName: positionName(input.positionId),
      attendanceEmployeeId: input.attendanceEmployeeId || null,
      attendanceBindingStatus: input.attendanceEmployeeId ? 'bound' : 'unbound',
      accountStatus: input.employmentStatus === 'active' ? 'enabled' : 'disabled',
      loginAccount: input.employeeNo.toLowerCase(),
      updatedAt: now(),
    })
    employees.unshift(employee)
    return HttpResponse.json(employee, { status: 201 })
  }),

  http.patch<{ id: string }, Partial<EmployeeInput>>('/api/personnel/:id', async ({ request, params }) => {
    await delay(480)
    if (!isAuthorized(request)) return unauthorized()
    const employee = employees.find((item) => item.id === String(params.id))
    if (!employee) return HttpResponse.json({ message: '人员不存在' }, { status: 404 })
    const input = await request.json()
    if (input.employeeNo && employees.some((item) => item.id !== employee.id && item.employeeNo === input.employeeNo)) {
      return HttpResponse.json({ message: '工号已存在' }, { status: 409 })
    }
    Object.assign(employee, input, {
      departmentName: departmentName(input.departmentId ?? employee.departmentId),
      positionName: positionName(input.positionId ?? employee.positionId),
      attendanceBindingStatus: (input.attendanceEmployeeId ?? employee.attendanceEmployeeId) ? 'bound' : 'unbound',
      updatedAt: now(),
    })
    return HttpResponse.json(employee)
  }),

  http.post<{ id: string }, { employmentStatus: Employee['employmentStatus'] }>(
    '/api/personnel/:id/employment-status',
    async ({ request, params }) => {
      await delay(380)
      if (!isAuthorized(request)) return unauthorized()
      const employee = employees.find((item) => item.id === String(params.id))
      if (!employee) return HttpResponse.json({ message: '人员不存在' }, { status: 404 })
      const input = await request.json()
      employee.employmentStatus = input.employmentStatus
      employee.accountStatus = input.employmentStatus === 'active' ? 'enabled' : 'disabled'
      employee.updatedAt = now()
      return HttpResponse.json(employee)
    },
  ),

  http.patch<{ id: string }, Pick<EmployeeInput, 'attendanceSource' | 'attendanceEmployeeId'>>(
    '/api/personnel/:id/attendance-binding',
    async ({ request, params }) => {
      await delay(360)
      if (!isAuthorized(request)) return unauthorized()
      const employee = employees.find((item) => item.id === String(params.id))
      if (!employee) return HttpResponse.json({ message: '人员不存在' }, { status: 404 })
      const input = await request.json()
      employee.attendanceSource = input.attendanceSource
      employee.attendanceEmployeeId = input.attendanceEmployeeId || null
      employee.attendanceBindingStatus = employee.attendanceEmployeeId ? 'bound' : 'unbound'
      employee.updatedAt = now()
      return HttpResponse.json(employee)
    },
  ),

  http.get('/api/attendance/policy', async ({ request }) => {
    await delay(220)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(attendancePolicy)
  }),

  http.put<never, AttendancePolicyInput>('/api/attendance/policy', async ({ request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const input = await request.json()
    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
    if (!timePattern.test(input.startTime) || !timePattern.test(input.endTime)) {
      return HttpResponse.json({ message: '请填写有效的上下班时间' }, { status: 400 })
    }
    if (input.startTime === input.endTime) {
      return HttpResponse.json({ message: '上班时间和下班时间不能相同' }, { status: 400 })
    }
    const minimumFlexibleMinutes = input.flexibleEnabled ? 1 : 0
    if (!Number.isInteger(input.flexibleMinutes) || input.flexibleMinutes < minimumFlexibleMinutes || input.flexibleMinutes > 180) {
      return HttpResponse.json({ message: input.flexibleEnabled ? '弹性时长需为 1 至 180 分钟的整数' : '弹性时长需为 0 至 180 分钟的整数' }, { status: 400 })
    }

    attendancePolicy = {
      startTime: input.startTime,
      endTime: input.endTime,
      flexibleEnabled: input.flexibleEnabled,
      flexibleMinutes: input.flexibleMinutes,
    }
    const standardShift = meta.shifts.find((shift) => shift.id === 'S001')
    if (standardShift) {
      standardShift.start = attendancePolicy.startTime
      standardShift.end = attendancePolicy.endTime
    }
    attendanceRecords
      .filter((record) => record.shiftId === 'S001')
      .forEach((record) => {
        record.scheduledStart = attendancePolicy.startTime
        record.scheduledEnd = attendancePolicy.endTime
        if (!isPolicyProtectedRecord(record)) reevaluateRecord(record)
      })
    return HttpResponse.json(attendancePolicy)
  }),

  http.get('/api/attendance/today', async ({ request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const department = url.searchParams.get('department')
    const date = url.searchParams.get('date') ?? TODAY
    const status = url.searchParams.get('status') as AttendanceStatus | null
    const category = url.searchParams.get('category') as AttendanceCategory | null
    const summaryFilter = url.searchParams.get('summaryFilter') as TodayAttendanceQueryParams['summaryFilter'] | null
    const items = attendanceRecords.filter((record) => {
      const matchesKeyword = !keyword || [record.employeeName, record.employeeNo]
        .some((value) => value.toLowerCase().includes(keyword))
      return record.date === date
        && matchesKeyword
        && (!department || record.departmentId === department)
        && (!status || record.effectiveStatus === status)
        && (!category || record.effectiveCategory === category)
        && matchesTodaySummaryFilter(record, summaryFilter ?? undefined)
    })
    return HttpResponse.json(items)
  }),

  http.get('/api/attendance/records', async ({ request }) => {
    await delay(460)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = (url.searchParams.get('keyword') ?? url.searchParams.get('employeeId'))?.trim().toLowerCase()
    const department = url.searchParams.get('department')
    const status = url.searchParams.get('status') as AttendanceRecordQueryParams['status'] | null
    const source = url.searchParams.get('source') as AttendanceRecordQueryParams['source'] | null
    const startDate = url.searchParams.get('startDate')
    const endDate = url.searchParams.get('endDate')
    const page = Number(url.searchParams.get('page') ?? 1)
    const pageSize = Number(url.searchParams.get('pageSize') ?? 10)
    const items = attendanceRecords
      .filter((record) => {
        const matchesKeyword = !keyword || [record.employeeId, record.employeeName, record.employeeNo]
          .some((value) => value.toLowerCase().includes(keyword))
        return matchesKeyword
          && (!department || record.departmentId === department)
          && (!status || record.effectiveStatus === status)
          && (!source || record.source === source)
          && (!startDate || record.date >= startDate)
          && (!endDate || record.date <= endDate)
      })
      .sort((a, b) => `${b.date}${b.employeeNo}`.localeCompare(`${a.date}${a.employeeNo}`))
    return HttpResponse.json(paginate(items, page, pageSize))
  }),

  http.get('/api/attendance/records/:id', async ({ request, params }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const record = attendanceRecords.find((item) => item.id === String(params.id))
    if (!record) return HttpResponse.json({ message: '考勤记录不存在' }, { status: 404 })
    return HttpResponse.json(record)
  }),

  http.post<{ id: string }, AttendanceAdjustmentInput>(
    '/api/attendance/records/:id/adjustments',
    async ({ request, params }) => {
      await delay(460)
      if (!isAuthorized(request)) return unauthorized()
      const record = attendanceRecords.find((item) => item.id === String(params.id))
      if (!record) return HttpResponse.json({ message: '考勤记录不存在' }, { status: 404 })
      const input = await request.json()
      const adjustment = addAdjustment(record, input)
      if (input.method === 'confirm_exception' && !exceptions.some((item) => item.recordId === record.id)) {
        exceptions.unshift({
          id: nextId('AEX'), recordId: record.id, employeeId: record.employeeId,
          employeeName: record.employeeName, departmentId: record.departmentId,
          departmentName: record.departmentName, date: record.date, originalStatus: record.status,
          type: 'other', description: input.reason, resolutionStatus: 'pending', owner: input.operator,
          resolution: '', updatedAt: adjustment.createdAt,
        })
      }
      return HttpResponse.json(adjustment, { status: 201 })
    },
  ),

  http.get('/api/attendance/exceptions', async ({ request }) => {
    await delay(430)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const department = url.searchParams.get('department')
    const type = url.searchParams.get('type') as AttendanceExceptionQueryParams['type'] | null
    const resolutionStatus = url.searchParams.get('resolutionStatus') as AttendanceExceptionQueryParams['resolutionStatus'] | null
    const page = Number(url.searchParams.get('page') ?? 1)
    const pageSize = Number(url.searchParams.get('pageSize') ?? 10)
    const items = exceptions.filter((item) => {
      const matchesKeyword = !keyword || item.employeeName.toLowerCase().includes(keyword)
      return matchesKeyword
        && (!department || item.departmentId === department)
        && (!type || item.type === type)
        && (!resolutionStatus || item.resolutionStatus === resolutionStatus)
    })
    return HttpResponse.json(paginate(items, page, pageSize))
  }),

  http.post<{ id: string }, ResolveExceptionInput>(
    '/api/attendance/exceptions/:id/resolve',
    async ({ request, params }) => {
      await delay(520)
      if (!isAuthorized(request)) return unauthorized()
      const exception = exceptions.find((item) => item.id === String(params.id))
      if (!exception) return HttpResponse.json({ message: '异常记录不存在' }, { status: 404 })
      const input = await request.json()
      const record = attendanceRecords.find((item) => item.id === exception.recordId)
      if (record) addAdjustment(record, input)
      exception.resolutionStatus = input.resolutionStatus
      exception.owner = input.operator
      exception.resolution = input.reason
      exception.updatedAt = now()
      return HttpResponse.json(exception)
    },
  ),

  http.get('/api/leaves', async ({ request }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json(leaves)
  }),

  http.post<never, LeaveInput>('/api/leaves', async ({ request }) => {
    await delay(480)
    if (!isAuthorized(request)) return unauthorized()
    const input = await request.json()
    const employee = employees.find((item) => item.id === (input.employeeId ?? 'EMP-008'))
    if (!employee) return HttpResponse.json({ message: '人员不存在' }, { status: 404 })
    const leave: LeaveRecord = {
      id: nextId('LEAVE'), employeeId: employee.id, employeeName: employee.name,
      type: input.type, startTime: input.startTime, endTime: input.endTime,
      reason: input.reason, attachments: input.attachments ?? [], note: input.note ?? '',
      createdBy: input.createdBy ?? '系统管理员', createdAt: now(),
      status: 'pending_supervisor',
      approvals: createApprovalSteps(),
      cancellationStatus: 'none',
      cancellationReason: '',
      cancellationRequestedBy: null,
      cancellationRequestedAt: null,
      expectedReturnTime: null,
      cancellationCheckIn: null,
      cancellationCheckOut: null,
      cancellationApprovals: [],
    }
    leaves.unshift(leave)
    applyPendingLeave(leave)
    return HttpResponse.json(leave, { status: 201 })
  }),

  http.post<{ id: string }, LeaveApprovalInput>('/api/leaves/:id/approve', async ({ request, params }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const leave = findLeave(String(params.id))
    if (!leave) return HttpResponse.json({ message: '请假申请不存在' }, { status: 404 })
    const input = await request.json()
    const expectedRole: LeaveApprovalInput['role'] = leave.status === 'pending_supervisor' ? 'supervisor' : 'admin'
    if (input.role !== expectedRole) return HttpResponse.json({ message: '请按审批顺序操作' }, { status: 409 })
    const result = approveStep(leave.approvals, input)
    if (result === 'rejected') {
      leave.status = 'rejected'
      const record = findLeaveAttendance(leave)
      if (record) reevaluateRecord(record)
    }
    else if (result === 'approved') {
      leave.status = 'approved'
      applyApprovedLeave(leave)
    } else leave.status = 'pending_admin'
    return HttpResponse.json(leave)
  }),

  http.post<{ id: string }, LeaveCancellationInput>('/api/leaves/:id/cancel', async ({ request, params }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const leave = findLeave(String(params.id))
    if (!leave) return HttpResponse.json({ message: '请假申请不存在' }, { status: 404 })
    if (leave.status !== 'approved') return HttpResponse.json({ message: '只有已通过的请假可以申请销假' }, { status: 409 })
    const input = await request.json()
    leave.cancellationReason = input.reason
    leave.cancellationRequestedBy = leave.employeeName
    leave.cancellationRequestedAt = now()
    leave.expectedReturnTime = input.expectedReturnTime
    leave.cancellationCheckIn = input.checkInTime
    leave.cancellationCheckOut = input.checkOutTime
    leave.cancellationApprovals = createApprovalSteps()
    leave.cancellationStatus = 'pending_supervisor'
    const record = findLeaveAttendance(leave)
    if (record) {
      record.actualCheckIn = input.checkInTime
      record.actualCheckOut = input.checkOutTime
      record.effectiveCheckIn = record.actualCheckIn
      record.effectiveCheckOut = record.actualCheckOut
      record.effectiveCategory = 'pending'
      record.workDuration = durationBetween(record.effectiveCheckIn, record.effectiveCheckOut)
      record.rawPunches = buildPunches(record.id, record.actualCheckIn, record.actualCheckOut)
      record.anomaly = '销假申请待审核'
      record.updatedAt = now()
    }
    return HttpResponse.json(leave)
  }),

  http.post<{ id: string }, LeaveApprovalInput>('/api/leaves/:id/cancellation-approve', async ({ request, params }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const leave = findLeave(String(params.id))
    if (!leave) return HttpResponse.json({ message: '请假申请不存在' }, { status: 404 })
    const input = await request.json()
    const expectedRole: LeaveApprovalInput['role'] = leave.cancellationStatus === 'pending_supervisor' ? 'supervisor' : 'admin'
    if (input.role !== expectedRole) return HttpResponse.json({ message: '请按销假审批顺序操作' }, { status: 409 })
    const result = approveStep(leave.cancellationApprovals, input)
    if (result === 'rejected') {
      leave.cancellationStatus = 'rejected'
      const record = findLeaveAttendance(leave)
      if (record) {
        record.effectiveCategory = 'leave'
        record.anomaly = `${leave.startTime.slice(11, 16)} - ${leave.endTime.slice(11, 16)} 请假`
      }
    }
    else if (result === 'approved') {
      leave.cancellationStatus = 'approved'
      applyApprovedCancellation(leave)
    } else leave.cancellationStatus = 'pending_admin'
    return HttpResponse.json(leave)
  }),

  http.post('/api/attendance/sync', async ({ request }) => {
    await delay(1100)
    if (!isAuthorized(request)) return unauthorized()
    const syncedAt = now()
    employees.filter((item) => item.attendanceBindingStatus === 'bound').forEach((employee) => {
      employee.lastSyncAt = syncedAt
      employee.syncStatus = 'success'
      employee.updatedAt = syncedAt
    })
    const missingRecord = attendanceRecords.find((item) => item.id === 'ATT-T-004')
    if (missingRecord) {
      missingRecord.actualCheckIn = '08:31'
      reevaluateRecord(missingRecord)
      missingRecord.rawPunches = buildPunches(missingRecord.id, missingRecord.actualCheckIn, missingRecord.actualCheckOut)
      missingRecord.updatedAt = syncedAt
    }
    return HttpResponse.json({
      success: 42,
      created: 6,
      updated: 36,
      unmatched: 2,
      syncedAt,
      failures: [
        { attendanceEmployeeId: 'DT10231', name: '赵六（外部）', reason: '未找到对应人员' },
        { attendanceEmployeeId: 'WX90018', name: '未知人员', reason: '外部编号未绑定' },
      ],
    })
  }),
]

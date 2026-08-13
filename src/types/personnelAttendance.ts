export type EmploymentStatus = 'active' | 'suspended' | 'resigned'

export type AccountStatus = 'enabled' | 'disabled'

export type AttendanceSource = 'local' | 'dingtalk' | 'wecom' | 'external' | 'manual'

export type AttendanceBindingStatus = 'bound' | 'unbound' | 'error'

export type AttendanceStatus =
  | 'normal'
  | 'late'
  | 'early'
  | 'late_early'
  | 'insufficient_hours'
  | 'missing_card'
  | 'absent'
  | 'leave'
  | 'overtime'
  | 'not_started'

export type AttendanceCategory = 'normal' | 'exception' | 'overtime' | 'leave' | 'pending'

export type AttendanceExceptionType =
  | 'late'
  | 'early'
  | 'missing_check_in'
  | 'missing_check_out'
  | 'insufficient_hours'
  | 'absent'
  | 'punch_error'
  | 'sync_error'
  | 'other'

export type ExceptionResolutionStatus = 'pending' | 'processing' | 'resolved' | 'rejected'

export type AdjustmentMethod =
  | 'supplement_punch'
  | 'correct_time'
  | 'confirm_exception'
  | 'convert_leave'
  | 'ignore_exception'
  | 'other'

export type LeaveType = 'personal' | 'sick' | 'annual' | 'compensatory' | 'other'

export type LeaveApprovalRole = 'supervisor' | 'admin'

export type LeaveApprovalStatus = 'pending' | 'approved' | 'rejected'

export type LeaveStatus = 'pending_supervisor' | 'pending_admin' | 'approved' | 'rejected'

export type LeaveCancellationStatus = 'none' | 'pending_supervisor' | 'pending_admin' | 'approved' | 'rejected'

export interface PersonnelPermissions {
  canCreateEmployee: boolean
  canEditEmployee: boolean
  canChangeEmploymentStatus: boolean
  canBindAttendanceIdentity: boolean
  canViewAttendance: boolean
  canAdjustAttendance: boolean
  canResolveAttendanceException: boolean
  canCreateLeave: boolean
  canSyncAttendance: boolean
}

export interface EmployeeBusinessStats {
  technicalConfirmations: number
  productionTasks: number
  warehouseOperations: number
  approvals: number
}

export interface Employee {
  id: string
  employeeNo: string
  name: string
  departmentId: string
  departmentName: string
  positionId: string
  positionName: string
  role: string
  phone: string
  email: string
  hireDate: string
  supervisor: string
  employmentStatus: EmploymentStatus
  accountStatus: AccountStatus
  loginAccount: string
  lastLoginAt: string | null
  attendanceSource: AttendanceSource
  attendanceEmployeeId: string | null
  attendanceBindingStatus: AttendanceBindingStatus
  lastSyncAt: string | null
  syncStatus: 'success' | 'failed' | 'never'
  shiftId: string
  note: string
  updatedAt: string
  businessStats: EmployeeBusinessStats
}

export interface EmployeeInput {
  employeeNo: string
  name: string
  phone: string
  email: string
  departmentId: string
  positionId: string
  hireDate: string
  supervisor: string
  role: string
  employmentStatus: EmploymentStatus
  attendanceSource: AttendanceSource
  attendanceEmployeeId?: string | null
  shiftId?: string
  note?: string
}

export interface EmployeeQueryParams {
  keyword?: string
  department?: string
  position?: string
  employmentStatus?: EmploymentStatus
  role?: string
  attendanceBinding?: AttendanceBindingStatus
  page?: number
  pageSize?: number
}

export interface PersonnelSummary {
  activeEmployees: number
  expectedToday: number
  actualToday: number
  lateOrEarly: number
  leave: number
  exception: number
  overtime: number
  pending: number
}

export interface PagedResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface EmployeeListResponse extends PagedResponse<Employee> {
  permissions: PersonnelPermissions
}

export interface PunchRecord {
  id: string
  time: string
  event: string
  device: string
}

export interface AttendanceAdjustment {
  id: string
  recordId: string
  method: AdjustmentMethod
  originalCheckIn: string | null
  originalCheckOut: string | null
  adjustedCheckIn: string | null
  adjustedCheckOut: string | null
  originalStatus: AttendanceStatus
  adjustedStatus: AttendanceStatus
  reason: string
  operator: string
  note: string
  attachments: string[]
  adjustmentSource: 'manual'
  createdAt: string
}

export interface AttendanceRecord {
  id: string
  employeeId: string
  employeeNo: string
  employeeName: string
  departmentId: string
  departmentName: string
  positionName: string
  date: string
  shiftId: string
  shiftName: string
  scheduledStart: string
  scheduledEnd: string
  actualCheckIn: string | null
  actualCheckOut: string | null
  effectiveCheckIn: string | null
  effectiveCheckOut: string | null
  workDuration: string
  status: AttendanceStatus
  effectiveStatus: AttendanceStatus
  effectiveCategory: AttendanceCategory
  anomaly: string
  source: AttendanceSource
  sourceLabel: string
  hasAdjustment: boolean
  note: string
  rawPunches: PunchRecord[]
  adjustments: AttendanceAdjustment[]
  updatedAt: string
}

export type TodaySummaryFilter = 'all' | AttendanceCategory

export interface TodayAttendanceQueryParams {
  department?: string
  status?: AttendanceStatus
  category?: AttendanceCategory
  keyword?: string
  date?: string
  summaryFilter?: TodaySummaryFilter
}

export interface PersonnelSummaryQueryParams {
  date?: string
}

export interface AttendanceRecordQueryParams {
  employeeId?: string
  keyword?: string
  department?: string
  status?: AttendanceStatus
  source?: AttendanceSource
  startDate?: string
  endDate?: string
  page?: number
  pageSize?: number
}

export interface AttendanceAdjustmentInput {
  method: AdjustmentMethod
  adjustedCheckIn?: string | null
  adjustedCheckOut?: string | null
  adjustedStatus?: AttendanceStatus
  reason: string
  operator: string
  note?: string
  attachments?: string[]
}

export interface AttendanceException {
  id: string
  recordId: string
  employeeId: string
  employeeName: string
  departmentId: string
  departmentName: string
  date: string
  originalStatus: AttendanceStatus
  type: AttendanceExceptionType
  description: string
  resolutionStatus: ExceptionResolutionStatus
  owner: string
  resolution: string
  updatedAt: string
}

export interface AttendanceExceptionQueryParams {
  keyword?: string
  department?: string
  type?: AttendanceExceptionType
  resolutionStatus?: ExceptionResolutionStatus
  page?: number
  pageSize?: number
}

export interface ResolveExceptionInput extends AttendanceAdjustmentInput {
  resolutionStatus: Exclude<ExceptionResolutionStatus, 'pending'>
}

export interface LeaveRecord {
  id: string
  employeeId: string
  employeeName: string
  type: LeaveType
  startTime: string
  endTime: string
  reason: string
  attachments: string[]
  note: string
  createdBy: string
  createdAt: string
  status: LeaveStatus
  approvals: LeaveApproval[]
  cancellationStatus: LeaveCancellationStatus
  cancellationReason: string
  cancellationRequestedBy: string | null
  cancellationRequestedAt: string | null
  expectedReturnTime: string | null
  cancellationCheckIn: string | null
  cancellationCheckOut: string | null
  cancellationApprovals: LeaveApproval[]
}

export interface LeaveApproval {
  role: LeaveApprovalRole
  status: LeaveApprovalStatus
  approver: string | null
  comment: string
  operatedAt: string | null
}

export interface LeaveInput {
  employeeId?: string
  type: LeaveType
  startTime: string
  endTime: string
  reason: string
  attachments?: string[]
  note?: string
  createdBy?: string
}

export interface LeaveApprovalInput {
  role: LeaveApprovalRole
  decision: Exclude<LeaveApprovalStatus, 'pending'>
  operator: string
  comment?: string
}

export interface LeaveCancellationInput {
  reason: string
  expectedReturnTime: string
  checkInTime: string
  checkOutTime: string
}

export interface SyncFailure {
  attendanceEmployeeId: string
  name: string
  reason: string
}

export interface AttendanceSyncResult {
  success: number
  created: number
  updated: number
  unmatched: number
  failures: SyncFailure[]
  syncedAt: string
}

export interface AttendancePolicy {
  startTime: string
  endTime: string
  flexibleEnabled: boolean
  flexibleMinutes: number
}

export interface AttendancePolicyInput extends AttendancePolicy {}

export interface PersonnelMeta {
  departments: Array<{ id: string; name: string }>
  positions: Array<{ id: string; name: string; departmentId: string }>
  shifts: Array<{ id: string; name: string; start: string; end: string }>
  roles: string[]
}

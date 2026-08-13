import { apiClient } from './client'
import type {
  AttendanceAdjustment,
  AttendanceAdjustmentInput,
  AttendanceException,
  AttendanceExceptionQueryParams,
  AttendancePolicy,
  AttendancePolicyInput,
  AttendanceRecord,
  AttendanceRecordQueryParams,
  AttendanceSyncResult,
  Employee,
  EmployeeInput,
  EmployeeListResponse,
  EmployeeQueryParams,
  EmploymentStatus,
  LeaveInput,
  LeaveApprovalInput,
  LeaveCancellationInput,
  LeaveRecord,
  PagedResponse,
  PersonnelMeta,
  PersonnelSummary,
  PersonnelSummaryQueryParams,
  ResolveExceptionInput,
  TodayAttendanceQueryParams,
} from '../types/personnelAttendance'

export const getPersonnelSummary = async (params: PersonnelSummaryQueryParams = {}): Promise<PersonnelSummary> => {
  const response = await apiClient.get<PersonnelSummary>('/personnel/summary', { params })
  return response.data
}

export const getPersonnelMeta = async (): Promise<PersonnelMeta> => {
  const response = await apiClient.get<PersonnelMeta>('/personnel/meta')
  return response.data
}

export const getPersonnel = async (params: EmployeeQueryParams): Promise<EmployeeListResponse> => {
  const response = await apiClient.get<EmployeeListResponse>('/personnel', { params })
  return response.data
}

export const getCurrentEmployee = async (): Promise<Employee> => {
  const response = await apiClient.get<Employee>('/personnel/current')
  return response.data
}

export const getEmployee = async (id: string): Promise<Employee> => {
  const response = await apiClient.get<Employee>(`/personnel/${id}`)
  return response.data
}

export const createEmployee = async (input: EmployeeInput): Promise<Employee> => {
  const response = await apiClient.post<Employee>('/personnel', input)
  return response.data
}

export const updateEmployee = async (id: string, input: Partial<EmployeeInput>): Promise<Employee> => {
  const response = await apiClient.patch<Employee>(`/personnel/${id}`, input)
  return response.data
}

export const updateEmploymentStatus = async (
  id: string,
  employmentStatus: EmploymentStatus,
): Promise<Employee> => {
  const response = await apiClient.post<Employee>(`/personnel/${id}/employment-status`, { employmentStatus })
  return response.data
}

export const getTodayAttendance = async (
  params: TodayAttendanceQueryParams,
): Promise<AttendanceRecord[]> => {
  const response = await apiClient.get<AttendanceRecord[]>('/attendance/today', { params })
  return response.data
}

export const getAttendancePolicy = async (): Promise<AttendancePolicy> => {
  const response = await apiClient.get<AttendancePolicy>('/attendance/policy')
  return response.data
}

export const updateAttendancePolicy = async (
  input: AttendancePolicyInput,
): Promise<AttendancePolicy> => {
  const response = await apiClient.put<AttendancePolicy>('/attendance/policy', input)
  return response.data
}

export const getAttendanceRecords = async (
  params: AttendanceRecordQueryParams,
): Promise<PagedResponse<AttendanceRecord>> => {
  const response = await apiClient.get<PagedResponse<AttendanceRecord>>('/attendance/records', { params })
  return response.data
}

export const getAttendanceRecord = async (id: string): Promise<AttendanceRecord> => {
  const response = await apiClient.get<AttendanceRecord>(`/attendance/records/${id}`)
  return response.data
}

export const addAttendanceAdjustment = async (
  id: string,
  input: AttendanceAdjustmentInput,
): Promise<AttendanceAdjustment> => {
  const response = await apiClient.post<AttendanceAdjustment>(`/attendance/records/${id}/adjustments`, input)
  return response.data
}

export const getAttendanceExceptions = async (
  params: AttendanceExceptionQueryParams,
): Promise<PagedResponse<AttendanceException>> => {
  const response = await apiClient.get<PagedResponse<AttendanceException>>('/attendance/exceptions', { params })
  return response.data
}

export const resolveAttendanceException = async (
  id: string,
  input: ResolveExceptionInput,
): Promise<AttendanceException> => {
  const response = await apiClient.post<AttendanceException>(`/attendance/exceptions/${id}/resolve`, input)
  return response.data
}

export const getLeaves = async (): Promise<LeaveRecord[]> => {
  const response = await apiClient.get<LeaveRecord[]>('/leaves')
  return response.data
}

export const createLeave = async (input: LeaveInput): Promise<LeaveRecord> => {
  const response = await apiClient.post<LeaveRecord>('/leaves', input)
  return response.data
}

export const approveLeave = async (id: string, input: LeaveApprovalInput): Promise<LeaveRecord> => {
  const response = await apiClient.post<LeaveRecord>(`/leaves/${id}/approve`, input)
  return response.data
}

export const requestLeaveCancellation = async (
  id: string,
  input: LeaveCancellationInput,
): Promise<LeaveRecord> => {
  const response = await apiClient.post<LeaveRecord>(`/leaves/${id}/cancel`, input)
  return response.data
}

export const approveLeaveCancellation = async (
  id: string,
  input: LeaveApprovalInput,
): Promise<LeaveRecord> => {
  const response = await apiClient.post<LeaveRecord>(`/leaves/${id}/cancellation-approve`, input)
  return response.data
}

export const syncAttendance = async (): Promise<AttendanceSyncResult> => {
  const response = await apiClient.post<AttendanceSyncResult>('/attendance/sync')
  return response.data
}

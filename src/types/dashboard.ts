export interface DashboardSummary {
  pendingApproval: number
  pendingTechnical: number
  pendingMaterial: number
  producing: number
  pendingInbound: number
  pendingOutbound: number
  pendingReceivable: number
  overdueReceivable: number
  pendingInvoice: number
  afterSales: number
}

export type ReminderPriority = 'high' | 'medium' | 'low'

export type ReminderCategory =
  | 'approval'
  | 'production'
  | 'warehouse'
  | 'finance'
  | 'afterSales'

export interface BusinessReminder {
  id: string
  priority: ReminderPriority
  category: ReminderCategory
  orderNo: string
  type: string
  content: string
  owner: string
  time: string
  action: '查看' | '审批'
  sourceLabel?: string
}

export interface DepartmentSummary {
  department: '销售' | '技术' | '生产' | '仓库' | '财务'
  pending: number
  abnormal: number
}

export interface BusinessActivity {
  id: string
  orderNo: string
  content: string
  time: string
  tone: 'blue' | 'green' | 'orange' | 'gray'
  sourceLabel?: string
}

export interface DashboardResponse {
  summary: DashboardSummary
  reminders: BusinessReminder[]
  departmentSummary: DepartmentSummary[]
  activities: BusinessActivity[]
}

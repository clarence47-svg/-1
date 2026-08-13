export type SalaryStatus = 'pending_review' | 'pending_confirmation' | 'pending_payment' | 'paid'

export type SalaryAdjustmentType = 'addition' | 'deduction'

export interface SalaryAdjustment {
  id: string
  salaryRecordId: string
  type: SalaryAdjustmentType
  itemName: string
  amount: number
  reason: string
  operator: string
  createdAt: string
}

export interface SalaryRecord {
  id: string
  salaryNo: string
  employeeId: string
  employeeNoSnapshot: string
  salaryMonth: string

  employeeNameSnapshot: string
  departmentNameSnapshot: string
  positionNameSnapshot: string

  baseSalary: number

  normalOvertimeHours: number
  normalOvertimePay: number

  holidayOvertimeHours: number
  holidayOvertimePay: number

  sickLeaveDays: number
  sickLeaveDeduction: number

  absenceDays: number
  absenceDeduction: number

  fullAttendanceBonus: number

  housingAllowance: number
  mealAllowance: number
  variableAllowance: number
  holidayAllowance: number

  otherBonus: number
  otherAllowance: number

  grossSalary: number

  pensionInsurance: number
  medicalInsurance: number
  unemploymentInsurance: number
  housingProvidentFund: number
  otherSocialDeduction: number

  socialSecurityDeductionTotal: number

  personalIncomeTax: number
  otherDeduction: number

  deductionTotal: number

  netSalary: number
  actualPaidAmount: number

  salaryStatus: SalaryStatus

  generatedAt: string
  reviewedAt: string | null
  reviewedBy: string | null
  reviewNote: string
  rejectedAt: string | null
  rejectedBy: string | null
  rejectionReason: string
  confirmedAt: string | null
  confirmedBy: string | null
  confirmationNote: string
  paidAt: string | null
  paidBy: string | null
  paymentDate: string | null
  paymentMethod: SalaryPaymentMethod | null
  paymentAccount: string
  bankTransactionNo: string
  paymentRemark: string
  updatedAt: string
}

export interface SalaryRecordDetail extends SalaryRecord {
  adjustments: SalaryAdjustment[]
}

export interface SalarySnapshot {
  id: string
  salaryRecordId: string
  salaryNo: string
  confirmedBy: string
  confirmedAt: string
  record: SalaryRecordDetail
}

export interface SalarySummary {
  payrollCount: number
  grossSalaryTotal: number
  deductionTotal: number
  netSalaryTotal: number
  pendingReviewCount: number
  pendingConfirmationCount: number
  pendingPaymentCount: number
  paidCount: number
}

export interface SalaryQueryParams {
  salaryMonth: string
  keyword?: string
  department?: string
  salaryStatus?: SalaryStatus
  page: number
  pageSize: number
}

export interface SalaryRecordListResponse {
  items: SalaryRecord[]
  total: number
  page: number
  pageSize: number
}

export interface SalaryMeta {
  months: string[]
  departments: string[]
}

export interface SalaryEditableFields {
  baseSalary: number
  fullAttendanceBonus: number
  housingAllowance: number
  mealAllowance: number
  variableAllowance: number
  holidayAllowance: number
  otherBonus: number
  otherAllowance: number
  pensionInsurance: number
  medicalInsurance: number
  unemploymentInsurance: number
  housingProvidentFund: number
  otherSocialDeduction: number
  personalIncomeTax: number
}

export interface SalaryAdjustmentInput {
  type: SalaryAdjustmentType
  itemName: string
  amount: number
  reason: string
  operator: string
}

export interface SalaryActionInput {
  operator: string
}

export type SalaryPaymentMethod = 'bank_transfer' | 'cash' | 'other'

export interface SalaryReviewInput extends SalaryActionInput {
  attendanceConfirmed: boolean
  reviewNote: string
}

export interface SalaryConfirmationInput extends SalaryActionInput {
  variableAllowance: number
  otherBonus: number
  otherAllowance: number
  confirmationNote: string
}

export interface SalaryRejectInput extends SalaryActionInput {
  reason: string
}

export interface SalaryPaymentInput extends SalaryActionInput {
  actualPaidAmount: number
  paymentDate: string
  paymentMethod: SalaryPaymentMethod
  paymentAccount: string
  bankTransactionNo: string
  paymentRemark: string
}

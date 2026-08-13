import { delay, http, HttpResponse } from 'msw'
import type {
  SalaryActionInput,
  SalaryAdjustment,
  SalaryAdjustmentInput,
  SalaryConfirmationInput,
  SalaryEditableFields,
  SalaryPaymentInput,
  SalaryRecord,
  SalaryRecordDetail,
  SalaryRejectInput,
  SalaryReviewInput,
  SalarySnapshot,
  SalaryStatus,
} from '../types/salary'

const isAuthorized = (request: Request): boolean =>
  request.headers.get('Authorization') === 'Bearer mock-admin-token'

const unauthorized = () => HttpResponse.json({ message: '登录状态已失效' }, { status: 401 })

const now = (): string => {
  const date = new Date()
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const roundMoney = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100

const payrollNames = [
  ['吴红霞', '生产部', '生产员'],
  ['张三', '生产部', '生产员'],
  ['李四', '技术部', '技术员'],
  ['王五', '仓库', '仓库员'],
  ['赵六', '生产部', '生产主管'],
  ['陈晨', '销售部', '销售专员'],
  ['周航', '技术部', '技术主管'],
  ['孙杰', '财务部', '会计'],
  ['刘敏', '综合管理部', '行政专员'],
  ['何涛', '生产部', '生产员'],
  ['林雪', '销售部', '销售专员'],
  ['郭鹏', '仓库', '仓库员'],
  ['唐静', '技术部', '技术员'],
  ['许伟', '生产部', '生产员'],
  ['郑婷', '销售部', '销售专员'],
  ['冯磊', '仓库', '仓库员'],
] as const

const adjustmentsBySalary = new Map<string, SalaryAdjustment[]>()
const snapshots: SalarySnapshot[] = []

const calculateRecord = (record: SalaryRecord): SalaryRecord => {
  const adjustments = adjustmentsBySalary.get(record.id) ?? []
  const manualAddition = adjustments
    .filter((item) => item.type === 'addition')
    .reduce((sum, item) => sum + item.amount, 0)
  const manualDeduction = adjustments
    .filter((item) => item.type === 'deduction')
    .reduce((sum, item) => sum + item.amount, 0)

  record.grossSalary = roundMoney(
    record.baseSalary
      + record.normalOvertimePay
      + record.holidayOvertimePay
      - record.sickLeaveDeduction
      - record.absenceDeduction
      + record.fullAttendanceBonus
      + record.housingAllowance
      + record.mealAllowance
      + record.variableAllowance
      + record.holidayAllowance
      + record.otherBonus
      + record.otherAllowance
      + manualAddition,
  )
  record.socialSecurityDeductionTotal = roundMoney(
    record.pensionInsurance
      + record.medicalInsurance
      + record.unemploymentInsurance
      + record.housingProvidentFund
      + record.otherSocialDeduction,
  )
  record.otherDeduction = roundMoney(manualDeduction)
  record.deductionTotal = roundMoney(
    record.sickLeaveDeduction
      + record.absenceDeduction
      + record.socialSecurityDeductionTotal
      + record.personalIncomeTax
      + record.otherDeduction,
  )
  record.netSalary = roundMoney(
    record.grossSalary
      - record.socialSecurityDeductionTotal
      - record.personalIncomeTax
      - record.otherDeduction,
  )
  return record
}

const makeSalaryRecord = (index: number, salaryMonth: string): SalaryRecord => {
  const [employeeName, departmentName, positionName] = payrollNames[index]
  const serial = String(index + 1).padStart(3, '0')
  const isCurrentMonth = salaryMonth === '2026-08'
  const baseSalary = index === 0 ? 3029.68 : 3800 + (index % 6) * 520
  const normalOvertimeHours = index === 0 ? 67 : departmentName === '生产部' ? 22 + (index % 4) * 7 : 4 + (index % 3) * 2
  const holidayOvertimeHours = index === 0 ? 42 : index % 5 === 0 ? 8 : 0
  const normalOvertimePay = index === 0
    ? 1827.19
    : roundMoney((baseSalary / 166.67) * 1.5 * normalOvertimeHours)
  const holidayOvertimePay = index === 0
    ? 1527.2
    : roundMoney((baseSalary / 166.67) * 2 * holidayOvertimeHours)
  const sickLeaveDays = index === 6 ? 1 : index === 12 ? 0.5 : 0
  const absenceDays = index === 15 ? 1 : 0
  const status: SalaryStatus = !isCurrentMonth
    ? index % 5 === 0 ? 'pending_payment' : 'paid'
    : index < 4
      ? 'pending_review'
      : index < 8
        ? 'pending_confirmation'
        : index < 12 ? 'pending_payment' : 'paid'
  const hasBeenReviewed = status !== 'pending_review'
  const hasBeenConfirmed = status === 'pending_payment' || status === 'paid'

  const record: SalaryRecord = {
    id: `SAL-${salaryMonth.replace('-', '')}-${serial}`,
    salaryNo: `XZ${salaryMonth.replace('-', '')}${serial}`,
    employeeId: `EMP-${serial}`,
    employeeNoSnapshot: `E${serial}`,
    salaryMonth,
    employeeNameSnapshot: employeeName,
    departmentNameSnapshot: departmentName,
    positionNameSnapshot: positionName,
    baseSalary,
    normalOvertimeHours,
    normalOvertimePay,
    holidayOvertimeHours,
    holidayOvertimePay,
    sickLeaveDays,
    sickLeaveDeduction: roundMoney((baseSalary / 21.75) * sickLeaveDays * 0.4),
    absenceDays,
    absenceDeduction: roundMoney((baseSalary / 21.75) * absenceDays),
    fullAttendanceBonus: sickLeaveDays || absenceDays ? 0 : 100,
    housingAllowance: departmentName === '生产部' ? 400 : 300,
    mealAllowance: index === 0 ? 468 : 420,
    variableAllowance: index === 0 ? 500 : (index % 4) * 120,
    holidayAllowance: index % 7 === 0 && index !== 0 ? 300 : 0,
    otherBonus: index % 6 === 0 && index !== 0 ? 260 : 0,
    otherAllowance: index % 8 === 0 && index !== 0 ? 180 : 0,
    grossSalary: 0,
    pensionInsurance: index === 0 ? 382 : roundMoney(baseSalary * 0.08),
    medicalInsurance: index === 0 ? 33.64 : roundMoney(baseSalary * 0.02),
    unemploymentInsurance: index === 0 ? 8.98 : roundMoney(baseSalary * 0.005),
    housingProvidentFund: index % 4 === 0 ? 0 : roundMoney(baseSalary * 0.05),
    otherSocialDeduction: 0,
    socialSecurityDeductionTotal: 0,
    personalIncomeTax: index < 5 ? 0 : roundMoney((baseSalary - 5000) * 0.03 > 0 ? (baseSalary - 5000) * 0.03 : 0),
    otherDeduction: 0,
    deductionTotal: 0,
    netSalary: 0,
    actualPaidAmount: 0,
    salaryStatus: status,
    generatedAt: `${salaryMonth}-${isCurrentMonth ? '05' : '31'} 09:20`,
    reviewedAt: hasBeenReviewed ? `${salaryMonth}-${isCurrentMonth ? '07' : '30'} 11:20` : null,
    reviewedBy: hasBeenReviewed ? '人事专员' : null,
    reviewNote: hasBeenReviewed ? '考勤天数、加班与请假数据已核对' : '',
    rejectedAt: null,
    rejectedBy: null,
    rejectionReason: '',
    confirmedAt: hasBeenConfirmed ? `${salaryMonth}-${isCurrentMonth ? '09' : '31'} 15:30` : null,
    confirmedBy: hasBeenConfirmed ? '系统管理员' : null,
    confirmationNote: hasBeenConfirmed ? '浮动补贴及工资项目已确认' : '',
    paidAt: status === 'paid' ? `${isCurrentMonth ? '2026-08-10' : '2026-08-01'} 10:10` : null,
    paidBy: status === 'paid' ? '财务专员' : null,
    paymentDate: status === 'paid' ? `${isCurrentMonth ? '2026-08-10' : '2026-08-01'}` : null,
    paymentMethod: status === 'paid' ? 'bank_transfer' : null,
    paymentAccount: status === 'paid' ? '公司基本户（尾号 6628）' : '',
    bankTransactionNo: status === 'paid' ? `PAY${salaryMonth.replace('-', '')}${serial}` : '',
    paymentRemark: status === 'paid' ? '月度工资批量代发' : '',
    updatedAt: `${isCurrentMonth ? '2026-08-11' : '2026-08-01'} ${String(9 + (index % 8)).padStart(2, '0')}:${String((index * 7) % 60).padStart(2, '0')}`,
  }

  calculateRecord(record)
  if (status === 'paid') record.actualPaidAmount = record.netSalary
  return record
}

const salaryRecords: SalaryRecord[] = [
  ...payrollNames.map((_, index) => makeSalaryRecord(index, '2026-08')),
  ...payrollNames.map((_, index) => makeSalaryRecord(index, '2026-07')),
]

const detailOf = (record: SalaryRecord): SalaryRecordDetail => ({
  ...record,
  adjustments: [...(adjustmentsBySalary.get(record.id) ?? [])],
})

const paginate = <T,>(items: T[], page: number, pageSize: number) => ({
  items: items.slice((page - 1) * pageSize, page * pageSize),
  total: items.length,
  page,
  pageSize,
})

const findRecord = (id: string): SalaryRecord | undefined =>
  salaryRecords.find((item) => item.id === id)

export const salaryHandlers = [
  http.get('/api/salaries/meta', async ({ request }) => {
    await delay(160)
    if (!isAuthorized(request)) return unauthorized()
    return HttpResponse.json({
      months: ['2026-08', '2026-07'],
      departments: Array.from(new Set(payrollNames.map((item) => item[1]))),
    })
  }),

  http.get('/api/salaries/summary', async ({ request }) => {
    await delay(240)
    if (!isAuthorized(request)) return unauthorized()
    const salaryMonth = new URL(request.url).searchParams.get('salaryMonth') ?? '2026-08'
    const records = salaryRecords.filter((item) => item.salaryMonth === salaryMonth)
    return HttpResponse.json({
      payrollCount: records.length,
      grossSalaryTotal: roundMoney(records.reduce((sum, item) => sum + item.grossSalary, 0)),
      deductionTotal: roundMoney(records.reduce((sum, item) => sum + item.deductionTotal, 0)),
      netSalaryTotal: roundMoney(records.reduce((sum, item) => sum + item.netSalary, 0)),
      pendingReviewCount: records.filter((item) => item.salaryStatus === 'pending_review').length,
      pendingConfirmationCount: records.filter((item) => item.salaryStatus === 'pending_confirmation').length,
      pendingPaymentCount: records.filter((item) => item.salaryStatus === 'pending_payment').length,
      paidCount: records.filter((item) => item.salaryStatus === 'paid').length,
    })
  }),

  http.get('/api/salaries', async ({ request }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const url = new URL(request.url)
    const salaryMonth = url.searchParams.get('salaryMonth') ?? '2026-08'
    const keyword = url.searchParams.get('keyword')?.trim().toLowerCase()
    const department = url.searchParams.get('department')
    const salaryStatus = url.searchParams.get('salaryStatus') as SalaryStatus | null
    const page = Number(url.searchParams.get('page') ?? 1)
    const pageSize = Number(url.searchParams.get('pageSize') ?? 10)
    const items = salaryRecords
      .filter((item) => {
        const matchesKeyword = !keyword || [
          item.employeeNameSnapshot,
          item.employeeNoSnapshot,
          item.salaryNo,
        ].some((value) => value.toLowerCase().includes(keyword))
        return item.salaryMonth === salaryMonth
          && matchesKeyword
          && (!department || item.departmentNameSnapshot === department)
          && (!salaryStatus || item.salaryStatus === salaryStatus)
      })
      .sort((a, b) => a.employeeNoSnapshot.localeCompare(b.employeeNoSnapshot))
    return HttpResponse.json(paginate(items, page, pageSize))
  }),

  http.get('/api/salaries/:id', async ({ request, params }) => {
    await delay(260)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '工资条不存在' }, { status: 404 })
    return HttpResponse.json(detailOf(record))
  }),

  http.patch<{ id: string }, SalaryEditableFields>('/api/salaries/:id', async ({ request, params }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '工资条不存在' }, { status: 404 })
    if (record.salaryStatus !== 'pending_confirmation') {
      return HttpResponse.json({ message: '只有待确认工资条可以修改人工工资项目' }, { status: 409 })
    }
    const input = await request.json()
    Object.assign(record, input, { updatedAt: now() })
    calculateRecord(record)
    return HttpResponse.json(detailOf(record))
  }),

  http.post<{ id: string }, SalaryAdjustmentInput>('/api/salaries/:id/adjustments', async ({ request, params }) => {
    await delay(380)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '工资条不存在' }, { status: 404 })
    if (record.salaryStatus !== 'pending_confirmation') {
      return HttpResponse.json({ message: '只有待确认工资条可以新增人工调整项' }, { status: 409 })
    }
    const input = await request.json()
    const adjustment: SalaryAdjustment = {
      id: `ADJ-${Date.now()}`,
      salaryRecordId: record.id,
      type: input.type,
      itemName: input.itemName,
      amount: roundMoney(Math.abs(input.amount)),
      reason: input.reason,
      operator: input.operator,
      createdAt: now(),
    }
    adjustmentsBySalary.set(record.id, [adjustment, ...(adjustmentsBySalary.get(record.id) ?? [])])
    record.updatedAt = adjustment.createdAt
    calculateRecord(record)
    return HttpResponse.json(adjustment, { status: 201 })
  }),

  http.post<{ id: string }, SalaryActionInput>('/api/salaries/:id/recalculate', async ({ request, params }) => {
    await delay(480)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '工资条不存在' }, { status: 404 })
    if (!['pending_review', 'pending_confirmation'].includes(record.salaryStatus)) {
      return HttpResponse.json({ message: '该工资条已经确认，不能重新计算' }, { status: 409 })
    }
    const standardHourlySalary = record.baseSalary / 166.67
    record.normalOvertimePay = roundMoney(standardHourlySalary * 1.5 * record.normalOvertimeHours)
    record.holidayOvertimePay = roundMoney(standardHourlySalary * 2 * record.holidayOvertimeHours)
    record.sickLeaveDeduction = roundMoney((record.baseSalary / 21.75) * record.sickLeaveDays * 0.4)
    record.absenceDeduction = roundMoney((record.baseSalary / 21.75) * record.absenceDays)
    record.updatedAt = now()
    calculateRecord(record)
    return HttpResponse.json(detailOf(record))
  }),

  http.post<{ id: string }, SalaryReviewInput>('/api/salaries/:id/review', async ({ request, params }) => {
    await delay(460)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '工资条不存在' }, { status: 404 })
    if (record.salaryStatus !== 'pending_review') {
      return HttpResponse.json({ message: '只有待核对工资条可以提交核对结果' }, { status: 409 })
    }
    const input = await request.json()
    if (!input.attendanceConfirmed) {
      return HttpResponse.json({ message: '请确认考勤天数、加班、病假和缺勤数据均已核对' }, { status: 422 })
    }
    record.salaryStatus = 'pending_confirmation'
    record.reviewedAt = now()
    record.reviewedBy = input.operator
    record.reviewNote = input.reviewNote
    record.rejectedAt = null
    record.rejectedBy = null
    record.rejectionReason = ''
    record.updatedAt = record.reviewedAt
    calculateRecord(record)
    return HttpResponse.json(detailOf(record))
  }),

  http.post<{ id: string }, SalaryConfirmationInput>('/api/salaries/:id/confirm', async ({ request, params }) => {
    await delay(520)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '工资条不存在' }, { status: 404 })
    if (record.salaryStatus !== 'pending_confirmation') {
      return HttpResponse.json({ message: '只有待确认工资条可以保存确认' }, { status: 409 })
    }
    const input = await request.json()
    record.variableAllowance = roundMoney(input.variableAllowance)
    record.otherBonus = roundMoney(input.otherBonus)
    record.otherAllowance = roundMoney(input.otherAllowance)
    record.confirmationNote = input.confirmationNote
    record.confirmedBy = input.operator
    record.salaryStatus = 'pending_payment'
    record.confirmedAt = now()
    record.updatedAt = record.confirmedAt
    calculateRecord(record)
    snapshots.push({
      id: `SNP-${Date.now()}`,
      salaryRecordId: record.id,
      salaryNo: record.salaryNo,
      confirmedBy: input.operator,
      confirmedAt: record.confirmedAt,
      record: structuredClone(detailOf(record)),
    })
    return HttpResponse.json(detailOf(record))
  }),

  http.post<{ id: string }, SalaryRejectInput>('/api/salaries/:id/reject', async ({ request, params }) => {
    await delay(420)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '工资条不存在' }, { status: 404 })
    if (record.salaryStatus !== 'pending_confirmation') {
      return HttpResponse.json({ message: '只有待确认工资条可以驳回' }, { status: 409 })
    }
    const input = await request.json()
    record.salaryStatus = 'pending_review'
    record.rejectedAt = now()
    record.rejectedBy = input.operator
    record.rejectionReason = input.reason
    record.reviewedAt = null
    record.reviewedBy = null
    record.reviewNote = ''
    record.updatedAt = record.rejectedAt
    return HttpResponse.json(detailOf(record))
  }),

  http.post<{ id: string }, SalaryPaymentInput>('/api/salaries/:id/pay', async ({ request, params }) => {
    await delay(460)
    if (!isAuthorized(request)) return unauthorized()
    const record = findRecord(String(params.id))
    if (!record) return HttpResponse.json({ message: '工资条不存在' }, { status: 404 })
    if (record.salaryStatus !== 'pending_payment') {
      return HttpResponse.json({ message: '只有待发工资条可以登记发放' }, { status: 409 })
    }
    const input = await request.json()
    record.salaryStatus = 'paid'
    record.paidAt = now()
    record.paidBy = input.operator
    record.paymentDate = input.paymentDate
    record.paymentMethod = input.paymentMethod
    record.paymentAccount = input.paymentAccount
    record.bankTransactionNo = input.bankTransactionNo
    record.paymentRemark = input.paymentRemark
    record.updatedAt = record.paidAt
    record.actualPaidAmount = roundMoney(input.actualPaidAmount)
    return HttpResponse.json(detailOf(record))
  }),
]

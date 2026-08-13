export type PaymentStatus = 'unpaid' | 'partial' | 'paid'

export type DueStatus = 'not_due' | 'due_soon' | 'overdue'

export type PaymentRecordStatus = 'pending' | 'confirmed' | 'cancelled'

export type PaymentMethod = 'bank_transfer' | 'cash' | 'cheque' | 'other'

export type CollectionMethod = 'phone' | 'wechat' | 'email' | 'offline' | 'other'

export type InvoiceStatus = 'unissued' | 'partial' | 'invoiced'

export type ReceivableTab =
  | 'unpaid'
  | 'partial'
  | 'paid'
  | 'overdue'
  | 'not_overdue'

export interface PaymentVoucher {
  uid: string
  name: string
  size: number
  type: string
}

export interface ReceivableSummary {
  unpaidOrderCount: number
  partialOrderCount: number
  paidOrderCount: number
  overdueOrderCount: number
  notOverdueOrderCount: number
}

export interface ReceivableDueDateRevision {
  sequence: number
  date: string
  source: 'contract' | 'after_sales'
  sourceNo: string | null
  reason: string
}

export interface ReceivableAfterSalesLink {
  afterSalesNo: string
  typeLabel: string
  statusLabel: string
  nextDeliveryDate: string
  issueDescription: string
  extendsDueDate: boolean
}

export interface ReceivableOrderListItem {
  id: string
  orderNo: string
  customerName: string
  productName: string
  receivableAmount: number
  receivedAmount: number
  pendingAmount: number
  outstandingAmount: number
  paymentStatus: PaymentStatus
  dueStatus: DueStatus
  dueDate: string
  originalDueDate: string
  dueDateSequence: number
  dueDateHistory: ReceivableDueDateRevision[]
  dueDayCount: number
  hasAfterSalesExtension: boolean
  linkedAfterSales: ReceivableAfterSalesLink[]
  shippingStatusLabel: string
  shippingBatchCount: number
  shippedBatchCount: number
  latestPaymentAt: string | null
  financeOwner: string
  invoiceStatus: InvoiceStatus
}

export interface ReceivableOrdersResponse {
  items: ReceivableOrderListItem[]
  total: number
  page: number
  pageSize: number
}

export interface ReceivableOrderQueryParams {
  keyword?: string
  paymentStatus?: PaymentStatus
  dueStatus?: DueStatus
  financeOwner?: string
  dueDateStart?: string
  dueDateEnd?: string
  tab?: ReceivableTab
  page: number
  pageSize: number
}

export interface ReceivableDetail extends ReceivableOrderListItem {
  orderAmount: number
}

export interface PaymentRecord {
  id: string
  paymentNo: string
  orderId: string
  amount: number
  paymentDate: string
  payerName: string
  paymentMethod: PaymentMethod
  transactionNo: string
  receivingAccount: string
  voucher: PaymentVoucher | null
  operator: string
  remark: string
  status: PaymentRecordStatus
  createdAt: string
  confirmedAt: string | null
  confirmedBy: string | null
  cancelledAt: string | null
  cancelledBy: string | null
}

export interface CreatePaymentRecordPayload {
  amount: number
  paymentDate: string
  payerName: string
  paymentMethod: PaymentMethod
  transactionNo: string
  receivingAccount: string
  voucher: PaymentVoucher | null
  operator: string
  remark: string
}

export interface UpdatePaymentRecordPayload {
  amount: number
  paymentDate: string
  paymentMethod: PaymentMethod
  transactionNo: string
  voucher: PaymentVoucher | null
  remark: string
}

export interface CollectionReminder {
  id: string
  orderId: string
  method: CollectionMethod
  contactName: string
  contactedAt: string
  content: string
  customerFeedback: string
  nextFollowUpDate: string | null
  operator: string
  remark: string
  createdAt: string
}

export interface CreateCollectionReminderPayload {
  method: CollectionMethod
  contactName: string
  contactedAt: string
  content: string
  customerFeedback: string
  nextFollowUpDate: string | null
  operator: string
  remark: string
}

export interface PaymentActivity {
  id: string
  orderId: string
  time: string
  operator: string
  action: string
  detail: string
  tone: 'default' | 'success' | 'warning' | 'danger'
}

export interface ReceivablePermissions {
  canCreatePayment: boolean
  canConfirmPayment: boolean
  canEditPendingPayment: boolean
  canCancelPendingPayment: boolean
  canCreateCollectionReminder: boolean
  canViewPaymentVoucher: boolean
}

export type InvoiceStatus =
  | 'unissued'
  | 'partial'
  | 'invoiced'

export type InvoiceRecordStatus = 'draft' | 'issued' | 'voided' | 'reversed'

export type InvoiceType = 'vat_normal' | 'vat_special' | 'electronic' | 'other'

export type PaymentStatus = 'unpaid' | 'partial' | 'paid'

export type InvoiceTab = InvoiceStatus | 'all' | 'pending'

export interface InvoiceAttachment {
  uid: string
  name: string
  size: number
  type: string
}

export interface InvoiceSummary {
  unissuedOrderCount: number
  partialOrderCount: number
  invoicedOrderCount: number
}

export interface InvoiceOrderListItem {
  id: string
  orderNo: string
  customerName: string
  productName: string
  invoiceAmount: number
  invoicedAmount: number
  remainingInvoiceAmount: number
  invoiceStatus: InvoiceStatus
  latestInvoiceAt: string | null
}

export interface InvoiceOrdersResponse {
  items: InvoiceOrderListItem[]
  total: number
  page: number
  pageSize: number
}

export interface InvoiceOrderQueryParams {
  keyword?: string
  invoiceStatus?: InvoiceStatus
  startDate?: string
  endDate?: string
  tab?: InvoiceTab
  page: number
  pageSize: number
}

export interface InvoiceDetail extends InvoiceOrderListItem {
  paymentStatus: PaymentStatus
}

export interface InvoiceRecord {
  id: string
  invoiceNo: string
  orderId: string
  recordKind: 'invoice' | 'reversal'
  relatedRecordId: string | null
  amount: number
  invoiceType: InvoiceType
  invoiceTitle: string
  taxId: string
  invoiceDate: string
  invoiceNumber: string
  invoiceCode: string
  itemName: string
  taxRate: number | null
  totalWithTax: number
  attachment: InvoiceAttachment | null
  operator: string
  remark: string
  status: InvoiceRecordStatus
  createdAt: string
  updatedAt: string
  issuedAt: string | null
  issuedBy: string | null
  voidedAt: string | null
  voidedBy: string | null
  voidReason: string
  reversedAt: string | null
  reversedBy: string | null
  reverseReason: string
}

export interface CreateInvoiceRecordPayload {
  amount: number
  invoiceType: InvoiceType
  invoiceTitle: string
  taxId: string
  invoiceDate: string
  invoiceNumber: string
  invoiceCode: string
  itemName: string
  taxRate: number | null
  totalWithTax: number
  attachment: InvoiceAttachment | null
  operator: string
  remark: string
  status: 'draft' | 'issued'
}

export type UpdateInvoiceDraftPayload = Omit<CreateInvoiceRecordPayload, 'status'>

export interface VoidInvoicePayload {
  reason: string
  operationDate: string
  operator: string
  remark: string
}

export interface ReverseInvoicePayload {
  amount: number
  reason: string
  reverseDate: string
  voucher: InvoiceAttachment | null
  operator: string
  remark: string
}

export interface InvoiceActivity {
  id: string
  orderId: string
  time: string
  operator: string
  action: string
  detail: string
  tone: 'default' | 'success' | 'warning' | 'danger'
}

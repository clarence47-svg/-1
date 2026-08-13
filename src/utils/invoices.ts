import type {
  InvoiceRecordStatus,
  InvoiceStatus,
  InvoiceType,
  PaymentStatus,
} from '../types/invoices'

export const formatInvoiceCurrency = (amount: number): string =>
  `¥ ${new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`

export const invoiceStatusLabels: Record<InvoiceStatus, string> = {
  unissued: '待开票',
  partial: '部分开票',
  invoiced: '已开票',
}

export const invoiceRecordStatusLabels: Record<InvoiceRecordStatus, string> = {
  draft: '草稿',
  issued: '已开具',
  voided: '已作废',
  reversed: '已红冲',
}

export const invoiceTypeLabels: Record<InvoiceType, string> = {
  vat_normal: '增值税普通发票',
  vat_special: '增值税专用发票',
  electronic: '电子发票',
  other: '其他',
}

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  unpaid: '未收款',
  partial: '部分收款',
  paid: '已全部收款',
}

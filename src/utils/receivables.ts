import type {
  CollectionMethod,
  DueStatus,
  InvoiceStatus,
  PaymentMethod,
  PaymentRecordStatus,
  PaymentStatus,
} from '../types/receivables'

export const formatCurrency = (amount: number): string =>
  `¥ ${new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  unpaid: '未收款',
  partial: '部分收款',
  paid: '已收款',
}

export const dueStatusLabels: Record<DueStatus, string> = {
  not_due: '未到期',
  due_soon: '即将到期',
  overdue: '已逾期',
}

export const paymentRecordStatusLabels: Record<PaymentRecordStatus, string> = {
  pending: '待确认',
  confirmed: '已确认',
  cancelled: '已撤销',
}

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  bank_transfer: '银行转账',
  cash: '现金',
  cheque: '支票',
  other: '其他',
}

export const collectionMethodLabels: Record<CollectionMethod, string> = {
  phone: '电话',
  wechat: '微信',
  email: '邮件',
  offline: '线下沟通',
  other: '其他',
}

export const invoiceStatusLabels: Record<InvoiceStatus, string> = {
  unissued: '尚未全部开票',
  partial: '尚未全部开票',
  invoiced: '已全部开票',
}

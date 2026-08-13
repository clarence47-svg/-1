import { Tag } from 'antd'
import type {
  InvoiceRecordStatus,
  InvoiceStatus,
} from '../../types/invoices'
import {
  invoiceRecordStatusLabels,
  invoiceStatusLabels,
} from '../../utils/invoices'
import './InvoiceStatus.css'

const invoiceStatusColors: Record<InvoiceStatus, string> = {
  unissued: 'default',
  partial: 'gold',
  invoiced: 'green',
}

const recordStatusColors: Record<InvoiceRecordStatus, string> = {
  draft: 'default',
  issued: 'green',
  voided: 'red',
  reversed: 'volcano',
}

export const InvoiceStatusTag = ({
  status,
  latestInvoiceAt,
  clickable,
  onClick,
}: {
  status: InvoiceStatus
  latestInvoiceAt?: string | null
  clickable?: boolean
  onClick?: () => void
}) => {
  const statusContent = (
    <>
      <strong>{invoiceStatusLabels[status]}</strong>
      {latestInvoiceAt !== undefined && <span>{latestInvoiceAt ? latestInvoiceAt.slice(5) : '-'}</span>}
    </>
  )
  const className = `invoice-status-button status-${status} ${latestInvoiceAt !== undefined ? 'has-time' : ''}`

  if (clickable) {
    return <button type="button" className={className} onClick={onClick}>{statusContent}</button>
  }
  if (latestInvoiceAt !== undefined) {
    return <div className={className}>{statusContent}</div>
  }
  return <Tag color={invoiceStatusColors[status]}>{invoiceStatusLabels[status]}</Tag>
}

export const InvoiceRecordStatusTag = ({ status }: { status: InvoiceRecordStatus }) => (
  <Tag color={recordStatusColors[status]}>{invoiceRecordStatusLabels[status]}</Tag>
)

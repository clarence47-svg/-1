export interface WarehouseProductionRejectionEvent {
  stage: 'material' | 'inbound'
  orderNo: string
  applicationNo: string
  reason: string
  rejectedAt: string
}

type RejectionListener = (event: WarehouseProductionRejectionEvent) => void

const rejectionListeners: RejectionListener[] = []

export const onWarehouseProductionRejected = (listener: RejectionListener): void => {
  rejectionListeners.push(listener)
}

export const emitWarehouseProductionRejected = (event: WarehouseProductionRejectionEvent): void => {
  rejectionListeners.forEach((listener) => listener(event))
}

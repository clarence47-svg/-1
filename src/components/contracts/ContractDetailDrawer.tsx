import { useQuery } from '@tanstack/react-query'
import { App, Drawer, Empty, Skeleton, Table, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { PropsWithChildren } from 'react'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { getContractDetail } from '../../api/orders'
import type { OrderProductLine } from '../../types/orders'
import { getErrorMessage } from '../../utils/error'
import './ContractDetailDrawer.css'

interface ContractDetailDrawerProps {
  contractNo: string | null
  onClose: () => void
}

interface ContractDetailContextValue {
  openContractDetail: (contractNo: string) => void
}

interface ContractNumberLinkProps {
  contractNo: string
  className?: string
}

const ContractDetailContext = createContext<ContractDetailContextValue | null>(null)

const formatAmount = (value: number): string =>
  value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const productColumns: ColumnsType<OrderProductLine> = [
  { title: '品名 / 型号', dataIndex: 'nameModel', key: 'nameModel', width: 210 },
  { title: '规格', dataIndex: 'specification', key: 'specification', width: 170 },
  { title: '单价（元）', dataIndex: 'unitPrice', key: 'unitPrice', width: 130, align: 'right', render: (value: number) => formatAmount(value) },
  { title: '数量', dataIndex: 'quantity', key: 'quantity', width: 90, align: 'center' },
  { title: '金额（元）', dataIndex: 'amount', key: 'amount', width: 145, align: 'right', render: (value: number) => <strong>{formatAmount(value)}</strong> },
]

export const ContractDetailDrawer = ({ contractNo, onClose }: ContractDetailDrawerProps) => {
  const { message } = App.useApp()
  const detailQuery = useQuery({
    queryKey: ['contract-detail', contractNo],
    queryFn: () => getContractDetail(contractNo!),
    enabled: Boolean(contractNo),
  })

  useEffect(() => {
    if (detailQuery.isError) {
      message.error(getErrorMessage(detailQuery.error, '合同详细信息加载失败'))
    }
  }, [detailQuery.error, detailQuery.isError, message])

  return (
    <Drawer
      open={Boolean(contractNo)}
      onClose={onClose}
      width={900}
      title="订单详细信息"
      className="contract-detail-drawer"
    >
      {detailQuery.isLoading && <Skeleton active paragraph={{ rows: 8 }} />}
      {detailQuery.isError && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="合同详细信息加载失败" />}
      {detailQuery.data && (
        <div className="contract-detail-content">
          <section className="contract-detail-base-grid">
            <div className="contract-detail-field"><span>合同编号</span><strong className="is-contract-no">{detailQuery.data.contractNo}</strong></div>
            <div className="contract-detail-field"><span>需方（公司名称）</span><strong>{detailQuery.data.buyerName}</strong></div>
            <div className="contract-detail-field"><span>结算方式</span><strong>{detailQuery.data.settlementMethod}</strong></div>
            <div className="contract-detail-field"><span>交付日期</span><strong>{detailQuery.data.deliveryDate}</strong></div>
          </section>

          <section className="contract-products-card">
            <div className="contract-detail-section-heading">
              <Typography.Title level={5}>产品明细</Typography.Title>
              <Typography.Text type="secondary">共 {detailQuery.data.products.length} 个产品</Typography.Text>
            </div>
            <Table<OrderProductLine>
              rowKey={(product, index) => product.id ?? `${detailQuery.data.contractNo}-${index}`}
              columns={productColumns}
              dataSource={detailQuery.data.products}
              pagination={false}
              size="middle"
              locale={{ emptyText: '暂无产品明细' }}
              scroll={{ x: 745 }}
              className="contract-products-table"
            />
          </section>

          <div className="contract-total-card"><span>总价（元）</span><strong>¥ {formatAmount(detailQuery.data.totalPrice)}</strong></div>
        </div>
      )}
    </Drawer>
  )
}

export const ContractDetailProvider = ({ children }: PropsWithChildren) => {
  const [contractNo, setContractNo] = useState<string | null>(null)
  const contextValue = useMemo<ContractDetailContextValue>(() => ({
    openContractDetail: setContractNo,
  }), [])

  return (
    <ContractDetailContext.Provider value={contextValue}>
      {children}
      <ContractDetailDrawer contractNo={contractNo} onClose={() => setContractNo(null)} />
    </ContractDetailContext.Provider>
  )
}

export const ContractNumberLink = ({ contractNo, className }: ContractNumberLinkProps) => {
  const context = useContext(ContractDetailContext)

  return (
    <button
      type="button"
      className={`contract-number-link${className ? ` ${className}` : ''}`}
      onClick={(event) => {
        event.stopPropagation()
        context?.openContractDetail(contractNo)
      }}
    >
      {contractNo}
    </button>
  )
}

import { App, Button, Card, Descriptions, Drawer, Empty, Skeleton, Space, Statistic, Table, Tag, Timeline, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { getWarehouseMaterialDetail, getWarehouseProductDetail } from '../../api/warehouse'
import { ContractNumberLink } from '../contracts/ContractDetailDrawer'
import type {
  InventoryStatus,
  MaterialRequirement,
  WarehouseInboundApplication,
  WarehouseMaterial,
  WarehouseMaterialApplication,
  WarehouseMaterialBatch,
  WarehouseProduct,
  WarehouseProductBatch,
  WarehouseTask,
  WarehouseTransaction,
} from '../../types/warehouse'
import { getErrorMessage } from '../../utils/error'
import { WarehouseInventoryStatusCell, WarehouseStatusCell, warehouseInventoryStatusLabels, warehouseOperationLabels } from './WarehouseStatusCell'
import './WarehouseManagementDrawer.css'

export type WarehouseDrawerTarget =
  | { kind: 'task'; task: WarehouseTask }
  | { kind: 'material'; materialId: string }
  | { kind: 'product'; productId: string }
  | { kind: 'transaction'; transaction: WarehouseTransaction }

interface WarehouseManagementDrawerProps {
  target: WarehouseDrawerTarget | null
  materialApplications: WarehouseMaterialApplication[]
  inboundApplications: WarehouseInboundApplication[]
  onClose: () => void
  onMaterialInbound: (material: WarehouseMaterial) => void
  onAdjustInventory: (objectType: 'material' | 'product', object: WarehouseMaterial | WarehouseProduct) => void
  onViewTransactions: (objectId: string) => void
}

const timelineColors: Record<WarehouseTransaction['type'], string> = {
  materialInbound: '#246bfd',
  materialOutbound: '#df4b4b',
  productInbound: '#218658',
  productOutbound: '#d89a2b',
}

const inventoryTagColors: Record<InventoryStatus, string> = {
  shortage: 'error',
  warning: 'warning',
  sufficient: 'success',
}

const quantityText = (value: number): string => `${value > 0 ? '+' : ''}${value}`

const renderOrderSource = (orderNo: string | null, sourceLabel?: string) => (
  <div className="warehouse-drawer-order-source">
    <span>{orderNo ? <ContractNumberLink contractNo={orderNo} /> : '-'}</span>
    {sourceLabel && <small>{sourceLabel}</small>}
  </div>
)

export const WarehouseManagementDrawer = ({
  target,
  materialApplications,
  inboundApplications,
  onClose,
  onMaterialInbound,
  onAdjustInventory,
  onViewTransactions,
}: WarehouseManagementDrawerProps) => {
  const { message } = App.useApp()
  const transaction = target?.kind === 'transaction' ? target.transaction : null
  const materialId = target?.kind === 'material'
    ? target.materialId
    : transaction?.objectType === 'material' ? transaction.objectId : null
  const productId = target?.kind === 'product'
    ? target.productId
    : transaction?.objectType === 'product' ? transaction.objectId : null
  const materialQuery = useQuery({
    queryKey: ['warehouse', 'material-detail', materialId],
    queryFn: () => getWarehouseMaterialDetail(materialId as string),
    enabled: Boolean(materialId),
  })
  const productQuery = useQuery({
    queryKey: ['warehouse', 'product-detail', productId],
    queryFn: () => getWarehouseProductDetail(productId as string),
    enabled: Boolean(productId),
  })

  useEffect(() => {
    if (materialQuery.isError) message.error(getErrorMessage(materialQuery.error, '材料库存详情加载失败'))
  }, [materialQuery.error, materialQuery.isError, message])

  useEffect(() => {
    if (productQuery.isError) message.error(getErrorMessage(productQuery.error, '成品库存详情加载失败'))
  }, [message, productQuery.error, productQuery.isError])

  const task = target?.kind === 'task' ? target.task : null
  const materialApplication = task?.type === 'materialApplication'
    ? materialApplications.find((item) => item.id === task.relatedId) ?? null
    : null
  const inboundApplication = task?.type === 'productInbound'
    ? inboundApplications.find((item) => item.id === task.relatedId) ?? null
    : null

  const title = target?.kind === 'material'
    ? '材料库存详情'
    : target?.kind === 'product'
      ? '成品库存详情'
      : transaction
        ? `${warehouseOperationLabels[transaction.type]} · ${transaction.transactionNo}`
        : task ? `${warehouseOperationLabels[task.operationType]} · ${task.businessNo}` : '仓库业务详情'

  const requirementColumns: ColumnsType<MaterialRequirement> = [
    { title: '材料名称', dataIndex: 'materialName', key: 'materialName', width: 145, align: 'center' },
    { title: '规格', dataIndex: 'specification', key: 'specification', width: 150, align: 'center' },
    { title: '申请数量', dataIndex: 'requestedQuantity', key: 'requestedQuantity', width: 88, align: 'center' },
    { title: '可用库存', dataIndex: 'availableQuantity', key: 'availableQuantity', width: 88, align: 'center', render: (value: number, record) => <span className={record.requestedQuantity > value ? 'warehouse-stock-warning' : ''}>{value}</span> },
  ]

  const materialBatchColumns: ColumnsType<WarehouseMaterialBatch> = [
    { title: '批次', dataIndex: 'batchNo', key: 'batchNo', width: 130, align: 'center' },
    { title: '入库数量', dataIndex: 'inboundQuantity', key: 'inboundQuantity', width: 86, align: 'center' },
    { title: '剩余数量', dataIndex: 'remainingQuantity', key: 'remainingQuantity', width: 86, align: 'center' },
    { title: '入库时间', dataIndex: 'inboundAt', key: 'inboundAt', width: 135, align: 'center', render: (value: string) => value.slice(5) },
    { title: '库位', dataIndex: 'location', key: 'location', width: 90, align: 'center' },
    { title: '操作人', dataIndex: 'operator', key: 'operator', width: 86, align: 'center' },
  ]

  const productBatchColumns: ColumnsType<WarehouseProductBatch> = [
    { title: '生产订单', dataIndex: 'productionOrderNo', key: 'productionOrderNo', width: 165, align: 'center', render: (value: string, batch) => renderOrderSource(value, batch.sourceLabel) },
    { title: '生产批次', dataIndex: 'productionBatchNo', key: 'productionBatchNo', width: 92, align: 'center' },
    { title: '技术版本', dataIndex: 'technicalVersion', key: 'technicalVersion', width: 82, align: 'center', render: (value: string) => <Tag color="blue">{value}</Tag> },
    { title: '入库数量', dataIndex: 'inboundQuantity', key: 'inboundQuantity', width: 82, align: 'center' },
    { title: '剩余库存', dataIndex: 'remainingQuantity', key: 'remainingQuantity', width: 82, align: 'center' },
    { title: '入库时间', dataIndex: 'inboundAt', key: 'inboundAt', width: 130, align: 'center', render: (value: string) => value.slice(5) },
    { title: '库位', dataIndex: 'location', key: 'location', width: 82, align: 'center' },
  ]

  const renderTimeline = (records: WarehouseTransaction[]) => (
    <Timeline
      className="warehouse-transaction-timeline"
      items={records.map((record) => ({
        color: timelineColors[record.type],
        children: (
          <div className="warehouse-timeline-item">
            <time>{record.operatedAt.slice(5)}</time>
            <div>
              <strong>{record.operator} · {warehouseOperationLabels[record.type]} {quantityText(record.quantityChange)}</strong>
              <span>{record.orderNo ? <>关联合同 <ContractNumberLink contractNo={record.orderNo} /></> : '无关联合同'}{record.businessNo ? ` · 业务单 ${record.businessNo}` : ''}</span>
              {record.sourceLabel && <small className="warehouse-timeline-source">{record.sourceLabel}</small>}
              {record.remark && <span>{record.remark}</span>}
            </div>
          </div>
        ),
      }))}
    />
  )

  const renderTask = () => {
    if (!task) return <Empty description="暂无审批详情" />
    return (
      <div className="warehouse-drawer-content">
        <Card className="warehouse-overview-card" variant="borderless">
          <div className="warehouse-overview-top">
            <div><Typography.Title level={4}>{task.objectName}</Typography.Title>{task.specification && <Tag>{task.specification}</Tag>}</div>
            <WarehouseStatusCell type={task.operationType} updatedAt={task.updatedAt} compact />
          </div>
          <Descriptions column={2} size="small">
            <Descriptions.Item label="业务编号">{task.businessNo}</Descriptions.Item>
            <Descriptions.Item label="合同编号">{renderOrderSource(task.orderNo, task.sourceLabel)}</Descriptions.Item>
            <Descriptions.Item label="申请数量">{task.requestedQuantity}</Descriptions.Item>
            <Descriptions.Item label="申请人">{task.applicant}</Descriptions.Item>
            <Descriptions.Item label="申请时间" span={2}>{task.appliedAt}</Descriptions.Item>
            <Descriptions.Item label="申请说明" span={2}>{task.remark || '-'}</Descriptions.Item>
          </Descriptions>
        </Card>

        {materialApplication && (
          <>
            <Card className="warehouse-section-card" title="生产与技术信息" variant="borderless">
              <Descriptions column={2} size="small">
                <Descriptions.Item label="产品">{materialApplication.productName}</Descriptions.Item>
                <Descriptions.Item label="技术版本">{materialApplication.technicalVersion}</Descriptions.Item>
                <Descriptions.Item label="生产负责人">{materialApplication.productionOwner}</Descriptions.Item>
                <Descriptions.Item label="申请人">{materialApplication.applicant}</Descriptions.Item>
              </Descriptions>
            </Card>
            <Card className="warehouse-section-card" title="材料需求" variant="borderless">
              <Table rowKey="id" size="small" pagination={false} columns={requirementColumns} dataSource={materialApplication.requirements} scroll={{ x: 520 }} />
            </Card>
          </>
        )}

        {inboundApplication && (
          <Card className="warehouse-section-card" title="成品入库信息" variant="borderless">
            <Descriptions column={2} size="small">
              <Descriptions.Item label="产品">{inboundApplication.productName}</Descriptions.Item>
              <Descriptions.Item label="生产批次">{inboundApplication.productionBatchNo}</Descriptions.Item>
              <Descriptions.Item label="技术版本">{inboundApplication.technicalVersion}</Descriptions.Item>
              <Descriptions.Item label="累计生产">{inboundApplication.cumulativeProducedQuantity}</Descriptions.Item>
              <Descriptions.Item label="累计已入库">{inboundApplication.cumulativeInboundQuantity}</Descriptions.Item>
              <Descriptions.Item label="本次申请">{inboundApplication.requestedQuantity}</Descriptions.Item>
            </Descriptions>
          </Card>
        )}
      </div>
    )
  }

  const renderMaterial = () => {
    if (materialQuery.isLoading) return <div className="warehouse-drawer-loading"><Skeleton active /><Skeleton active /></div>
    const material = materialQuery.data
    if (!material) return <Empty description="暂无材料库存详情" />
    return (
      <div className="warehouse-drawer-content">
        <Card className="warehouse-overview-card" variant="borderless">
          <div className="warehouse-overview-top">
            <div><Typography.Title level={4}>{material.name}</Typography.Title><Tag>{material.code}</Tag></div>
            <WarehouseInventoryStatusCell status={material.status} updatedAt={material.updatedAt} compact />
          </div>
          <Descriptions column={3} size="small">
            <Descriptions.Item label="材料编码">{material.code}</Descriptions.Item>
            <Descriptions.Item label="规格">{material.specification}</Descriptions.Item>
            <Descriptions.Item label="库存状态"><Tag color={inventoryTagColors[material.status]}>{warehouseInventoryStatusLabels[material.status]}</Tag></Descriptions.Item>
          </Descriptions>
          <div className="warehouse-inventory-summary">
            <Statistic title="库存总量" value={material.totalQuantity} suffix={material.unit} />
            <Statistic title="可用数量" value={material.availableQuantity} suffix={material.unit} />
            <Statistic title="已占用数量" value={material.reservedQuantity} suffix={material.unit} />
          </div>
        </Card>
        <Card title="库存批次" className="warehouse-section-card" variant="borderless">
          <Table rowKey="id" size="small" pagination={false} columns={materialBatchColumns} dataSource={material.batches} scroll={{ x: 680 }} locale={{ emptyText: '暂无材料批次' }} />
        </Card>
        <Card title="库存流水记录" className="warehouse-section-card" variant="borderless">
          {material.recentTransactions.length ? renderTimeline(material.recentTransactions) : <Empty description="暂无库存流水" />}
        </Card>
        <div className="warehouse-drawer-actions">
          <Button type="primary" onClick={() => onMaterialInbound(material)}>材料入库</Button>
          <Button onClick={() => onAdjustInventory('material', material)}>库存调整</Button>
          <Button onClick={() => onViewTransactions(material.id)}>查看完整流水</Button>
        </div>
      </div>
    )
  }

  const renderProduct = () => {
    if (productQuery.isLoading) return <div className="warehouse-drawer-loading"><Skeleton active /><Skeleton active /></div>
    const product = productQuery.data
    if (!product) return <Empty description="暂无成品库存详情" />
    return (
      <div className="warehouse-drawer-content">
        <Card className="warehouse-overview-card" variant="borderless">
          <div className="warehouse-overview-top">
            <div><Typography.Title level={4}>{product.name}</Typography.Title><Tag>{product.code}</Tag></div>
            <WarehouseInventoryStatusCell status={product.status} updatedAt={product.updatedAt} compact />
          </div>
          <Descriptions column={2} size="small">
            <Descriptions.Item label="产品编码">{product.code}</Descriptions.Item>
            <Descriptions.Item label="规格">{product.specification}</Descriptions.Item>
            <Descriptions.Item label="库存状态" span={2}><Tag color={inventoryTagColors[product.status]}>{warehouseInventoryStatusLabels[product.status]}</Tag></Descriptions.Item>
          </Descriptions>
          <div className="warehouse-inventory-summary">
            <Statistic title="库存总量" value={product.totalQuantity} />
            <Statistic title="可发数量" value={product.availableQuantity} />
            <Statistic title="已占用数量" value={product.reservedQuantity} />
          </div>
        </Card>
        <Card title="生产批次库存" className="warehouse-section-card" variant="borderless">
          <Table rowKey="id" size="small" pagination={false} columns={productBatchColumns} dataSource={product.batches} scroll={{ x: 760 }} locale={{ emptyText: '暂无成品批次' }} />
        </Card>
        <Card title="库存流水记录" className="warehouse-section-card" variant="borderless">
          {product.recentTransactions.length ? renderTimeline(product.recentTransactions) : <Empty description="暂无库存流水" />}
        </Card>
        <div className="warehouse-drawer-actions">
          <Button onClick={() => onAdjustInventory('product', product)}>库存调整</Button>
          <Button onClick={() => onViewTransactions(product.id)}>查看完整流水</Button>
        </div>
      </div>
    )
  }

  const renderTransaction = () => {
    if (!transaction) return <Empty description="暂无库存流水详情" />
    if (materialQuery.isLoading || productQuery.isLoading) return <div className="warehouse-drawer-loading"><Skeleton active /><Skeleton active /></div>
    const recentTransactions = materialQuery.data?.recentTransactions ?? productQuery.data?.recentTransactions ?? []
    const timelineRecords = [transaction, ...recentTransactions.filter((item) => item.id !== transaction.id)]
      .sort((first, second) => second.operatedAt.localeCompare(first.operatedAt))
    return (
      <div className="warehouse-drawer-content">
        <Card className="warehouse-overview-card" variant="borderless">
          <div className="warehouse-overview-top">
            <div><Typography.Title level={4}>{transaction.objectName}</Typography.Title><Tag>{transaction.objectCode}</Tag></div>
            <WarehouseStatusCell type={transaction.type} updatedAt={transaction.operatedAt} compact />
          </div>
          <Descriptions column={2} size="small">
            <Descriptions.Item label="流水号">{transaction.transactionNo}</Descriptions.Item>
            <Descriptions.Item label="规格">{transaction.specification}</Descriptions.Item>
            <Descriptions.Item label="数量变化"><strong className={transaction.quantityChange >= 0 ? 'warehouse-quantity-in' : 'warehouse-quantity-out'}>{quantityText(transaction.quantityChange)}</strong></Descriptions.Item>
            <Descriptions.Item label="变化后库存">{transaction.balanceAfter}</Descriptions.Item>
            <Descriptions.Item label="关联合同">{renderOrderSource(transaction.orderNo, transaction.sourceLabel)}</Descriptions.Item>
            <Descriptions.Item label="关联业务单">{transaction.businessNo || '-'}</Descriptions.Item>
            <Descriptions.Item label="操作人">{transaction.operator}</Descriptions.Item>
            <Descriptions.Item label="操作时间">{transaction.operatedAt}</Descriptions.Item>
            <Descriptions.Item label="备注" span={2}>{transaction.remark || '-'}</Descriptions.Item>
          </Descriptions>
        </Card>
        <Card title="出入库流水记录" className="warehouse-section-card" variant="borderless">
          {timelineRecords.length ? renderTimeline(timelineRecords) : <Empty description="暂无出入库流水" />}
        </Card>
        <div className="warehouse-drawer-actions">
          <Button type="primary" onClick={() => onViewTransactions(transaction.objectId)}>查看该对象完整流水</Button>
        </div>
      </div>
    )
  }

  return (
    <Drawer
      open={Boolean(target)}
      size="large"
      title={title}
      onClose={onClose}
      className="warehouse-management-drawer"
      footer={<div className="warehouse-drawer-footer"><Typography.Text type="secondary">状态记录与类型记录均可查看对应出入库流水</Typography.Text><Space><Button onClick={onClose}>关闭</Button></Space></div>}
    >
      {target?.kind === 'task' ? renderTask() : target?.kind === 'material' ? renderMaterial() : target?.kind === 'product' ? renderProduct() : target?.kind === 'transaction' ? renderTransaction() : null}
    </Drawer>
  )
}

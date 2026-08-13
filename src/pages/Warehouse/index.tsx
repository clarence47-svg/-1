import { ClockCircleOutlined, DatabaseOutlined, FileSearchOutlined, InboxOutlined, SearchOutlined, SwapOutlined, WarningOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { App, Button, Card, DatePicker, Form, Input, InputNumber, Modal, Select, Space, Statistic, Table, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useState, type ReactNode } from 'react'
import {
  approveWarehouseTask,
  createInventoryAdjustment,
  createMaterialInbound,
  getWarehouseInboundApplications,
  getWarehouseMaterialApplications,
  getWarehouseMaterials,
  getWarehouseProducts,
  getWarehouseSummary,
  getWarehouseTasks,
  getWarehouseTransactions,
  rejectWarehouseTask,
} from '../../api/warehouse'
import { WarehouseManagementDrawer, type WarehouseDrawerTarget } from '../../components/warehouse/WarehouseManagementDrawer'
import { ContractNumberLink } from '../../components/contracts/ContractDetailDrawer'
import { WarehouseInventoryStatusCell, WarehouseStatusCell, warehouseInventoryStatusLabels, warehouseOperationLabels } from '../../components/warehouse/WarehouseStatusCell'
import type {
  InventoryAdjustmentPayload,
  InventoryAdjustmentType,
  InventoryStatus,
  TransactionType,
  WarehouseMaterial,
  WarehouseMaterialQueryParams,
  WarehouseOperationType,
  WarehouseProduct,
  WarehouseProductQueryParams,
  WarehouseSummary,
  WarehouseTabKey,
  WarehouseTask,
  WarehouseTaskQueryParams,
  WarehouseTransaction,
  WarehouseTransactionQueryParams,
} from '../../types/warehouse'
import { getErrorMessage } from '../../utils/error'
import './Warehouse.css'

interface DateInputValue {
  format: (template: string) => string
}

interface TaskFilterValues {
  keyword?: string
  operationType?: WarehouseOperationType
}

interface MaterialFilterValues {
  keyword?: string
  status?: InventoryStatus
  category?: string
}

interface ProductFilterValues {
  keyword?: string
  status?: InventoryStatus
}

interface TransactionFilterValues {
  keyword?: string
  orderNo?: string
  type?: TransactionType
  dateRange?: [DateInputValue | null, DateInputValue | null]
}

interface InventoryActionValues {
  quantity?: number
  batchNo?: string
  location?: string
  operatedAt?: string
  operator?: string
  remark?: string
  reason?: string
  adjustmentType?: InventoryAdjustmentType
}

interface RejectFormValues {
  reason: string
}

type InventoryActionModal =
  | { kind: 'materialInbound'; material: WarehouseMaterial }
  | { kind: 'adjust'; objectType: 'material' | 'product'; object: WarehouseMaterial | WarehouseProduct }

const pageSize = 8

const adjustmentTypeLabels: Record<InventoryAdjustmentType, string> = {
  surplus: '盘盈',
  loss: '盘亏',
  correction: '数据修正',
  other: '其他',
}

type WarehouseNavigationCardKey = WarehouseTabKey | 'shortage'

const navigationCards: Array<{ key: WarehouseNavigationCardKey; label: string; valueKey: keyof WarehouseSummary; icon: ReactNode }> = [
  { key: 'tasks', label: '待处理', valueKey: 'pendingApproval', icon: <ClockCircleOutlined /> },
  { key: 'shortage', label: '缺料', valueKey: 'shortage', icon: <WarningOutlined /> },
  { key: 'materials', label: '原材料库存', valueKey: 'materialCount', icon: <DatabaseOutlined /> },
  { key: 'products', label: '成品库存', valueKey: 'productCount', icon: <InboxOutlined /> },
  { key: 'transactions', label: '出入库记录', valueKey: 'transactionCount', icon: <SwapOutlined /> },
]

const currentDateTime = (): string => {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export const WarehousePage = () => {
  const { message, modal } = App.useApp()
  const queryClient = useQueryClient()
  const [taskForm] = Form.useForm<TaskFilterValues>()
  const [materialForm] = Form.useForm<MaterialFilterValues>()
  const [productForm] = Form.useForm<ProductFilterValues>()
  const [transactionForm] = Form.useForm<TransactionFilterValues>()
  const [inventoryActionForm] = Form.useForm<InventoryActionValues>()
  const [rejectForm] = Form.useForm<RejectFormValues>()
  const [activeTab, setActiveTab] = useState<WarehouseTabKey>('tasks')
  const [activeCard, setActiveCard] = useState<WarehouseNavigationCardKey>('tasks')
  const [drawerTarget, setDrawerTarget] = useState<WarehouseDrawerTarget | null>(null)
  const [inventoryAction, setInventoryAction] = useState<InventoryActionModal | null>(null)
  const [rejectTask, setRejectTask] = useState<WarehouseTask | null>(null)
  const [taskFilters, setTaskFilters] = useState<WarehouseTaskQueryParams>({ summaryFilter: 'all', page: 1, pageSize })
  const [materialFilters, setMaterialFilters] = useState<WarehouseMaterialQueryParams>({ page: 1, pageSize })
  const [productFilters, setProductFilters] = useState<WarehouseProductQueryParams>({ page: 1, pageSize })
  const [transactionFilters, setTransactionFilters] = useState<WarehouseTransactionQueryParams>({ page: 1, pageSize })

  const summaryQuery = useQuery({ queryKey: ['warehouse', 'summary'], queryFn: getWarehouseSummary })
  const tasksQuery = useQuery({ queryKey: ['warehouse', 'tasks', taskFilters], queryFn: () => getWarehouseTasks(taskFilters) })
  const materialsQuery = useQuery({ queryKey: ['warehouse', 'materials', materialFilters], queryFn: () => getWarehouseMaterials(materialFilters) })
  const productsQuery = useQuery({ queryKey: ['warehouse', 'products', productFilters], queryFn: () => getWarehouseProducts(productFilters) })
  const transactionsQuery = useQuery({ queryKey: ['warehouse', 'transactions', transactionFilters], queryFn: () => getWarehouseTransactions(transactionFilters) })
  const materialApplicationsQuery = useQuery({ queryKey: ['warehouse', 'material-applications'], queryFn: getWarehouseMaterialApplications })
  const inboundApplicationsQuery = useQuery({ queryKey: ['warehouse', 'inbound-applications'], queryFn: getWarehouseInboundApplications })

  useEffect(() => {
    const queries = [summaryQuery, tasksQuery, materialsQuery, productsQuery, transactionsQuery, materialApplicationsQuery, inboundApplicationsQuery]
    const failed = queries.find((query) => query.isError)
    if (failed) message.error(getErrorMessage(failed.error, '仓库数据加载失败'))
  }, [inboundApplicationsQuery.error, inboundApplicationsQuery.isError, materialApplicationsQuery.error, materialApplicationsQuery.isError, materialsQuery.error, materialsQuery.isError, message, productsQuery.error, productsQuery.isError, summaryQuery.error, summaryQuery.isError, tasksQuery.error, tasksQuery.isError, transactionsQuery.error, transactionsQuery.isError])

  useEffect(() => {
    if (activeTab === 'materials' && activeCard === 'shortage') materialForm.setFieldsValue({ status: 'shortage' })
  }, [activeCard, activeTab, materialForm])

  const invalidateWarehouse = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: ['warehouse'] })
  }

  const approveMutation = useMutation({
    mutationFn: approveWarehouseTask,
    onSuccess: async () => { message.success('审批已通过，业务已进入历史记录'); setDrawerTarget(null); await invalidateWarehouse() },
    onError: (error) => message.error(getErrorMessage(error, '审批失败')),
  })

  const rejectMutation = useMutation({
    mutationFn: ({ taskId, reason }: { taskId: string; reason: string }) => rejectWarehouseTask(taskId, { reason }),
    onSuccess: async () => { message.success('审批已驳回并记录原因'); setRejectTask(null); setDrawerTarget(null); rejectForm.resetFields(); await invalidateWarehouse() },
    onError: (error) => message.error(getErrorMessage(error, '驳回失败')),
  })

  const materialInboundMutation = useMutation({
    mutationFn: ({ materialId, values }: { materialId: string; values: InventoryActionValues }) => createMaterialInbound(materialId, {
      quantity: values.quantity as number,
      batchNo: values.batchNo?.trim() as string,
      location: values.location?.trim() as string,
      inboundAt: values.operatedAt as string,
      operator: values.operator?.trim() as string,
      remark: values.remark?.trim() || '',
    }),
    onSuccess: async () => { message.success('材料入库完成并生成流水'); setInventoryAction(null); await invalidateWarehouse() },
    onError: (error) => message.error(getErrorMessage(error, '材料入库失败')),
  })

  const adjustmentMutation = useMutation({
    mutationFn: createInventoryAdjustment,
    onSuccess: async () => { message.success('库存调整完成并生成流水'); setInventoryAction(null); await invalidateWarehouse() },
    onError: (error) => message.error(getErrorMessage(error, '库存调整失败')),
  })

  const approveTask = (task: WarehouseTask): void => {
    modal.confirm({
      title: '第二次确认是否通过？',
      content: `${task.businessNo} · ${warehouseOperationLabels[task.operationType]}，通过后将执行对应库存业务并进入历史记录。`,
      okText: '确认通过',
      cancelText: '取消',
      onOk: () => approveMutation.mutateAsync(task.id),
    })
  }

  const openRejectModal = (task: WarehouseTask): void => {
    rejectForm.resetFields()
    setRejectTask(task)
  }

  const openInventoryAction = (action: InventoryActionModal): void => {
    const operatedAt = currentDateTime()
    setInventoryAction(action)
    inventoryActionForm.resetFields()
    if (action.kind === 'materialInbound') {
      inventoryActionForm.setFieldsValue({ batchNo: `M${operatedAt.slice(0, 10).replaceAll('-', '')}`, location: 'A-01-01', operatedAt, operator: '系统管理员' })
    } else {
      inventoryActionForm.setFieldsValue({ adjustmentType: 'correction', operatedAt, operator: '系统管理员' })
    }
  }

  const submitInventoryAction = (values: InventoryActionValues): void => {
    if (!inventoryAction) return
    if (inventoryAction.kind === 'materialInbound') {
      materialInboundMutation.mutate({ materialId: inventoryAction.material.id, values })
      return
    }
    const payload: InventoryAdjustmentPayload = {
      objectType: inventoryAction.objectType,
      objectId: inventoryAction.object.id,
      adjustmentType: values.adjustmentType as InventoryAdjustmentType,
      quantity: values.quantity as number,
      reason: values.reason?.trim() as string,
      operator: values.operator?.trim() as string,
      adjustedAt: values.operatedAt as string,
      remark: values.remark?.trim() || '',
    }
    adjustmentMutation.mutate(payload)
  }

  const selectNavigationCard = (key: WarehouseNavigationCardKey): void => {
    setActiveCard(key)
    if (key === 'tasks') {
      setActiveTab('tasks')
      taskForm.resetFields()
      setTaskFilters({ summaryFilter: 'all', page: 1, pageSize })
      return
    }
    if (key === 'shortage') {
      setActiveTab('materials')
      materialForm.resetFields()
      materialForm.setFieldsValue({ status: 'shortage' })
      setMaterialFilters({ status: 'shortage', page: 1, pageSize })
      return
    }
    if (key === 'materials') {
      setActiveTab('materials')
      materialForm.resetFields()
      setMaterialFilters({ page: 1, pageSize })
      return
    }
    if (key === 'products') {
      setActiveTab('products')
      productForm.resetFields()
      setProductFilters({ page: 1, pageSize })
      return
    }
    setActiveTab('transactions')
    transactionForm.resetFields()
    setTransactionFilters({ page: 1, pageSize })
  }

  const viewTransactions = (objectId: string): void => {
    setActiveTab('transactions')
    setActiveCard('transactions')
    transactionForm.resetFields()
    setTransactionFilters({ objectId, page: 1, pageSize })
    setDrawerTarget(null)
  }

  const taskColumns: ColumnsType<WarehouseTask> = [
    { title: '合同编号', dataIndex: 'orderNo', key: 'orderNo', width: 165, fixed: 'left', align: 'center', render: (value: string | null, task) => <div className="warehouse-order-source">{value ? <ContractNumberLink contractNo={value} /> : <span>-</span>}{task.sourceLabel && <small>{task.sourceLabel}</small>}</div> },
    { title: '状态记录', dataIndex: 'operationType', key: 'operationType', width: 128, fixed: 'left', align: 'center', render: (type: WarehouseOperationType, task) => <WarehouseStatusCell type={type} updatedAt={task.updatedAt} onClick={() => setDrawerTarget({ kind: 'task', task })} /> },
    { title: '物料 / 产品', dataIndex: 'objectName', key: 'objectName', width: 210, align: 'center', ellipsis: true },
    { title: '申请数量', dataIndex: 'requestedQuantity', key: 'requestedQuantity', width: 100, align: 'center' },
    { title: '申请人', dataIndex: 'applicant', key: 'applicant', width: 120, align: 'center' },
    { title: '申请时间', dataIndex: 'appliedAt', key: 'appliedAt', width: 145, align: 'center', render: (value: string) => <span className="warehouse-date-cell">{value.slice(5)}</span> },
    { title: '操作', key: 'action', width: 132, fixed: 'right', align: 'center', render: (_, task) => <Space size={10}><Button type="link" size="small" onClick={() => approveTask(task)}>通过</Button><Button type="link" danger size="small" onClick={() => openRejectModal(task)}>驳回</Button></Space> },
  ]

  const materialColumns: ColumnsType<WarehouseMaterial> = [
    { title: '材料编码', dataIndex: 'code', key: 'code', width: 105, align: 'center' },
    { title: '材料名称', dataIndex: 'name', key: 'name', width: 180, align: 'center', render: (value: string) => <strong className="warehouse-primary-text">{value}</strong> },
    { title: '规格型号', dataIndex: 'specification', key: 'specification', width: 175, align: 'center' },
    { title: '单位', dataIndex: 'unit', key: 'unit', width: 75, align: 'center' },
    { title: '库存总量', dataIndex: 'totalQuantity', key: 'totalQuantity', width: 105, align: 'center' },
    { title: '可用数量', dataIndex: 'availableQuantity', key: 'availableQuantity', width: 105, align: 'center', render: (value: number) => <strong className={value <= 5 ? 'warehouse-stock-warning' : ''}>{value}</strong> },
    { title: '已占用数量', dataIndex: 'reservedQuantity', key: 'reservedQuantity', width: 112, align: 'center' },
    { title: '状态记录', dataIndex: 'status', key: 'statusRecord', width: 135, fixed: 'right', align: 'center', render: (status: InventoryStatus, material) => <WarehouseInventoryStatusCell status={status} updatedAt={material.updatedAt} onClick={() => setDrawerTarget({ kind: 'material', materialId: material.id })} /> },
  ]

  const productColumns: ColumnsType<WarehouseProduct> = [
    { title: '产品编码', dataIndex: 'code', key: 'code', width: 110, align: 'center' },
    { title: '产品名称', dataIndex: 'name', key: 'name', width: 210, align: 'center', render: (value: string) => <strong className="warehouse-primary-text">{value}</strong> },
    { title: '规格', dataIndex: 'specification', key: 'specification', width: 180, align: 'center' },
    { title: '库存总量', dataIndex: 'totalQuantity', key: 'totalQuantity', width: 110, align: 'center' },
    { title: '可发数量', dataIndex: 'availableQuantity', key: 'availableQuantity', width: 110, align: 'center' },
    { title: '已占用数量', dataIndex: 'reservedQuantity', key: 'reservedQuantity', width: 112, align: 'center' },
    { title: '状态记录', dataIndex: 'status', key: 'statusRecord', width: 135, fixed: 'right', align: 'center', render: (status: InventoryStatus, product) => <WarehouseInventoryStatusCell status={status} updatedAt={product.updatedAt} onClick={() => setDrawerTarget({ kind: 'product', productId: product.id })} /> },
  ]

  const transactionColumns: ColumnsType<WarehouseTransaction> = [
    { title: '流水号', dataIndex: 'transactionNo', key: 'transactionNo', width: 155, fixed: 'left', align: 'center' },
    { title: '类型', dataIndex: 'type', key: 'type', width: 145, align: 'center', render: (value: TransactionType, transaction) => <WarehouseStatusCell type={value} updatedAt={transaction.operatedAt} onClick={() => setDrawerTarget({ kind: 'transaction', transaction })} /> },
    { title: '对象', dataIndex: 'objectType', key: 'objectType', width: 80, align: 'center', render: (value: WarehouseTransaction['objectType']) => value === 'material' ? '原料' : '成品' },
    { title: '材料 / 产品', key: 'object', width: 210, align: 'center', render: (_, transaction) => <div className="warehouse-object-cell"><strong>{transaction.objectName}</strong><span>{transaction.objectCode} · {transaction.specification}</span></div> },
    { title: '数量变化', dataIndex: 'quantityChange', key: 'quantityChange', width: 105, align: 'center', render: (value: number) => <strong className={value >= 0 ? 'warehouse-quantity-in' : 'warehouse-quantity-out'}>{value > 0 ? '+' : ''}{value}</strong> },
    { title: '变化后库存', dataIndex: 'balanceAfter', key: 'balanceAfter', width: 110, align: 'center' },
    { title: '关联合同', dataIndex: 'orderNo', key: 'orderNo', width: 165, align: 'center', render: (value: string | null, transaction) => <div className="warehouse-order-source">{value ? <ContractNumberLink contractNo={value} /> : <span>-</span>}{transaction.sourceLabel && <small>{transaction.sourceLabel}</small>}</div> },
    { title: '关联业务单', dataIndex: 'businessNo', key: 'businessNo', width: 150, align: 'center', render: (value: string | null) => value || '-' },
    { title: '操作人', dataIndex: 'operator', key: 'operator', width: 120, fixed: 'right', align: 'center' },
  ]

  const activeData = activeTab === 'tasks' ? tasksQuery.data : activeTab === 'materials' ? materialsQuery.data : activeTab === 'products' ? productsQuery.data : transactionsQuery.data
  const tableTitle = activeTab === 'tasks' ? '待审批业务' : activeTab === 'materials' ? '原材料库存' : activeTab === 'products' ? '成品库存' : '出入库流水'
  const tableDescription = activeTab === 'tasks' ? '点击状态记录查看申请详情，审批操作仅保留通过与驳回' : activeTab === 'materials' ? '状态分为缺料、预警、充足，点击查看库存批次与出入库流水' : activeTab === 'products' ? '状态分为缺料、预警、充足，点击查看生产批次与出入库流水' : '点击类型记录查看本次变动详情及对应对象的出入库流水'

  const renderFilters = () => {
    if (activeTab === 'tasks') return <Form<TaskFilterValues> form={taskForm} className="warehouse-filter-form is-task" onFinish={(values) => { setActiveCard('tasks'); setTaskFilters({ keyword: values.keyword?.trim() || undefined, operationType: values.operationType, summaryFilter: 'all', page: 1, pageSize }) }}><Form.Item name="keyword"><Input allowClear prefix={<SearchOutlined />} placeholder="搜索合同编号 / 物料产品" /></Form.Item><Form.Item name="operationType"><Select allowClear placeholder="审批类型" options={Object.entries(warehouseOperationLabels).map(([value, label]) => ({ value, label }))} /></Form.Item><div className="warehouse-filter-actions"><Button type="primary" htmlType="submit" icon={<SearchOutlined />}>查询</Button><Button onClick={() => { taskForm.resetFields(); setActiveCard('tasks'); setTaskFilters({ summaryFilter: 'all', page: 1, pageSize }) }}>重置</Button></div></Form>
    if (activeTab === 'materials') return <Form<MaterialFilterValues> form={materialForm} className="warehouse-filter-form" onFinish={(values) => { const isShortage = values.status === 'shortage' && !values.keyword && !values.category; setActiveCard(isShortage ? 'shortage' : 'materials'); setMaterialFilters({ keyword: values.keyword?.trim() || undefined, status: values.status, category: values.category, page: 1, pageSize }) }}><Form.Item name="keyword"><Input allowClear prefix={<SearchOutlined />} placeholder="搜索材料名称 / 编码 / 规格" /></Form.Item><Form.Item name="status"><Select allowClear placeholder="库存状态" options={Object.entries(warehouseInventoryStatusLabels).map(([value, label]) => ({ value, label }))} /></Form.Item><Form.Item name="category"><Select allowClear placeholder="材料类型" options={['板材', '标准件', '电气件', '线材', '型材'].map((value) => ({ value, label: value }))} /></Form.Item><div className="warehouse-filter-actions"><Button type="primary" htmlType="submit" icon={<SearchOutlined />}>查询</Button><Button onClick={() => { materialForm.resetFields(); setActiveCard('materials'); setMaterialFilters({ page: 1, pageSize }) }}>重置</Button></div></Form>
    if (activeTab === 'products') return <Form<ProductFilterValues> form={productForm} className="warehouse-filter-form is-product" onFinish={(values) => { setActiveCard('products'); setProductFilters({ keyword: values.keyword?.trim() || undefined, status: values.status, page: 1, pageSize }) }}><Form.Item name="keyword"><Input allowClear prefix={<SearchOutlined />} placeholder="搜索产品名称 / 编码 / 规格" /></Form.Item><Form.Item name="status"><Select allowClear placeholder="库存状态" options={Object.entries(warehouseInventoryStatusLabels).map(([value, label]) => ({ value, label }))} /></Form.Item><div className="warehouse-filter-actions"><Button type="primary" htmlType="submit" icon={<SearchOutlined />}>查询</Button><Button onClick={() => { productForm.resetFields(); setActiveCard('products'); setProductFilters({ page: 1, pageSize }) }}>重置</Button></div></Form>
    return <Form<TransactionFilterValues> form={transactionForm} className="warehouse-filter-form is-transactions" onFinish={(values) => { setActiveCard('transactions'); setTransactionFilters({ keyword: values.keyword?.trim() || undefined, orderNo: values.orderNo?.trim() || undefined, type: values.type, startDate: values.dateRange?.[0]?.format('YYYY-MM-DD'), endDate: values.dateRange?.[1]?.format('YYYY-MM-DD'), page: 1, pageSize }) }}><Form.Item name="keyword"><Input allowClear prefix={<SearchOutlined />} placeholder="搜索材料 / 产品" /></Form.Item><Form.Item name="orderNo"><Input allowClear placeholder="合同编号" /></Form.Item><Form.Item name="type"><Select allowClear placeholder="出入库类型" options={Object.entries(warehouseOperationLabels).map(([value, label]) => ({ value, label }))} /></Form.Item><Form.Item name="dateRange"><DatePicker.RangePicker placeholder={['开始日期', '结束日期']} /></Form.Item><div className="warehouse-filter-actions"><Button type="primary" htmlType="submit" icon={<SearchOutlined />}>查询</Button><Button onClick={() => { transactionForm.resetFields(); setActiveCard('transactions'); setTransactionFilters({ page: 1, pageSize }) }}>重置</Button></div></Form>
  }

  const tablePagination = (current: number, total: number, onChange: (page: number) => void) => ({ current, pageSize, total, showSizeChanger: false, hideOnSinglePage: true, showTotal: (count: number) => `共 ${count} 条记录`, onChange })

  const renderTable = () => {
    if (activeTab === 'tasks') return <Table rowKey="id" tableLayout="fixed" columns={taskColumns} dataSource={tasksQuery.data?.items ?? []} loading={tasksQuery.isLoading} scroll={{ x: 960 }} className="warehouse-data-table" locale={{ emptyText: '暂无待审批业务' }} pagination={tablePagination(taskFilters.page, tasksQuery.data?.total ?? 0, (page) => setTaskFilters((current) => ({ ...current, page })))} />
    if (activeTab === 'materials') return <Table rowKey="id" tableLayout="fixed" columns={materialColumns} dataSource={materialsQuery.data?.items ?? []} loading={materialsQuery.isLoading} scroll={{ x: 1000 }} className="warehouse-data-table" locale={{ emptyText: '暂无符合条件的原材料库存' }} pagination={tablePagination(materialFilters.page, materialsQuery.data?.total ?? 0, (page) => setMaterialFilters((current) => ({ ...current, page })))} />
    if (activeTab === 'products') return <Table rowKey="id" tableLayout="fixed" columns={productColumns} dataSource={productsQuery.data?.items ?? []} loading={productsQuery.isLoading} scroll={{ x: 970 }} className="warehouse-data-table" locale={{ emptyText: '暂无符合条件的成品库存' }} pagination={tablePagination(productFilters.page, productsQuery.data?.total ?? 0, (page) => setProductFilters((current) => ({ ...current, page })))} />
    return <Table rowKey="id" tableLayout="fixed" columns={transactionColumns} dataSource={transactionsQuery.data?.items ?? []} loading={transactionsQuery.isLoading} scroll={{ x: 1350 }} className="warehouse-data-table" locale={{ emptyText: '暂无符合条件的库存流水' }} pagination={tablePagination(transactionFilters.page, transactionsQuery.data?.total ?? 0, (page) => setTransactionFilters((current) => ({ ...current, page })))} />
  }

  const adjustmentQuantity = Form.useWatch('quantity', inventoryActionForm) ?? 0
  const inventoryActionLoading = materialInboundMutation.isPending || adjustmentMutation.isPending

  return (
    <div className="warehouse-page">
      <div className="warehouse-page-heading"><div><Typography.Title level={3}>仓库管理</Typography.Title><Typography.Paragraph>统一管理原材料、成品库存及出入库业务</Typography.Paragraph></div></div>

      <div className="warehouse-stat-grid">
        {navigationCards.map((card) => (
          <Card key={card.key} variant="borderless" className={`warehouse-stat-card stat-${card.key} ${activeCard === card.key ? 'is-active' : ''}`} onClick={() => selectNavigationCard(card.key)}>
            <span className="warehouse-stat-icon">{card.icon}</span>
            <Statistic title={card.label} value={summaryQuery.data?.[card.valueKey] ?? 0} loading={summaryQuery.isLoading} />
          </Card>
        ))}
      </div>
      <Card className="warehouse-filter-card" variant="borderless">{renderFilters()}</Card>
      <Card className="warehouse-table-card" variant="borderless">
        <div className="warehouse-table-heading"><div><Typography.Title level={4}>{tableTitle}</Typography.Title><Typography.Text type="secondary">{tableDescription}</Typography.Text></div><div className="warehouse-table-count"><FileSearchOutlined /> 共 {activeData?.total ?? 0} 条记录</div></div>
        {renderTable()}
      </Card>

      <WarehouseManagementDrawer
        target={drawerTarget}
        materialApplications={materialApplicationsQuery.data ?? []}
        inboundApplications={inboundApplicationsQuery.data ?? []}
        onClose={() => setDrawerTarget(null)}
        onMaterialInbound={(material) => openInventoryAction({ kind: 'materialInbound', material })}
        onAdjustInventory={(objectType, object) => openInventoryAction({ kind: 'adjust', objectType, object })}
        onViewTransactions={viewTransactions}
      />

      <Modal open={Boolean(rejectTask)} title="填写驳回原因" okText="确认驳回" cancelText="取消" okButtonProps={{ danger: true }} confirmLoading={rejectMutation.isPending} onCancel={() => { setRejectTask(null); rejectForm.resetFields() }} onOk={() => rejectForm.submit()} destroyOnHidden>
        <Form<RejectFormValues> form={rejectForm} layout="vertical" onFinish={(values) => rejectTask && rejectMutation.mutate({ taskId: rejectTask.id, reason: values.reason.trim() })}>
          <Form.Item name="reason" label="驳回原因" rules={[{ required: true, whitespace: true, message: '请填写驳回原因' }]}><Input.TextArea rows={4} placeholder="请输入具体驳回原因，不填写无法驳回" /></Form.Item>
        </Form>
      </Modal>

      <Modal open={Boolean(inventoryAction)} title={inventoryAction?.kind === 'materialInbound' ? '材料入库' : '库存调整'} width={600} okText="确认" cancelText="取消" confirmLoading={inventoryActionLoading} onCancel={() => setInventoryAction(null)} onOk={() => inventoryActionForm.submit()} destroyOnHidden>
        <Form<InventoryActionValues> form={inventoryActionForm} layout="vertical" onFinish={submitInventoryAction}>
          {inventoryAction?.kind === 'materialInbound' ? <><div className="warehouse-modal-grid"><Form.Item name="quantity" label="入库数量" rules={[{ required: true }]}><Space.Compact block><InputNumber min={1} precision={0} style={{ flex: 1 }} /><Button disabled>{inventoryAction.material.unit}</Button></Space.Compact></Form.Item><Form.Item name="batchNo" label="入库批次" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="location" label="库位" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="operatedAt" label="入库时间" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="operator" label="操作人" rules={[{ required: true }]}><Input /></Form.Item></div><Form.Item name="remark" label="备注"><Input.TextArea rows={3} /></Form.Item></> : inventoryAction?.kind === 'adjust' ? <><div className="warehouse-adjust-preview">当前库存：{inventoryAction.object.totalQuantity}　调整：{adjustmentQuantity > 0 ? '+' : ''}{adjustmentQuantity}　调整后：{inventoryAction.object.totalQuantity + adjustmentQuantity}</div><div className="warehouse-modal-grid"><Form.Item name="adjustmentType" label="调整类型" rules={[{ required: true }]}><Select options={Object.entries(adjustmentTypeLabels).map(([value, label]) => ({ value, label }))} /></Form.Item><Form.Item name="quantity" label="调整数量" rules={[{ required: true }]}><InputNumber precision={0} style={{ width: '100%' }} /></Form.Item><Form.Item name="operator" label="操作人" rules={[{ required: true }]}><Input /></Form.Item><Form.Item name="operatedAt" label="时间" rules={[{ required: true }]}><Input /></Form.Item></div><Form.Item name="reason" label="调整原因" rules={[{ required: true, whitespace: true }]}><Input.TextArea rows={2} /></Form.Item><Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item></> : null}
        </Form>
      </Modal>
    </div>
  )
}

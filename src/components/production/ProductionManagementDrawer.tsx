import {
  DownloadOutlined,
  EyeOutlined,
  ExclamationCircleOutlined,
  InboxOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  ToolOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  App,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Progress,
  Select,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tag,
  Timeline,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useState } from 'react'
import {
  completeProductionBatch,
  createInboundApplication,
  createMaterialApplication,
  createProductionBatch,
  createProductionException,
  createReworkRecord,
  getInboundApplications,
  getMaterialApplications,
  getProductionExceptions,
  getProductionOrderDetail,
  getProductionRecords,
  getReworkRecords,
  pauseProductionBatch,
  recordProductionBatch,
  resumeProductionBatch,
  startProductionBatch,
} from '../../api/production'
import {
  getTechnicalDrawings,
  getTechnicalMaterials,
  getTechnicalPreparationDetail,
} from '../../api/technicalPreparations'
import { ContractNumberLink } from '../contracts/ContractDetailDrawer'
import type {
  InboundApplication,
  InboundApplicationPayload,
  MaterialApplication,
  MaterialApplicationPayload,
  MaterialUsageSummary,
  ProductionBatch,
  ProductionBatchPayload,
  ProductionExceptionHandling,
  ProductionExceptionPayload,
  ProductionExceptionRecord,
  ProductionOrderListItem,
  ProductionRecordPayload,
  ReworkPayload,
  ReworkRecord,
} from '../../types/production'
import type { TechnicalDrawing, TechnicalMaterial } from '../../types/technicalPreparation'
import { getAuthUser } from '../../utils/auth'
import { getErrorMessage } from '../../utils/error'
import { ProductionOverallStatus } from './ProductionOverallStatus'
import { ProductionStatusCell } from './ProductionStatusCell'
import './ProductionManagementDrawer.css'

export type ProductionDrawerSection =
  | 'overview'
  | 'flow'
  | 'technical'
  | 'material'
  | 'production'
  | 'exception'
  | 'inbound'

interface ProductionManagementDrawerProps {
  open: boolean
  order: ProductionOrderListItem | null
  section: ProductionDrawerSection
  onClose: () => void
  onSectionChange: (section: ProductionDrawerSection) => void
}

interface ProductionActionVariables {
  batchId: string
  action: 'start' | 'record' | 'complete' | 'pause' | 'resume'
  payload?: ProductionRecordPayload
}

type MaterialApplicationFormValues = Omit<MaterialApplicationPayload, 'applicant'>
type ProductionBatchFormValues = Omit<ProductionBatchPayload, 'owner'>
type InboundApplicationFormValues = Omit<InboundApplicationPayload, 'applicant'>
type ProductionExceptionFormValues = Omit<ProductionExceptionPayload, 'owner'>

type ProductionModal =
  | 'material'
  | 'batch'
  | 'record'
  | 'exception'
  | 'rework'
  | 'inbound'
  | null

const drawerTitles: Record<ProductionDrawerSection, string> = {
  overview: '生产详情',
  flow: '状态流水',
  technical: '技术资料',
  material: '领料记录',
  production: '生产记录',
  exception: '异常与返工',
  inbound: '入库申请',
}

const materialStatusMeta: Record<MaterialApplication['status'], { color: string; label: string }> = {
  pending: { color: 'gold', label: '待审批' },
  approved: { color: 'blue', label: '待出库' },
  rejected: { color: 'red', label: '已驳回' },
  dispatched: { color: 'cyan', label: '待领取' },
  received: { color: 'green', label: '已出库 / 已领取' },
  shortage: { color: 'red', label: '原料不足' },
}

const materialUsageStatusMeta: Record<MaterialUsageSummary['status'], { color: string; label: string }> = {
  pending: { color: 'default', label: '未申请' },
  partial: { color: 'gold', label: '部分完成' },
  completed: { color: 'green', label: '已领齐' },
  shortage: { color: 'red', label: '原料不足' },
}

const batchStatusMeta: Record<ProductionBatch['status'], { color: string; label: string }> = {
  pending: { color: 'default', label: '待生产' },
  producing: { color: 'gold', label: '生产中' },
  completed: { color: 'green', label: '已完成' },
  paused: { color: 'red', label: '已暂停' },
}

const inboundStatusMeta: Record<InboundApplication['status'], { color: string; label: string }> = {
  pending: { color: 'gold', label: '待处理' },
  confirmed: { color: 'green', label: '已确认' },
  rejected: { color: 'red', label: '已驳回' },
}

const exceptionStatusMeta: Record<ProductionExceptionRecord['status'], { color: string; label: string }> = {
  pending: { color: 'default', label: '待处理' },
  processing: { color: 'gold', label: '处理中' },
  completed: { color: 'green', label: '已完成' },
}

const handlingLabels: Record<ProductionExceptionHandling, string> = {
  continue: '继续生产',
  pause: '暂停生产',
  rework: '返工',
  scrap: '报废',
  other: '其他',
}

const reworkStatusMeta: Record<ReworkRecord['status'], { color: string; label: string }> = {
  pending: { color: 'default', label: '待返工' },
  producing: { color: 'gold', label: '返工中' },
  completed: { color: 'green', label: '已完成' },
  paused: { color: 'red', label: '已暂停' },
}

type ProductionFlowStage = 'technical' | 'material' | 'production' | 'exception' | 'rework' | 'inbound'

interface ProductionFlowItem {
  id: string
  time: string
  stage: ProductionFlowStage
  title: string
  description: string
  operator: string
}

const flowStageMeta: Record<ProductionFlowStage, { label: string; color: string }> = {
  technical: { label: '技术准备', color: 'green' },
  material: { label: '领料', color: 'blue' },
  production: { label: '生产', color: 'gold' },
  exception: { label: '异常', color: 'red' },
  rework: { label: '返工', color: 'volcano' },
  inbound: { label: '入库申请', color: 'cyan' },
}

const formatTime = (value: string | null): string => value ? value.slice(5) : '-'
const modalZIndex = 1200
const getPopupContainer = (triggerNode: HTMLElement): HTMLElement =>
  triggerNode.parentElement ?? triggerNode

const getTechnicalStatusText = (status: ProductionOrderListItem['technicalStatus']): string =>
  status === 'reconfirm' ? '待重新确认' : '已确认'

export const ProductionManagementDrawer = ({
  open,
  order,
  section,
  onClose,
  onSectionChange,
}: ProductionManagementDrawerProps) => {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const orderId = order?.id ?? ''
  const isFlowSection = section === 'flow'
  const currentUserName = getAuthUser()?.name ?? '系统管理员'
  const [activeModal, setActiveModal] = useState<ProductionModal>(null)
  const [selectedBatch, setSelectedBatch] = useState<ProductionBatch | null>(null)
  const [previewDrawing, setPreviewDrawing] = useState<TechnicalDrawing | null>(null)
  const [materialForm] = Form.useForm<MaterialApplicationFormValues>()
  const [batchForm] = Form.useForm<ProductionBatchFormValues>()
  const [recordForm] = Form.useForm<ProductionRecordPayload>()
  const [exceptionForm] = Form.useForm<ProductionExceptionFormValues>()
  const [reworkForm] = Form.useForm<ReworkPayload>()
  const [inboundForm] = Form.useForm<InboundApplicationFormValues>()
  const selectedMaterialId = Form.useWatch('materialId', materialForm)
  const selectedInboundBatchId = Form.useWatch('batchId', inboundForm)
  const selectedExceptionBatchId = Form.useWatch('batchId', exceptionForm)

  const detailQuery = useQuery({
    queryKey: ['production-order-detail', orderId],
    queryFn: () => getProductionOrderDetail(orderId),
    enabled: open && Boolean(orderId),
  })
  const technicalDetailQuery = useQuery({
    queryKey: ['production-technical-detail', orderId],
    queryFn: () => getTechnicalPreparationDetail(orderId),
    enabled: open && Boolean(orderId) && (section === 'technical' || isFlowSection),
  })
  const technicalMaterialsQuery = useQuery({
    queryKey: ['production-technical-materials', orderId],
    queryFn: () => getTechnicalMaterials(orderId),
    enabled: open && Boolean(orderId) && section === 'technical',
  })
  const technicalDrawingsQuery = useQuery({
    queryKey: ['production-technical-drawings', orderId],
    queryFn: () => getTechnicalDrawings(orderId),
    enabled: open && Boolean(orderId) && section === 'technical',
  })
  const materialQuery = useQuery({
    queryKey: ['production-material-records', orderId],
    queryFn: () => getMaterialApplications(orderId),
    enabled: open && Boolean(orderId) && (section === 'material' || isFlowSection),
  })
  const productionQuery = useQuery({
    queryKey: ['production-batch-records', orderId],
    queryFn: () => getProductionRecords(orderId),
    enabled: open && Boolean(orderId) && (['production', 'exception', 'inbound'].includes(section) || isFlowSection),
  })
  const exceptionsQuery = useQuery({
    queryKey: ['production-exceptions', orderId],
    queryFn: () => getProductionExceptions(orderId),
    enabled: open && Boolean(orderId) && (section === 'exception' || isFlowSection),
  })
  const reworksQuery = useQuery({
    queryKey: ['production-reworks', orderId],
    queryFn: () => getReworkRecords(orderId),
    enabled: open && Boolean(orderId) && (section === 'exception' || isFlowSection),
  })
  const inboundQuery = useQuery({
    queryKey: ['production-inbound-applications', orderId],
    queryFn: () => getInboundApplications(orderId),
    enabled: open && Boolean(orderId) && (section === 'inbound' || isFlowSection),
  })

  useEffect(() => {
    if (!open) {
      setActiveModal(null)
      setSelectedBatch(null)
      setPreviewDrawing(null)
    }
  }, [open])

  useEffect(() => {
    const failed = detailQuery.isError
      || ((section === 'technical' || isFlowSection) && technicalDetailQuery.isError)
      || (section === 'technical' && (technicalMaterialsQuery.isError || technicalDrawingsQuery.isError))
      || ((section === 'material' || isFlowSection) && materialQuery.isError)
      || ((['production', 'exception', 'inbound'].includes(section) || isFlowSection) && productionQuery.isError)
      || ((section === 'exception' || isFlowSection) && (exceptionsQuery.isError || reworksQuery.isError))
      || ((section === 'inbound' || isFlowSection) && inboundQuery.isError)

    if (failed) {
      message.error('生产详情加载失败，请稍后重试')
    }
  }, [
    detailQuery.isError,
    exceptionsQuery.isError,
    inboundQuery.isError,
    materialQuery.isError,
    message,
    productionQuery.isError,
    reworksQuery.isError,
    section,
    technicalDetailQuery.isError,
    technicalDrawingsQuery.isError,
    technicalMaterialsQuery.isError,
    isFlowSection,
  ])

  const refreshProductionData = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['production-orders'] }),
      queryClient.invalidateQueries({ queryKey: ['production-order-detail', orderId] }),
      queryClient.invalidateQueries({ queryKey: ['production-material-records', orderId] }),
      queryClient.invalidateQueries({ queryKey: ['production-batch-records', orderId] }),
      queryClient.invalidateQueries({ queryKey: ['production-exceptions', orderId] }),
      queryClient.invalidateQueries({ queryKey: ['production-reworks', orderId] }),
      queryClient.invalidateQueries({ queryKey: ['production-inbound-applications', orderId] }),
    ])
  }

  const materialCreateMutation = useMutation({
    mutationFn: (payload: MaterialApplicationPayload) => createMaterialApplication(orderId, payload),
    onSuccess: async () => {
      message.success('领料申请已提交，等待仓库审批')
      setActiveModal(null)
      materialForm.resetFields()
      await refreshProductionData()
    },
    onError: (error) => message.error(getErrorMessage(error, '领料申请失败')),
  })

  const batchCreateMutation = useMutation({
    mutationFn: (payload: ProductionBatchPayload) => createProductionBatch(orderId, payload),
    onSuccess: async () => {
      message.success('生产批次已创建')
      setActiveModal(null)
      batchForm.resetFields()
      await refreshProductionData()
    },
    onError: (error) => message.error(getErrorMessage(error, '生产批次创建失败')),
  })

  const productionActionMutation = useMutation({
    mutationFn: ({ batchId, action, payload }: ProductionActionVariables) => {
      if (action === 'start') return startProductionBatch(batchId)
      if (action === 'record') return recordProductionBatch(batchId, payload ?? { completedQuantity: 0 })
      if (action === 'complete') return completeProductionBatch(batchId)
      if (action === 'pause') return pauseProductionBatch(batchId)
      return resumeProductionBatch(batchId)
    },
    onSuccess: async (_, variables) => {
      const actionLabels: Record<ProductionActionVariables['action'], string> = {
        start: '生产已开始', record: '生产数量已登记', complete: '批次已完成', pause: '生产已暂停', resume: '生产已继续',
      }
      message.success(actionLabels[variables.action])
      setActiveModal(null)
      setSelectedBatch(null)
      recordForm.resetFields()
      await refreshProductionData()
    },
    onError: (error) => message.error(getErrorMessage(error, '生产操作失败')),
  })

  const exceptionMutation = useMutation({
    mutationFn: (payload: ProductionExceptionPayload) => createProductionException(orderId, payload),
    onSuccess: async () => {
      message.success('生产异常已记录')
      setActiveModal(null)
      exceptionForm.resetFields()
      await refreshProductionData()
    },
    onError: (error) => message.error(getErrorMessage(error, '异常记录失败')),
  })

  const reworkMutation = useMutation({
    mutationFn: (payload: ReworkPayload) => createReworkRecord(orderId, payload),
    onSuccess: async () => {
      message.success('返工任务已创建')
      setActiveModal(null)
      reworkForm.resetFields()
      await refreshProductionData()
    },
    onError: (error) => message.error(getErrorMessage(error, '返工任务创建失败')),
  })

  const inboundMutation = useMutation({
    mutationFn: (payload: InboundApplicationPayload) => createInboundApplication(orderId, payload),
    onSuccess: async () => {
      message.success('入库申请已提交')
      setActiveModal(null)
      inboundForm.resetFields()
      await refreshProductionData()
    },
    onError: (error) => message.error(getErrorMessage(error, '入库申请失败')),
  })

  const openModal = (modal: Exclude<ProductionModal, null>, batch?: ProductionBatch): void => {
    setSelectedBatch(batch ?? null)
    setActiveModal(modal)
    const owner = detailQuery.data?.owner ?? order?.owner ?? '生产负责人'

    if (modal === 'material') {
      materialForm.resetFields()
      const availableMaterials = (materialQuery.data?.materials ?? [])
        .filter((material) => material.unappliedQuantity > 0)
      materialForm.setFieldsValue({
        materialId: availableMaterials.length === 1 ? availableMaterials[0].materialId : undefined,
        remark: '',
      })
    } else if (modal === 'batch') {
      batchForm.resetFields()
      batchForm.setFieldsValue({ remark: '' })
    } else if (modal === 'record' && batch) {
      recordForm.setFieldsValue({ completedQuantity: batch.completedQuantity })
    } else if (modal === 'exception') {
      exceptionForm.resetFields()
      exceptionForm.setFieldsValue({ batchId: batch?.id, handling: 'pause' })
    } else if (modal === 'rework') {
      reworkForm.resetFields()
      reworkForm.setFieldsValue({ sourceBatchId: batch?.id, owner })
    } else if (modal === 'inbound') {
      inboundForm.resetFields()
      inboundForm.setFieldsValue({ batchId: batch?.id, remark: '' })
    }
  }

  const productionBatchOptions = (productionQuery.data?.records ?? []).map((batch) => ({
    value: batch.id,
    label: batch.batchNo,
  }))

  const completedBatchOptions = (productionQuery.data?.records ?? [])
    .filter((batch) => {
      const appliedQuantity = (inboundQuery.data?.records ?? [])
        .filter((record) => record.batchId === batch.id && record.status !== 'rejected')
        .reduce((total, record) => total + record.quantity, 0)
      return batch.completedQuantity > appliedQuantity
    })
    .map((batch) => ({
      value: batch.id,
      label: batch.batchNo,
    }))

  const selectedMaterial = materialQuery.data?.materials
    .find((material) => material.materialId === selectedMaterialId)

  const selectedInboundBatch = productionQuery.data?.records
    .find((batch) => batch.id === selectedInboundBatchId)
  const selectedInboundAppliedQuantity = (inboundQuery.data?.records ?? [])
    .filter((record) => record.batchId === selectedInboundBatchId && record.status !== 'rejected')
    .reduce((total, record) => total + record.quantity, 0)
  const selectedInboundAvailableQuantity = selectedInboundBatch
    ? Math.max(0, selectedInboundBatch.completedQuantity - selectedInboundAppliedQuantity)
    : 0
  const selectedExceptionBatch = productionQuery.data?.records
    .find((batch) => batch.id === selectedExceptionBatchId)

  const downloadDrawing = (drawing: TechnicalDrawing): void => {
    const content = [
      `图纸名称：${drawing.name}`,
      `上传时间：${drawing.uploadedAt}`,
      `上传人：${drawing.uploader}`,
      '当前为前端 Mock 图纸文件。',
    ].join('\n')
    const url = URL.createObjectURL(new Blob([content], { type: 'application/octet-stream' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = drawing.name
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    message.success(`${drawing.name} 已开始下载`)
  }

  const materialUsageColumns: ColumnsType<MaterialUsageSummary> = [
    {
      title: '原材料',
      key: 'material',
      width: 190,
      render: (_, material) => (
        <div className="production-material-name">
          <strong>{material.materialName}</strong>
          <span>{material.materialSpecification}</span>
        </div>
      ),
    },
    { title: '单位', dataIndex: 'materialUnit', key: 'materialUnit', width: 58, align: 'center' },
    { title: '需求数量', dataIndex: 'requiredQuantity', key: 'requiredQuantity', width: 80, align: 'center' },
    { title: '已申请', dataIndex: 'appliedQuantity', key: 'appliedQuantity', width: 72, align: 'center' },
    { title: '已领取', dataIndex: 'receivedQuantity', key: 'receivedQuantity', width: 72, align: 'center' },
    { title: '待申请', dataIndex: 'unappliedQuantity', key: 'unappliedQuantity', width: 72, align: 'center' },
    { title: '待领取', dataIndex: 'remainingQuantity', key: 'remainingQuantity', width: 72, align: 'center' },
    {
      title: '状态',
      key: 'status',
      width: 86,
      align: 'center',
      render: (_, material) => (
        <Tag color={materialUsageStatusMeta[material.status].color}>
          {materialUsageStatusMeta[material.status].label}
        </Tag>
      ),
    },
  ]

  const technicalMaterialColumns: ColumnsType<TechnicalMaterial> = [
    { title: '材料名称', dataIndex: 'name', key: 'name', width: 130 },
    { title: '规格型号', dataIndex: 'specification', key: 'specification', width: 160 },
    { title: '单位', dataIndex: 'unit', key: 'unit', width: 60, align: 'center' },
    { title: '需求数量', dataIndex: 'requiredQuantity', key: 'requiredQuantity', width: 82, align: 'center' },
  ]

  const technicalDrawingColumns: ColumnsType<TechnicalDrawing> = [
    {
      title: '图纸名称',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      render: (name: string, drawing) => (
        <button type="button" className="production-drawing-link" onClick={() => setPreviewDrawing(drawing)}>{name}</button>
      ),
    },
    { title: '上传时间', dataIndex: 'uploadedAt', key: 'uploadedAt', width: 136, align: 'center' },
    { title: '上传人', dataIndex: 'uploader', key: 'uploader', width: 86, align: 'center' },
    {
      title: '操作',
      key: 'action',
      width: 136,
      fixed: 'right',
      align: 'center',
      render: (_, drawing) => (
        <Space size={2}>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => setPreviewDrawing(drawing)}>查看</Button>
          <Button type="link" size="small" icon={<DownloadOutlined />} onClick={() => downloadDrawing(drawing)}>下载</Button>
        </Space>
      ),
    },
  ]

  const detail = detailQuery.data
  const isTechnicalLoading = technicalDetailQuery.isLoading
    || technicalMaterialsQuery.isLoading
    || technicalDrawingsQuery.isLoading
  const isSectionLoading = detailQuery.isLoading
    || (section === 'technical' && isTechnicalLoading)
    || ((section === 'material' || isFlowSection) && materialQuery.isLoading)
    || ((['production', 'exception', 'inbound'].includes(section) || isFlowSection) && productionQuery.isLoading)
    || ((section === 'exception' || isFlowSection) && (exceptionsQuery.isLoading || reworksQuery.isLoading))
    || ((section === 'inbound' || isFlowSection) && inboundQuery.isLoading)
    || (isFlowSection && technicalDetailQuery.isLoading)

  const flowItems: ProductionFlowItem[] = []

  technicalDetailQuery.data?.activities.forEach((activity) => {
    flowItems.push({
      id: `technical-${activity.id}`,
      time: activity.time,
      stage: 'technical',
      title: activity.content,
      description: `当前技术状态：${getTechnicalStatusText(detail?.technicalStatus ?? 'confirmed')}`,
      operator: activity.operator,
    })
  })

  materialQuery.data?.records.forEach((record) => {
    flowItems.push({
      id: `material-request-${record.id}`,
      time: record.requestTime,
      stage: record.status === 'shortage' ? 'exception' : 'material',
      title: record.status === 'shortage' ? '原材料不足' : `提交第 ${record.sequence} 次领料申请`,
      description: `${record.materialName} · ${record.requestedQuantity} ${record.materialUnit}${record.remark ? ` · ${record.remark}` : ''}`,
      operator: record.applicant,
    })
    if (record.dispatchTime) {
      flowItems.push({
        id: `material-dispatch-${record.id}`,
        time: record.dispatchTime,
        stage: 'material',
        title: '仓库完成原材料出库',
        description: `${record.materialName} · ${record.requestedQuantity} ${record.materialUnit}`,
        operator: record.operator ?? '仓库',
      })
    }
    if (record.receivedAt) {
      flowItems.push({
        id: `material-received-${record.id}`,
        time: record.receivedAt,
        stage: 'material',
        title: '生产领取原材料',
        description: `${record.materialName} · 实际领取 ${record.receivedQuantity} ${record.materialUnit}`,
        operator: record.operator ?? record.applicant,
      })
    }
  })

  productionQuery.data?.records.forEach((batch) => {
    if (batch.startedAt) {
      flowItems.push({
        id: `production-start-${batch.id}`,
        time: batch.startedAt,
        stage: 'production',
        title: `批次 ${batch.batchNo} 开始生产`,
        description: `计划数量 ${batch.quantity}${batch.remark ? ` · ${batch.remark}` : ''}`,
        operator: batch.owner,
      })
    }
    if (batch.completedAt) {
      flowItems.push({
        id: `production-complete-${batch.id}`,
        time: batch.completedAt,
        stage: 'production',
        title: `批次 ${batch.batchNo} 生产完成`,
        description: `完成数量 ${batch.completedQuantity} / ${batch.quantity}`,
        operator: batch.owner,
      })
    }
  })

  exceptionsQuery.data?.forEach((record) => {
    flowItems.push({
      id: `exception-${record.id}`,
      time: record.occurredAt,
      stage: 'exception',
      title: `发生${record.type}`,
      description: `关联批次 ${record.batchNo} · 数量 ${record.quantity} · ${record.description}`,
      operator: record.owner,
    })
    if (record.completedAt) {
      flowItems.push({
        id: `exception-complete-${record.id}`,
        time: record.completedAt,
        stage: 'exception',
        title: `${record.type}处理完成`,
        description: `处理方式：${handlingLabels[record.handling]}`,
        operator: record.owner,
      })
    }
  })

  reworksQuery.data?.forEach((record) => {
    if (record.startedAt) {
      flowItems.push({
        id: `rework-start-${record.id}`,
        time: record.startedAt,
        stage: 'rework',
        title: `返工任务 ${record.reworkNo} 开始`,
        description: `原批次 ${record.sourceBatchNo} · 数量 ${record.quantity} · ${record.reason}`,
        operator: record.owner,
      })
    }
    if (record.completedAt) {
      flowItems.push({
        id: `rework-complete-${record.id}`,
        time: record.completedAt,
        stage: 'rework',
        title: `返工任务 ${record.reworkNo} 完成`,
        description: `完成数量 ${record.quantity}`,
        operator: record.owner,
      })
    }
  })

  inboundQuery.data?.records.forEach((record) => {
    flowItems.push({
      id: `inbound-${record.id}`,
      time: record.appliedAt,
      stage: 'inbound',
      title: `提交成品入库申请 ${record.applicationNo}`,
      description: `生产批次 ${record.batchNo} · 申请数量 ${record.quantity} · ${inboundStatusMeta[record.status].label}`,
      operator: record.applicant,
    })
  })

  flowItems.sort((first, second) => second.time.localeCompare(first.time))

  const overviewContent = detail ? (
    <div className="production-drawer-content">
      {detail.technicalStatus === 'reconfirm' && (
        <Alert
          showIcon
          type="warning"
          message="等待技术重新确认，当前生产已暂停"
          description="已发生的领料、生产、异常和入库申请记录均会保留，技术产生新版本后可继续生产。"
        />
      )}
      <Card className="production-drawer-card production-overview-card" variant="borderless">
        <div className="production-overview-heading">
          <div>
            <Typography.Text type="secondary">当前生产状态</Typography.Text>
            <ProductionStatusCell kind="production" status={detail.production.status} updatedAt={detail.production.updatedAt} compact />
          </div>
          <Tag color={detail.technicalStatus === 'confirmed' ? 'green' : 'red'}>
            技术 · {getTechnicalStatusText(detail.technicalStatus)}
          </Tag>
        </div>
        <Descriptions column={3} size="small" colon={false}>
          <Descriptions.Item label="客户">{detail.customerName}</Descriptions.Item>
          <Descriptions.Item label="产品">{detail.productName}</Descriptions.Item>
          <Descriptions.Item label="合同数量">{detail.contractQuantity}</Descriptions.Item>
          <Descriptions.Item label="执行数量">{detail.executionQuantity}</Descriptions.Item>
          <Descriptions.Item label="已生产">{detail.producedQuantity}</Descriptions.Item>
        </Descriptions>
      </Card>
      <div className="production-overview-grid">
        <button type="button" className="production-overview-entry" onClick={() => onSectionChange('material')}>
          <ToolOutlined />
          <span><strong>领料</strong><small>{detail.permissions.canApplyMaterial ? '可申请与处理' : '只读'}</small></span>
          <ProductionStatusCell kind="material" status={detail.material.status} updatedAt={detail.material.updatedAt} compact />
        </button>
        <button type="button" className="production-overview-entry" onClick={() => onSectionChange('production')}>
          <PlayCircleOutlined />
          <span><strong>生产执行</strong><small>{detail.producingQuantity} 件生产中</small></span>
          <ProductionStatusCell kind="production" status={detail.production.status} updatedAt={detail.production.updatedAt} compact />
        </button>
        <button type="button" className="production-overview-entry" onClick={() => onSectionChange('exception')}>
          <WarningOutlined />
          <span><strong>异常 / 返工</strong><small>历史记录永久保留</small></span>
          <ProductionStatusCell kind="exception" status={detail.exception.status} updatedAt={detail.exception.updatedAt} compact />
        </button>
        <button type="button" className="production-overview-entry" onClick={() => onSectionChange('inbound')}>
          <InboxOutlined />
          <span><strong>入库申请</strong><small>已申请 {detail.inboundAppliedQuantity} 件</small></span>
          <ProductionStatusCell kind="inbound" status={detail.inbound.status} updatedAt={detail.inbound.updatedAt} compact />
        </button>
      </div>
      <Card className="production-drawer-card" variant="borderless" title="当前进度">
        <div className="production-progress-list">
          <div><span>生产完成</span><Progress percent={Math.min(100, Math.round(detail.producedQuantity / detail.executionQuantity * 100))} strokeColor="#2e9b66" /></div>
          <div><span>入库申请</span><Progress percent={Math.min(100, Math.round(detail.inboundAppliedQuantity / detail.executionQuantity * 100))} strokeColor="#246bfd" /></div>
        </div>
      </Card>
    </div>
  ) : null

  const flowContent = detail ? (
    <div className="production-drawer-content">
      <Card className="production-drawer-card production-overview-card" variant="borderless">
        <div className="production-flow-summary">
          <div>
            <Typography.Text type="secondary">产品</Typography.Text>
            <Typography.Title level={4}>{detail.productName}</Typography.Title>
          </div>
          <ProductionOverallStatus category={detail.category} updatedAt={detail.updatedAt} compact />
        </div>
        <Descriptions column={3} size="small" colon={false}>
          <Descriptions.Item label="执行数量">{detail.executionQuantity}</Descriptions.Item>
          <Descriptions.Item label="生产负责人">{detail.owner}</Descriptions.Item>
          <Descriptions.Item label="技术状态">{getTechnicalStatusText(detail.technicalStatus)}</Descriptions.Item>
        </Descriptions>
      </Card>
      <Card className="production-drawer-card" variant="borderless" title={`全流程状态流水 (${flowItems.length})`}>
        {flowItems.length ? (
          <Timeline
            className="production-flow-timeline"
            items={flowItems.map((item) => ({
              color: flowStageMeta[item.stage].color,
              children: (
                <div className="production-flow-item">
                  <time>{item.time.slice(5)}</time>
                  <div>
                    <div className="production-flow-item-heading">
                      <Tag color={flowStageMeta[item.stage].color}>{flowStageMeta[item.stage].label}</Tag>
                      <strong>{item.title}</strong>
                    </div>
                    <span>{item.description}</span>
                    <small>操作人：{item.operator}</small>
                  </div>
                </div>
              ),
            }))}
          />
        ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无状态流水" />}
      </Card>
    </div>
  ) : null

  const technicalContent = technicalDetailQuery.data ? (
    <div className="production-drawer-content">
      {technicalDetailQuery.data.status !== 'confirmed' && (
        <Alert showIcon type="warning" message="等待技术确认" description="生产管理仅只读展示，技术资料请在技术准备页面处理。" />
      )}
      <Card className="production-drawer-card production-overview-card" variant="borderless">
        <div className="production-overview-heading">
          <div>
            <Typography.Text type="secondary">产品</Typography.Text>
            <Typography.Title level={4}>{technicalDetailQuery.data.productName}</Typography.Title>
          </div>
          <Tag color={technicalDetailQuery.data.status === 'confirmed' ? 'green' : 'red'}>
            {technicalDetailQuery.data.status === 'confirmed' ? '已确认' : '待确认'}
          </Tag>
        </div>
      </Card>
      <Card
        className="production-drawer-card"
        variant="borderless"
        title="原材料清单"
        extra={<span className="production-section-owner">负责人：{technicalMaterialsQuery.data?.[0]?.owner ?? technicalDetailQuery.data.owner}</span>}
      >
        <Table<TechnicalMaterial> rowKey="id" size="small" columns={technicalMaterialColumns} dataSource={technicalMaterialsQuery.data ?? []} pagination={false} scroll={{ x: 520 }} />
      </Card>
      <Card
        className="production-drawer-card"
        variant="borderless"
        title="确认图纸"
        extra={<span className="production-section-owner">负责人：{technicalDrawingsQuery.data?.[0]?.owner ?? technicalDetailQuery.data.owner}</span>}
      >
        <Table<TechnicalDrawing> rowKey="id" size="small" columns={technicalDrawingColumns} dataSource={technicalDrawingsQuery.data ?? []} pagination={false} scroll={{ x: 620 }} />
      </Card>
    </div>
  ) : null

  const materialContent = materialQuery.data ? (
    <div className="production-drawer-content">
      <Card
        className="production-drawer-card production-material-summary-card"
        variant="borderless"
        title={`原材料领用汇总 (${materialQuery.data.materials.length})`}
      >
        <Table<MaterialUsageSummary>
          rowKey="materialId"
          size="small"
          columns={materialUsageColumns}
          dataSource={materialQuery.data.materials}
          pagination={false}
          scroll={{ x: 810 }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="技术准备尚未配置原材料" /> }}
        />
      </Card>
      <div className="production-section-toolbar">
        <Typography.Text type="secondary">提交后进入仓库审批，审批并完成出库后才能领取</Typography.Text>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          disabled={!materialQuery.data.materials.some((material) => material.unappliedQuantity > 0)}
          onClick={() => openModal('material')}
        >
          申请领料
        </Button>
      </div>
      {materialQuery.data.records.length ? materialQuery.data.records.map((record) => (
        <Card
          key={record.id}
          className="production-record-card"
          variant="borderless"
          title={`第 ${record.sequence} 次领料 · ${record.materialName}`}
          extra={(
            <Space>
              <Typography.Text type="secondary">{record.applicationNo}</Typography.Text>
              <Tag color={materialStatusMeta[record.status].color}>{materialStatusMeta[record.status].label}</Tag>
            </Space>
          )}
        >
          <Descriptions column={3} size="small" colon={false}>
            <Descriptions.Item label="规格型号">{record.materialSpecification}</Descriptions.Item>
            <Descriptions.Item label="申请数量">{record.requestedQuantity} {record.materialUnit}</Descriptions.Item>
            <Descriptions.Item label="领取数量">{record.receivedQuantity} {record.materialUnit}</Descriptions.Item>
            <Descriptions.Item label="申请时间">{formatTime(record.requestTime)}</Descriptions.Item>
            <Descriptions.Item label="领取时间">{formatTime(record.receivedAt)}</Descriptions.Item>
            <Descriptions.Item label="申请人">{record.applicant}</Descriptions.Item>
            <Descriptions.Item label="操作人">{record.operator ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="备注" span={3}>{record.remark || '-'}</Descriptions.Item>
          </Descriptions>
          {record.status === 'shortage' && (
            <Alert className="production-record-alert" showIcon type="error" message="原料不足，无法领取" />
          )}
        </Card>
      )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无领料记录" />}
    </div>
  ) : null

  const productionContent = productionQuery.data ? (
    <div className="production-drawer-content">
      <div className="production-summary-grid is-four">
        <Statistic title="执行数量" value={productionQuery.data.executionQuantity} />
        <Statistic title="累计生产" value={productionQuery.data.producedQuantity} valueStyle={{ color: '#218658' }} />
        <Statistic title="生产中" value={productionQuery.data.producingQuantity} valueStyle={{ color: '#a56816' }} />
        <Statistic title="剩余数量" value={productionQuery.data.remainingQuantity} />
      </div>
      {detail?.technicalStatus === 'reconfirm' && <Alert showIcon type="warning" message="等待技术重新确认，生产操作应保持暂停" />}
      <div className="production-section-toolbar">
        <Typography.Text type="secondary">生产按批次独立记录，支持部分领料后先生产</Typography.Text>
        <Space wrap>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal('batch')}>新建生产批次</Button>
          <Button icon={<WarningOutlined />} onClick={() => openModal('exception')}>报告异常</Button>
          <Button icon={<ReloadOutlined />} onClick={() => openModal('rework')}>创建返工</Button>
        </Space>
      </div>
      {productionQuery.data.records.length ? productionQuery.data.records.map((batch) => (
        <Card
          key={batch.id}
          className="production-record-card"
          variant="borderless"
          title={`批次 ${batch.batchNo}`}
          extra={<Tag color={batchStatusMeta[batch.status].color}>{batchStatusMeta[batch.status].label}</Tag>}
        >
          <Descriptions column={3} size="small" colon={false}>
            <Descriptions.Item label="计划数量">{batch.quantity}</Descriptions.Item>
            <Descriptions.Item label="已完成">{batch.completedQuantity}</Descriptions.Item>
            <Descriptions.Item label="负责人">{batch.owner}</Descriptions.Item>
            <Descriptions.Item label="开始时间">{formatTime(batch.startedAt)}</Descriptions.Item>
            <Descriptions.Item label="完成时间">{formatTime(batch.completedAt)}</Descriptions.Item>
            <Descriptions.Item label="备注">{batch.remark || '-'}</Descriptions.Item>
          </Descriptions>
        </Card>
      )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无生产批次" />}
    </div>
  ) : null

  const exceptionContent = (
    <div className="production-drawer-content">
      <div className="production-section-toolbar">
        <Typography.Text type="secondary">异常和返工独立记录，不覆盖原生产批次</Typography.Text>
        <Space><Button type="primary" danger icon={<WarningOutlined />} onClick={() => openModal('exception')}>报告异常</Button><Button icon={<ReloadOutlined />} onClick={() => openModal('rework')}>创建返工</Button></Space>
      </div>
      <Card className="production-drawer-card" variant="borderless" title={`生产异常 (${exceptionsQuery.data?.length ?? 0})`}>
        {exceptionsQuery.data?.length ? exceptionsQuery.data.map((record) => (
          <div className="production-history-item" key={record.id}>
            <div className="production-history-heading"><div><ExclamationCircleOutlined /><strong>{record.type}</strong><span>关联 {record.batchNo}</span></div><Tag color={exceptionStatusMeta[record.status].color}>{exceptionStatusMeta[record.status].label}</Tag></div>
            <Descriptions column={3} size="small" colon={false}>
              <Descriptions.Item label="异常数量">{record.quantity}</Descriptions.Item>
              <Descriptions.Item label="负责人">{record.owner}</Descriptions.Item>
              <Descriptions.Item label="处理方式">{handlingLabels[record.handling]}</Descriptions.Item>
              <Descriptions.Item label="发生时间">{formatTime(record.occurredAt)}</Descriptions.Item>
              <Descriptions.Item label="完成时间">{formatTime(record.completedAt)}</Descriptions.Item>
              <Descriptions.Item label="异常说明">{record.description}</Descriptions.Item>
            </Descriptions>
          </div>
        )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无生产异常" />}
      </Card>
      <Card className="production-drawer-card" variant="borderless" title={`返工记录 (${reworksQuery.data?.length ?? 0})`}>
        {reworksQuery.data?.length ? reworksQuery.data.map((record) => (
          <div className="production-history-item" key={record.id}>
            <div className="production-history-heading"><div><ReloadOutlined /><strong>{record.reworkNo}</strong><span>原批次 {record.sourceBatchNo}</span></div><Tag color={reworkStatusMeta[record.status].color}>{reworkStatusMeta[record.status].label}</Tag></div>
            <Descriptions column={3} size="small" colon={false}>
              <Descriptions.Item label="返工数量">{record.quantity}</Descriptions.Item>
              <Descriptions.Item label="负责人">{record.owner}</Descriptions.Item>
              <Descriptions.Item label="返工原因">{record.reason}</Descriptions.Item>
              <Descriptions.Item label="开始时间">{formatTime(record.startedAt)}</Descriptions.Item>
              <Descriptions.Item label="完成时间">{formatTime(record.completedAt)}</Descriptions.Item>
            </Descriptions>
          </div>
        )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无返工记录" />}
      </Card>
    </div>
  )

  const inboundContent = inboundQuery.data ? (
    <div className="production-drawer-content">
      <div className="production-summary-grid is-three">
        <Statistic title="累计生产" value={inboundQuery.data.producedQuantity} valueStyle={{ color: '#218658' }} />
        <Statistic title="已申请入库" value={inboundQuery.data.appliedQuantity} valueStyle={{ color: '#246bfd' }} />
        <Statistic title="可申请入库" value={inboundQuery.data.availableQuantity} valueStyle={{ color: inboundQuery.data.availableQuantity ? '#a56816' : '#667085' }} />
      </div>
      <Alert showIcon type="info" message="生产管理仅提交入库申请，审核、库位和实际入库由入库管理处理" />
      <div className="production-section-toolbar">
        <Typography.Text type="secondary">可按已完成的生产批次多次申请入库</Typography.Text>
        <Button type="primary" icon={<InboxOutlined />} disabled={!inboundQuery.data.availableQuantity} onClick={() => openModal('inbound')}>申请入库</Button>
      </div>
      {inboundQuery.data.records.length ? inboundQuery.data.records.map((record) => (
        <Card key={record.id} className="production-record-card" variant="borderless" title={record.applicationNo} extra={<Tag color={inboundStatusMeta[record.status].color}>{inboundStatusMeta[record.status].label}</Tag>}>
          <Descriptions column={3} size="small" colon={false}>
            <Descriptions.Item label="对应批次">{record.batchNo}</Descriptions.Item>
            <Descriptions.Item label="申请数量">{record.quantity}</Descriptions.Item>
            <Descriptions.Item label="申请人">{record.applicant}</Descriptions.Item>
            <Descriptions.Item label="申请时间">{formatTime(record.appliedAt)}</Descriptions.Item>
            <Descriptions.Item label="备注" span={2}>{record.remark || '-'}</Descriptions.Item>
          </Descriptions>
        </Card>
      )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无入库申请" />}
    </div>
  ) : null

  const drawerContent = section === 'overview'
    ? overviewContent
    : section === 'flow'
      ? flowContent
      : section === 'technical'
        ? technicalContent
        : section === 'material'
          ? materialContent
          : section === 'production'
            ? productionContent
            : section === 'exception'
              ? exceptionContent
              : inboundContent

  return (
    <>
      <Drawer
        open={open}
        width={section === 'overview' ? 860 : section === 'flow' ? 780 : 980}
        onClose={onClose}
        destroyOnHidden
        className="production-management-drawer"
        title={order ? <div className="production-drawer-title"><span><ContractNumberLink contractNo={order.orderNo} /><span> · {drawerTitles[section]}</span></span>{order.sourceLabel && <small>{order.sourceLabel}</small>}</div> : drawerTitles[section]}
      >
        {isSectionLoading || !detail ? (
          <div className="production-drawer-loading"><Skeleton active paragraph={{ rows: 5 }} /><Skeleton active paragraph={{ rows: 7 }} /></div>
        ) : drawerContent}
      </Drawer>

      <Modal
        open={Boolean(previewDrawing)}
        title={previewDrawing ? `查看图纸 · ${previewDrawing.name}` : '查看图纸'}
        width={720}
        zIndex={modalZIndex}
        onCancel={() => setPreviewDrawing(null)}
        footer={previewDrawing ? (
          <Space>
            <Button onClick={() => setPreviewDrawing(null)}>关闭</Button>
            <Button type="primary" icon={<DownloadOutlined />} onClick={() => downloadDrawing(previewDrawing)}>下载图纸</Button>
          </Space>
        ) : null}
      >
        {previewDrawing && (
          <div className="production-drawing-preview">
            <EyeOutlined />
            <Typography.Title level={4}>{previewDrawing.name}</Typography.Title>
            <Typography.Text type="secondary">上传时间：{previewDrawing.uploadedAt} · 上传人：{previewDrawing.uploader}</Typography.Text>
            <Typography.Paragraph>当前为 Mock 图纸预览，正式接入文件服务后将在此显示实际图纸内容。</Typography.Paragraph>
          </div>
        )}
      </Modal>

      <Modal open={activeModal === 'material'} title="申请领料" okText="提交申请" cancelText="取消" zIndex={modalZIndex} confirmLoading={materialCreateMutation.isPending} onCancel={() => setActiveModal(null)} onOk={() => materialForm.submit()}>
        <Form form={materialForm} layout="vertical" onFinish={(values) => materialCreateMutation.mutate({ ...values, applicant: currentUserName })}>
          <Form.Item name="materialId" label="原材料" rules={[{ required: true, message: '请选择原材料' }]}>
            <Select
              showSearch
              optionFilterProp="label"
              getPopupContainer={getPopupContainer}
              placeholder="请选择技术准备中已分配的原材料"
              onChange={() => materialForm.setFieldValue('requestedQuantity', undefined)}
              options={(materialQuery.data?.materials ?? []).map((material) => ({
                value: material.materialId,
                label: material.materialName,
                disabled: material.unappliedQuantity <= 0,
              }))}
            />
          </Form.Item>
          <div className="production-modal-grid">
            <Form.Item label="待领取数量">
              <InputNumber
                value={selectedMaterial?.remainingQuantity}
                precision={0}
                addonAfter={selectedMaterial?.materialUnit}
                disabled
                style={{ width: '100%' }}
              />
            </Form.Item>
            <Form.Item name="requestedQuantity" label="申请数量" rules={[{ required: true, message: '请输入申请数量' }]}>
              <InputNumber
                min={1}
                max={selectedMaterial?.unappliedQuantity}
                precision={0}
                addonAfter={selectedMaterial?.materialUnit}
                disabled={!selectedMaterial}
                style={{ width: '100%' }}
              />
            </Form.Item>
          </div>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={3} /></Form.Item>
        </Form>
      </Modal>

      <Modal open={activeModal === 'batch'} title="新建生产批次" okText="创建批次" cancelText="取消" zIndex={modalZIndex} confirmLoading={batchCreateMutation.isPending} onCancel={() => setActiveModal(null)} onOk={() => batchForm.submit()}>
        <Form form={batchForm} layout="vertical" onFinish={(values) => batchCreateMutation.mutate({ ...values, owner: currentUserName })}>
          <Form.Item name="quantity" label="批次数量" rules={[{ required: true, message: '请输入批次数量' }]}><InputNumber min={1} precision={0} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={3} /></Form.Item>
        </Form>
      </Modal>

      <Modal open={activeModal === 'record'} title={`${selectedBatch?.batchNo ?? ''} · 登记生产`} okText="保存记录" cancelText="取消" zIndex={modalZIndex} confirmLoading={productionActionMutation.isPending} onCancel={() => setActiveModal(null)} onOk={() => recordForm.submit()}>
        <Alert className="production-modal-alert" showIcon type="info" message={`本批计划数量：${selectedBatch?.quantity ?? 0}`} />
        <Form form={recordForm} layout="vertical" onFinish={(values) => selectedBatch && productionActionMutation.mutate({ batchId: selectedBatch.id, action: 'record', payload: values })}>
          <Form.Item name="completedQuantity" label="累计完成数量" rules={[{ required: true, message: '请输入完成数量' }]}><InputNumber min={0} max={selectedBatch?.quantity} precision={0} style={{ width: '100%' }} /></Form.Item>
        </Form>
      </Modal>

      <Modal open={activeModal === 'exception'} title="报告生产异常" okText="提交异常" cancelText="取消" zIndex={modalZIndex} confirmLoading={exceptionMutation.isPending} onCancel={() => setActiveModal(null)} onOk={() => exceptionForm.submit()}>
        <Form form={exceptionForm} layout="vertical" onFinish={(values) => exceptionMutation.mutate({ ...values, owner: currentUserName })}>
          <div className="production-modal-grid">
            <Form.Item name="type" label="异常类型" rules={[{ required: true, message: '请输入异常类型' }]}><Input placeholder="如：尺寸异常" /></Form.Item>
            <Form.Item name="batchId" label="关联生产批次" rules={[{ required: true, message: '请选择生产批次' }]}>
              <Select
                getPopupContainer={getPopupContainer}
                options={productionBatchOptions}
                onChange={() => exceptionForm.setFieldValue('quantity', undefined)}
              />
            </Form.Item>
            <Form.Item label="批次数量"><InputNumber value={selectedExceptionBatch?.quantity} precision={0} disabled style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="quantity" label="异常数量" rules={[{ required: true, message: '请输入异常数量' }]}><InputNumber min={1} max={selectedExceptionBatch?.quantity} disabled={!selectedExceptionBatch} precision={0} style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="handling" label="处理方式" rules={[{ required: true }]}><Select getPopupContainer={getPopupContainer} options={Object.entries(handlingLabels).map(([value, label]) => ({ value, label }))} /></Form.Item>
          </div>
          <Form.Item name="description" label="异常说明" rules={[{ required: true, message: '请输入异常说明' }]}><Input.TextArea rows={3} /></Form.Item>
        </Form>
      </Modal>

      <Modal open={activeModal === 'rework'} title="创建返工任务" okText="创建返工" cancelText="取消" zIndex={modalZIndex} confirmLoading={reworkMutation.isPending} onCancel={() => setActiveModal(null)} onOk={() => reworkForm.submit()}>
        <Form form={reworkForm} layout="vertical" onFinish={(values) => reworkMutation.mutate(values)}>
          <Form.Item name="sourceBatchId" label="原生产批次" rules={[{ required: true, message: '请选择原生产批次' }]}><Select getPopupContainer={getPopupContainer} options={productionBatchOptions} /></Form.Item>
          <div className="production-modal-grid">
            <Form.Item name="quantity" label="返工数量" rules={[{ required: true, message: '请输入返工数量' }]}><InputNumber min={1} precision={0} style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="owner" label="负责人" rules={[{ required: true, message: '请输入负责人' }]}><Input /></Form.Item>
          </div>
          <Form.Item name="reason" label="返工原因" rules={[{ required: true, message: '请输入返工原因' }]}><Input.TextArea rows={3} /></Form.Item>
        </Form>
      </Modal>

      <Modal open={activeModal === 'inbound'} title="申请入库" okText="提交申请" cancelText="取消" zIndex={modalZIndex} confirmLoading={inboundMutation.isPending} onCancel={() => setActiveModal(null)} onOk={() => inboundForm.submit()}>
        <Form form={inboundForm} layout="vertical" onFinish={(values) => inboundMutation.mutate({ ...values, applicant: currentUserName })}>
          <Form.Item name="batchId" label="对应生产批次" rules={[{ required: true, message: '请选择生产批次' }]}>
            <Select
              getPopupContainer={getPopupContainer}
              options={completedBatchOptions}
              onChange={() => inboundForm.setFieldValue('quantity', undefined)}
            />
          </Form.Item>
          <div className="production-modal-grid">
            <Form.Item label="待入库数量"><InputNumber value={selectedInboundBatch ? selectedInboundAvailableQuantity : undefined} precision={0} disabled style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="quantity" label="本次申请数量" rules={[{ required: true, message: '请输入申请数量' }]}><InputNumber min={1} max={selectedInboundAvailableQuantity || undefined} disabled={!selectedInboundBatch} precision={0} style={{ width: '100%' }} /></Form.Item>
          </div>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={3} /></Form.Item>
        </Form>
      </Modal>
    </>
  )
}

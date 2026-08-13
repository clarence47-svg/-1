import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  FilePdfOutlined,
  PlusOutlined,
  UploadOutlined,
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
  Popconfirm,
  Select,
  Skeleton,
  Space,
  Table,
  Timeline,
  Tooltip,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useMemo, useState } from 'react'
import {
  confirmTechnicalPreparation,
  createTechnicalMaterial,
  deleteTechnicalDrawing,
  deleteTechnicalMaterial,
  getTechnicalDrawings,
  getTechnicalMaterials,
  getTechnicalPreparationDetail,
  submitTechnicalDrawing,
  updateTechnicalMaterial,
} from '../../api/technicalPreparations'
import { ContractNumberLink } from '../contracts/ContractDetailDrawer'
import type {
  DrawingPayload,
  MaterialPayload,
  TechnicalDrawing,
  TechnicalMaterial,
} from '../../types/technicalPreparation'
import { getErrorMessage } from '../../utils/error'
import { TechnicalStatusCell, getTechnicalStatusLabel } from '../TechnicalStatusCell'
import './TechnicalPreparationDrawer.css'

export type TechnicalDrawerSection = 'overview' | 'materials' | 'drawings'

interface TechnicalPreparationDrawerProps {
  open: boolean
  orderId: string | null
  section: TechnicalDrawerSection
  onClose: () => void
}

interface MaterialMutationVariables {
  materialId?: string
  payload: MaterialPayload
}

interface DrawingFormValues {
  name: string
  version: string
  materialIds?: string[]
}

const drawerSectionTitles: Record<TechnicalDrawerSection, string> = {
  overview: '技术状态',
  materials: '原材料',
  drawings: '图纸',
}

export const TechnicalPreparationDrawer = ({
  open,
  orderId,
  section,
  onClose,
}: TechnicalPreparationDrawerProps) => {
  const { message } = App.useApp()
  const queryClient = useQueryClient()
  const activeOrderId = orderId ?? ''
  const needsMaterials = true
  const needsDrawings = section !== 'materials'
  const [materialForm] = Form.useForm<MaterialPayload>()
  const [drawingForm] = Form.useForm<DrawingFormValues>()
  const [editingMaterial, setEditingMaterial] = useState<TechnicalMaterial | null>(null)
  const [materialModalOpen, setMaterialModalOpen] = useState(false)
  const [drawingAction, setDrawingAction] = useState<'upload' | 'update' | null>(null)
  const [replacingDrawing, setReplacingDrawing] = useState<TechnicalDrawing | null>(null)
  const [previewDrawing, setPreviewDrawing] = useState<TechnicalDrawing | null>(null)
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null)

  const detailQuery = useQuery({
    queryKey: ['technical-preparation', activeOrderId],
    queryFn: () => getTechnicalPreparationDetail(activeOrderId),
    enabled: open && Boolean(orderId),
  })
  const materialsQuery = useQuery({
    queryKey: ['technical-materials', activeOrderId],
    queryFn: () => getTechnicalMaterials(activeOrderId),
    enabled: open && Boolean(orderId) && needsMaterials,
  })
  const drawingsQuery = useQuery({
    queryKey: ['technical-drawings', activeOrderId],
    queryFn: () => getTechnicalDrawings(activeOrderId),
    enabled: open && Boolean(orderId) && needsDrawings,
  })
  const refreshTechnicalData = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['technical-preparations'] }),
      queryClient.invalidateQueries({ queryKey: ['technical-preparation', activeOrderId] }),
      queryClient.invalidateQueries({ queryKey: ['technical-materials', activeOrderId] }),
      queryClient.invalidateQueries({ queryKey: ['technical-drawings', activeOrderId] }),
      queryClient.invalidateQueries({ queryKey: ['production-orders'] }),
      queryClient.invalidateQueries({ queryKey: ['after-sales'] }),
    ])
  }

  useEffect(() => {
    const failed = detailQuery.isError
      || (needsMaterials && materialsQuery.isError)
      || (needsDrawings && drawingsQuery.isError)
    if (failed) {
      message.error('技术准备详情加载失败，请稍后重试')
    }
  }, [
    detailQuery.isError,
    drawingsQuery.isError,
    materialsQuery.isError,
    message,
    needsDrawings,
    needsMaterials,
    section,
  ])

  useEffect(() => {
    if (!previewDrawing) {
      setPreviewPdfUrl(null)
      return undefined
    }
    const safeName = previewDrawing.name.replace(/[^\x20-\x7E]/g, '?').replace(/[()\\]/g, '\\$&')
    const stream = `BT /F1 24 Tf 72 720 Td (${safeName}) Tj 0 -36 Td (Version: ${previewDrawing.version}) Tj ET`
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ]
    let pdf = '%PDF-1.4\n'
    const offsets = [0]
    objects.forEach((object, index) => {
      offsets.push(pdf.length)
      pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
    })
    const xrefOffset = pdf.length
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
    offsets.slice(1).forEach((offset) => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n` })
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
    const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }))
    setPreviewPdfUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [previewDrawing])

  const materialMutation = useMutation({
    mutationFn: ({ materialId, payload }: MaterialMutationVariables) => materialId
      ? updateTechnicalMaterial(materialId, payload)
      : createTechnicalMaterial(activeOrderId, payload),
    onSuccess: async () => {
      message.success(editingMaterial ? '材料已更新' : '材料已新增')
      setMaterialModalOpen(false)
      setEditingMaterial(null)
      materialForm.resetFields()
      await refreshTechnicalData()
    },
    onError: (error) => message.error(getErrorMessage(error, '材料保存失败')),
  })

  const deleteMaterialMutation = useMutation({
    mutationFn: deleteTechnicalMaterial,
    onSuccess: async () => {
      message.success('材料已删除')
      await refreshTechnicalData()
    },
    onError: (error) => message.error(getErrorMessage(error, '材料删除失败')),
  })

  const deleteDrawingMutation = useMutation({
    mutationFn: deleteTechnicalDrawing,
    onSuccess: async () => {
      message.success('图纸已删除')
      await refreshTechnicalData()
    },
    onError: (error) => message.error(getErrorMessage(error, '图纸删除失败')),
  })

  const confirmMaterialsMutation = useMutation({
    mutationFn: async () => {
      await Promise.all((materialsQuery.data ?? []).map((material) =>
        updateTechnicalMaterial(material.id, { status: 'confirmed' })))
    },
    onSuccess: async () => {
      message.success('原材料已全部确认')
      await refreshTechnicalData()
    },
    onError: (error) => message.error(getErrorMessage(error, '原材料确认失败')),
  })

  const drawingMutation = useMutation({
    mutationFn: (payload: DrawingPayload) => submitTechnicalDrawing(activeOrderId, payload),
    onSuccess: async (_, payload) => {
      const successText = payload.action === 'confirm'
        ? '图纸已确认'
        : payload.action === 'update' ? '图纸已修改' : '图纸已上传'
      message.success(successText)
      setDrawingAction(null)
      setReplacingDrawing(null)
      drawingForm.resetFields()
      await refreshTechnicalData()
    },
    onError: (error) => message.error(getErrorMessage(error, '图纸操作失败')),
  })

  const confirmDrawingsMutation = useMutation({
    mutationFn: async () => {
      await Promise.all((drawingsQuery.data ?? []).map((drawing) =>
        submitTechnicalDrawing(activeOrderId, { action: 'confirm', drawingId: drawing.id })))
    },
    onSuccess: async () => {
      message.success('图纸已全部确认')
      await refreshTechnicalData()
    },
    onError: (error) => message.error(getErrorMessage(error, '图纸确认失败')),
  })

  const confirmMutation = useMutation({
    mutationFn: () => confirmTechnicalPreparation(activeOrderId),
    onSuccess: async () => {
      message.success('技术准备已确认，订单已进入生产管理')
      await refreshTechnicalData()
    },
    onError: (error) => message.error(getErrorMessage(error, '技术确认失败')),
  })

  const openMaterialModal = (material?: TechnicalMaterial): void => {
    setEditingMaterial(material ?? null)
    setMaterialModalOpen(true)
    if (material) {
      materialForm.setFieldsValue({
        name: material.name,
        specification: material.specification,
        unit: material.unit,
        requiredQuantity: material.requiredQuantity,
        remark: material.remark,
        owner: material.owner,
        status: material.status,
      })
    } else {
      materialForm.resetFields()
      materialForm.setFieldsValue({ unit: '件', owner: detailQuery.data?.owner ?? '张工' })
    }
  }

  const openDrawingModal = (drawing?: TechnicalDrawing): void => {
    setDrawingAction(drawing ? 'update' : 'upload')
    setReplacingDrawing(drawing ?? null)
    if (drawing) {
      drawingForm.setFieldsValue({
        name: drawing.name,
        version: drawing.version,
        materialIds: drawing.materialIds ?? [],
      })
    } else {
      drawingForm.resetFields()
      drawingForm.setFieldsValue({
        materialIds: [],
      })
    }
  }

  const materialColumns: ColumnsType<TechnicalMaterial> = [
    { title: '材料名称', dataIndex: 'name', key: 'name', width: 128 },
    { title: '规格型号', dataIndex: 'specification', key: 'specification', width: 150 },
    { title: '单位', dataIndex: 'unit', key: 'unit', width: 58, align: 'center' },
    { title: '需求数量', dataIndex: 'requiredQuantity', key: 'requiredQuantity', width: 82, align: 'center' },
    { title: '备注', dataIndex: 'remark', key: 'remark', width: 130, ellipsis: true },
    { title: '负责人', dataIndex: 'owner', key: 'owner', width: 82, align: 'center' },
    {
      title: '操作',
      key: 'action',
      width: 126,
      fixed: 'right',
      render: (_, material) => (
        <Space size={2}>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openMaterialModal(material)}>
            编辑
          </Button>
          <Popconfirm
            title="确认删除该材料？"
            description="删除后将重新汇总原材料状态。"
            okText="删除"
            cancelText="取消"
            onConfirm={() => deleteMaterialMutation.mutate(material.id)}
          >
            <Button type="link" danger size="small" icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const drawingColumns: ColumnsType<TechnicalDrawing> = [
    { title: '图纸名称', dataIndex: 'name', key: 'name', width: 200, ellipsis: true, render: (name: string, drawing) => <button type="button" className="technical-drawing-link" onClick={() => setPreviewDrawing(drawing)}><FilePdfOutlined />{name}</button> },
    { title: '版本', dataIndex: 'version', key: 'version', width: 76, align: 'center' },
    { title: '上传时间', dataIndex: 'uploadedAt', key: 'uploadedAt', width: 132, align: 'center' },
    { title: '关联材料', key: 'materials', width: 180, ellipsis: true, render: (_, drawing) => (drawing.materialIds ?? []).map((materialId) => materialsQuery.data?.find((material) => material.id === materialId)?.name).filter(Boolean).join('、') || '未关联' },
    { title: '负责人', dataIndex: 'owner', key: 'owner', width: 82, align: 'center' },
    {
      title: '操作',
      key: 'action',
      width: 150,
      fixed: 'right',
      render: (_, drawing) => (
        <Space size={2}>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openDrawingModal(drawing)}>修改</Button>
          <Popconfirm title="确认删除该图纸？" description="删除后需要重新确认图纸。" okText="删除" cancelText="取消" onConfirm={() => deleteDrawingMutation.mutate(drawing.id)}>
            <Button type="link" danger size="small" icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const canConfirm = useMemo(() => {
    const materials = materialsQuery.data ?? []
    const drawings = drawingsQuery.data ?? []
    return detailQuery.data?.status === 'inProgress'
      && materials.length > 0
      && materials.every((material) => material.status === 'confirmed')
      && drawings.length > 0
      && drawings.every((drawing) => drawing.status === 'confirmed')
  }, [detailQuery.data?.status, drawingsQuery.data, materialsQuery.data])

  const detail = detailQuery.data
  const isLoading = detailQuery.isLoading
    || (needsMaterials && materialsQuery.isLoading)
    || (needsDrawings && drawingsQuery.isLoading)


  const materialSection = detail ? (
    <Card
      className="technical-section-card"
      variant="borderless"
      title="原材料"
      extra={(
        <Space size={14}>
          <Button icon={<PlusOutlined />} onClick={() => openMaterialModal()}>新增材料</Button>
          <Button
            type="primary"
            ghost
            disabled={!materialsQuery.data?.length}
            loading={confirmMaterialsMutation.isPending}
            onClick={() => confirmMaterialsMutation.mutate()}
          >
            确认原材料
          </Button>
        </Space>
      )}
    >
      <Table<TechnicalMaterial>
        rowKey="id"
        size="small"
        columns={materialColumns}
        dataSource={materialsQuery.data ?? []}
        pagination={false}
        scroll={{ x: 800 }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无材料，请新增" /> }}
      />
    </Card>
  ) : null

  const drawingSection = detail ? (
    <Card
      className="technical-section-card"
      variant="borderless"
      title="图纸"
      extra={(
        <Space size={14}>
          <Button icon={<UploadOutlined />} onClick={() => openDrawingModal()}>上传图纸</Button>
          <Button type="primary" ghost disabled={!drawingsQuery.data?.length} loading={confirmDrawingsMutation.isPending} onClick={() => confirmDrawingsMutation.mutate()}>确认图纸</Button>
        </Space>
      )}
    >
      <Table<TechnicalDrawing>
        rowKey="id"
        size="small"
        columns={drawingColumns}
        dataSource={drawingsQuery.data ?? []}
        pagination={false}
        scroll={{ x: 820 }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无图纸，请上传" /> }}
      />
    </Card>
  ) : null

  return (
    <>
      <Drawer
        open={open}
        size={section === 'overview' ? 860 : 980}
        onClose={onClose}
        className="technical-preparation-drawer"
        title={detail ? <div className="technical-drawer-title"><span><ContractNumberLink contractNo={detail.orderNo} /><span> · {drawerSectionTitles[section]}</span></span>{detail.sourceLabel && <small>{detail.sourceLabel}</small>}</div> : drawerSectionTitles[section]}
        destroyOnHidden
        footer={section === 'overview' && detail?.status === 'inProgress' ? (
          <div className="technical-drawer-footer">
            <Typography.Text type="secondary">
              当前状态：{getTechnicalStatusLabel(detail.status)}
            </Typography.Text>
            <Space>
              <Tooltip title={canConfirm ? '' : '请先确认原材料和图纸'}>
                <span>
                  <Button
                    type="primary"
                    icon={<CheckCircleOutlined />}
                    disabled={!canConfirm}
                    loading={confirmMutation.isPending}
                    onClick={() => confirmMutation.mutate()}
                  >
                    确认完成
                  </Button>
                </span>
              </Tooltip>
            </Space>
          </div>
        ) : null}
      >
        {isLoading || !detail ? (
          <div className="technical-drawer-loading">
            <Skeleton active paragraph={{ rows: 5 }} />
            <Skeleton active paragraph={{ rows: 6 }} />
          </div>
        ) : section === 'materials' ? materialSection : section === 'drawings' ? drawingSection : (
          <div className="technical-drawer-content">
            <Card className="technical-overview-card" variant="borderless">
              <div className="technical-overview-top">
                <div>
                  <Typography.Text type="secondary">当前技术状态</Typography.Text>
                  <TechnicalStatusCell
                    compact
                    status={detail.status}
                    updatedAt={detail.activities[0]?.time ?? null}
                  />
                </div>
              </div>
              <Descriptions column={2} size="small" colon={false}>
                <Descriptions.Item label="产品">{detail.productName}</Descriptions.Item>
                <Descriptions.Item label="合同数量">{detail.contractQuantity}</Descriptions.Item>
                <Descriptions.Item label="执行数量">{detail.executionQuantity}</Descriptions.Item>
                <Descriptions.Item label="技术负责人">{detail.owner}</Descriptions.Item>
              </Descriptions>
            </Card>

            <div className="technical-overview-stage-grid">
              <Card variant="borderless" className="technical-overview-stage-card">
                <div>
                  <strong>原材料</strong>
                  <span>负责人：{detail.owner}</span>
                </div>
                <TechnicalStatusCell compact status={detail.materialStatus} updatedAt={detail.materialUpdatedAt} />
              </Card>
              <Card variant="borderless" className="technical-overview-stage-card">
                <div>
                  <strong>图纸</strong>
                  <span>负责人：{detail.owner}</span>
                </div>
                <TechnicalStatusCell compact status={detail.drawingStatus} updatedAt={detail.drawingUpdatedAt} />
              </Card>
            </div>

            <Card className="technical-section-card" variant="borderless" title="操作记录">
              <Timeline
                items={detail.activities.map((activity) => ({
                  color: 'blue',
                  content: (
                    <div className="technical-activity-item">
                      <Typography.Text type="secondary">{activity.time.slice(5)}</Typography.Text>
                      <Typography.Text>{activity.operator} · {activity.content}</Typography.Text>
                    </div>
                  ),
                }))}
              />
            </Card>
          </div>
        )}
      </Drawer>

      <Modal
        open={materialModalOpen}
        title={editingMaterial ? '编辑材料' : '新增材料'}
        okText="保存"
        cancelText="取消"
        confirmLoading={materialMutation.isPending}
        onCancel={() => setMaterialModalOpen(false)}
        onOk={() => materialForm.submit()}
        destroyOnHidden
      >
        <Form<MaterialPayload>
          form={materialForm}
          layout="vertical"
          onFinish={(payload) => materialMutation.mutate({ materialId: editingMaterial?.id, payload })}
        >
          <Form.Item label="材料名称" name="name" rules={[{ required: true, message: '请输入材料名称' }]}>
            <Input placeholder="例如：工业铝型材" />
          </Form.Item>
          <Form.Item label="规格型号" name="specification" rules={[{ required: true, message: '请输入规格型号' }]}>
            <Input placeholder="例如：6063-T5 40×40" />
          </Form.Item>
          <div className="technical-modal-grid">
            <Form.Item label="单位" name="unit" rules={[{ required: true, message: '请输入单位' }]}>
              <Input placeholder="件 / 米 / 张" />
            </Form.Item>
            <Form.Item label="需求数量" name="requiredQuantity" rules={[{ required: true, message: '请输入需求数量' }]}>
              <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <Form.Item label="负责人" name="owner" rules={[{ required: true, message: '请输入负责人' }]}>
            <Input placeholder="例如：张工" />
          </Form.Item>
          <Form.Item label="备注" name="remark">
            <Input.TextArea rows={3} placeholder="可选" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={Boolean(drawingAction)}
        title={drawingAction === 'update' ? '修改图纸' : '上传图纸'}
        okText={drawingAction === 'update' ? '确认修改' : '确认上传'}
        cancelText="取消"
        confirmLoading={drawingMutation.isPending}
        onCancel={() => setDrawingAction(null)}
        onOk={() => drawingForm.submit()}
        destroyOnHidden
      >
        <Alert
          showIcon
          type="info"
          message="当前使用 Mock 上传"
          description="填写文件名和版本即可模拟图纸上传，后续可接入真实文件接口。"
          className="technical-modal-alert"
        />
        <Form<DrawingFormValues>
          form={drawingForm}
          layout="vertical"
          onFinish={(values) => drawingMutation.mutate({
            action: drawingAction ?? 'upload',
            drawingId: replacingDrawing?.id,
            ...values,
          })}
        >
          <Form.Item label="图纸名称" name="name" rules={[{ required: true, message: '请输入图纸名称' }]}>
            <Input placeholder="例如：assembly-v2.pdf" />
          </Form.Item>
          <Form.Item label="图纸版本" name="version" rules={[{ required: true, message: '请输入图纸版本' }]}>
            <Input placeholder="例如：D2.0" />
          </Form.Item>
          <Form.Item label="关联材料" name="materialIds">
            <Select mode="multiple" allowClear placeholder="可选，关联本订单原材料" options={(materialsQuery.data ?? []).map((material) => ({ value: material.id, label: `${material.name} · ${material.specification}` }))} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={Boolean(previewDrawing)}
        title={previewDrawing?.name}
        width={860}
        footer={<Button onClick={() => setPreviewDrawing(null)}>关闭</Button>}
        onCancel={() => setPreviewDrawing(null)}
      >
        {previewPdfUrl && <iframe className="technical-pdf-preview" src={previewPdfUrl} title={previewDrawing?.name ?? '图纸 PDF'} />}
      </Modal>

    </>
  )
}

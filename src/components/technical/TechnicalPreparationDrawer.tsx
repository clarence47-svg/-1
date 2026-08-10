import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  HistoryOutlined,
  PlusOutlined,
  UploadOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Skeleton,
  Space,
  Table,
  Tag,
  Timeline,
  Tooltip,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useMemo, useState } from 'react'
import {
  confirmTechnicalPreparation,
  createTechnicalMaterial,
  deleteTechnicalMaterial,
  getTechnicalDrawings,
  getTechnicalMaterials,
  getTechnicalPreparationDetail,
  getTechnicalVersions,
  requestTechnicalSupplement,
  submitTechnicalDrawing,
  updateTechnicalMaterial,
} from '../../api/technicalPreparations'
import type {
  DrawingPayload,
  MaterialPayload,
  SupplementRequestPayload,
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
  uploader: string
  owner: string
}

interface SupplementFormValues {
  missingItems: string[]
  description: string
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
  const needsMaterials = section !== 'drawings'
  const needsDrawings = section !== 'materials'
  const [materialForm] = Form.useForm<MaterialPayload>()
  const [drawingForm] = Form.useForm<DrawingFormValues>()
  const [supplementForm] = Form.useForm<SupplementFormValues>()
  const [editingMaterial, setEditingMaterial] = useState<TechnicalMaterial | null>(null)
  const [materialModalOpen, setMaterialModalOpen] = useState(false)
  const [drawingAction, setDrawingAction] = useState<'upload' | 'replace' | null>(null)
  const [replacingDrawing, setReplacingDrawing] = useState<TechnicalDrawing | null>(null)
  const [previewDrawing, setPreviewDrawing] = useState<TechnicalDrawing | null>(null)
  const [supplementModalOpen, setSupplementModalOpen] = useState(false)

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
  const versionsQuery = useQuery({
    queryKey: ['technical-versions', activeOrderId],
    queryFn: () => getTechnicalVersions(activeOrderId),
    enabled: open && Boolean(orderId) && section === 'overview',
  })

  const refreshTechnicalData = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['technical-preparations'] }),
      queryClient.invalidateQueries({ queryKey: ['technical-preparation', activeOrderId] }),
      queryClient.invalidateQueries({ queryKey: ['technical-materials', activeOrderId] }),
      queryClient.invalidateQueries({ queryKey: ['technical-drawings', activeOrderId] }),
      queryClient.invalidateQueries({ queryKey: ['technical-versions', activeOrderId] }),
    ])
  }

  useEffect(() => {
    const failed = detailQuery.isError
      || (needsMaterials && materialsQuery.isError)
      || (needsDrawings && drawingsQuery.isError)
      || (section === 'overview' && versionsQuery.isError)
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
    versionsQuery.isError,
  ])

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
        : payload.action === 'replace' ? '图纸已替换' : '图纸已上传'
      message.success(successText)
      setDrawingAction(null)
      setReplacingDrawing(null)
      drawingForm.resetFields()
      await refreshTechnicalData()
    },
    onError: (error) => message.error(getErrorMessage(error, '图纸操作失败')),
  })

  const supplementMutation = useMutation({
    mutationFn: (values: SupplementFormValues) => {
      const payload: SupplementRequestPayload = values
      return requestTechnicalSupplement(activeOrderId, payload)
    },
    onSuccess: async () => {
      message.success('补充资料要求已提交')
      setSupplementModalOpen(false)
      supplementForm.resetFields()
      await refreshTechnicalData()
    },
    onError: (error) => message.error(getErrorMessage(error, '提交补充要求失败')),
  })

  const confirmMutation = useMutation({
    mutationFn: () => confirmTechnicalPreparation(activeOrderId),
    onSuccess: async (response) => {
      message.success(`技术确认完成，已生成 ${response.version.version}`)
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
    setDrawingAction(drawing ? 'replace' : 'upload')
    setReplacingDrawing(drawing ?? null)
    if (drawing) {
      drawingForm.setFieldsValue({
        name: drawing.name,
        version: drawing.version,
        uploader: drawing.uploader,
        owner: drawing.owner,
      })
    } else {
      drawingForm.resetFields()
      drawingForm.setFieldsValue({
        uploader: detailQuery.data?.owner ?? '张工',
        owner: detailQuery.data?.owner ?? '张工',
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
      title: '确认状态',
      key: 'status',
      width: 116,
      render: (_, material) => (
        <TechnicalStatusCell compact status={material.status} updatedAt={material.updatedAt} />
      ),
    },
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
    { title: '图纸名称', dataIndex: 'name', key: 'name', width: 180, ellipsis: true },
    { title: '版本', dataIndex: 'version', key: 'version', width: 76, align: 'center' },
    { title: '上传时间', dataIndex: 'uploadedAt', key: 'uploadedAt', width: 132, align: 'center' },
    { title: '上传人', dataIndex: 'uploader', key: 'uploader', width: 82, align: 'center' },
    { title: '负责人', dataIndex: 'owner', key: 'owner', width: 82, align: 'center' },
    {
      title: '确认状态',
      key: 'status',
      width: 116,
      render: (_, drawing) => (
        <TechnicalStatusCell compact status={drawing.status} updatedAt={drawing.uploadedAt} />
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 206,
      fixed: 'right',
      render: (_, drawing) => (
        <Space size={2}>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => setPreviewDrawing(drawing)}>
            预览
          </Button>
          <Button type="link" size="small" onClick={() => openDrawingModal(drawing)}>替换</Button>
          <Button
            type="link"
            size="small"
            disabled={drawing.status === 'confirmed'}
            onClick={() => drawingMutation.mutate({ action: 'confirm', drawingId: drawing.id })}
          >
            确认
          </Button>
        </Space>
      ),
    },
  ]

  const canConfirm = useMemo(() => {
    const materials = materialsQuery.data ?? []
    const drawings = drawingsQuery.data ?? []
    return detailQuery.data?.status !== 'confirmed'
      && materials.length > 0
      && materials.every((material) => material.status === 'confirmed')
      && drawings.length > 0
      && drawings.every((drawing) => drawing.status === 'confirmed')
  }, [detailQuery.data?.status, drawingsQuery.data, materialsQuery.data])

  const detail = detailQuery.data
  const isLoading = detailQuery.isLoading
    || (needsMaterials && materialsQuery.isLoading)
    || (needsDrawings && drawingsQuery.isLoading)
    || (section === 'overview' && versionsQuery.isLoading)
  const versions = [...(versionsQuery.data ?? [])].reverse()

  const materialSection = detail ? (
    <Card
      className="technical-section-card"
      variant="borderless"
      title="1. 原材料"
      extra={(
        <Space size={14}>
          <span className="technical-section-owner">负责人：{detail.owner}</span>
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
        scroll={{ x: 980 }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无材料，请新增" /> }}
      />
    </Card>
  ) : null

  const drawingSection = detail ? (
    <Card
      className="technical-section-card"
      variant="borderless"
      title="1. 图纸"
      extra={(
        <Space size={14}>
          <span className="technical-section-owner">负责人：{detail.owner}</span>
          <Button icon={<UploadOutlined />} onClick={() => openDrawingModal()}>上传图纸</Button>
        </Space>
      )}
    >
      <Table<TechnicalDrawing>
        rowKey="id"
        size="small"
        columns={drawingColumns}
        dataSource={drawingsQuery.data ?? []}
        pagination={false}
        scroll={{ x: 1040 }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无图纸，请上传" /> }}
      />
    </Card>
  ) : null

  return (
    <>
      <Drawer
        open={open}
        width={section === 'overview' ? 860 : 980}
        onClose={onClose}
        className="technical-preparation-drawer"
        title={detail ? `${detail.orderNo} · ${drawerSectionTitles[section]}` : drawerSectionTitles[section]}
        destroyOnHidden
        footer={section === 'overview' && detail ? (
          <div className="technical-drawer-footer">
            <Typography.Text type="secondary">
              当前状态：{getTechnicalStatusLabel(detail.status)}
            </Typography.Text>
            <Space>
              <Button
                danger
                icon={<WarningOutlined />}
                onClick={() => setSupplementModalOpen(true)}
              >
                要求补充资料
              </Button>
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
            {detail.status === 'reconfirm' && (
              <Alert
                showIcon
                type="warning"
                message="技术资料发生变更，当前版本需重新确认"
                description={`已确认版本 ${detail.technicalVersion ?? '-'} 保留不变，重新确认后将生成下一版本。`}
              />
            )}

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
                <Tag color="blue">技术版本 {detail.technicalVersion ?? '未生成'}</Tag>
              </div>
              <Descriptions column={3} size="small" colon={false}>
                <Descriptions.Item label="产品">{detail.productName}</Descriptions.Item>
                <Descriptions.Item label="合同数量">{detail.contractQuantity}</Descriptions.Item>
                <Descriptions.Item label="执行数量">{detail.executionQuantity}</Descriptions.Item>
                <Descriptions.Item label="技术负责人">{detail.owner}</Descriptions.Item>
                <Descriptions.Item label="材料版本">{detail.materialVersion}</Descriptions.Item>
                <Descriptions.Item label="图纸版本">{detail.drawingVersion}</Descriptions.Item>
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

            <Card className="technical-section-card" variant="borderless" title={<><HistoryOutlined /> 技术版本</>}>
              {versions.length ? (
                <div className="technical-version-list">
                  {versions.map((version) => (
                    <div className="technical-version-item" key={version.id}>
                      <div>
                        <Tag color="blue">{version.version}</Tag>
                        <Typography.Text strong>{version.confirmedBy}</Typography.Text>
                        <Typography.Text type="secondary">{version.confirmedAt}</Typography.Text>
                      </div>
                      <Typography.Text type="secondary">
                        材料 {version.materialVersion} · 图纸 {version.drawingVersion}
                      </Typography.Text>
                    </div>
                  ))}
                </div>
              ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="尚未生成技术版本" />}
            </Card>

            <Card className="technical-section-card" variant="borderless" title="操作记录">
              <Timeline
                items={detail.activities.map((activity) => ({
                  color: 'blue',
                  children: (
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
        title={drawingAction === 'replace' ? '替换图纸' : '上传图纸'}
        okText={drawingAction === 'replace' ? '确认替换' : '确认上传'}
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
          description="填写文件名和版本即可模拟图纸上传，后续可直接替换为真实文件接口。"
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
          <div className="technical-modal-grid">
            <Form.Item label="上传人" name="uploader" rules={[{ required: true, message: '请输入上传人' }]}>
              <Input />
            </Form.Item>
            <Form.Item label="负责人" name="owner" rules={[{ required: true, message: '请输入负责人' }]}>
              <Input />
            </Form.Item>
          </div>
        </Form>
      </Modal>

      <Modal
        open={Boolean(previewDrawing)}
        title={previewDrawing?.name}
        footer={<Button onClick={() => setPreviewDrawing(null)}>关闭</Button>}
        onCancel={() => setPreviewDrawing(null)}
      >
        <div className="drawing-preview-placeholder">
          <EyeOutlined />
          <Typography.Title level={5}>图纸预览占位</Typography.Title>
          <Typography.Text type="secondary">
            {previewDrawing?.version} · 负责人 {previewDrawing?.owner}
          </Typography.Text>
        </div>
      </Modal>

      <Modal
        open={supplementModalOpen}
        title="要求补充资料"
        okText="提交要求"
        cancelText="取消"
        confirmLoading={supplementMutation.isPending}
        onCancel={() => setSupplementModalOpen(false)}
        onOk={() => supplementForm.submit()}
        destroyOnHidden
      >
        <Form<SupplementFormValues>
          form={supplementForm}
          layout="vertical"
          onFinish={(values) => supplementMutation.mutate(values)}
        >
          <Form.Item
            label="缺少内容"
            name="missingItems"
            rules={[{ required: true, message: '请至少选择一项缺少内容' }]}
          >
            <Checkbox.Group
              className="supplement-checkbox-group"
              options={['图纸', '原材料信息', '其他']}
            />
          </Form.Item>
          <Form.Item label="补充说明" name="description">
            <Input.TextArea rows={4} placeholder="说明需要补充或修订的具体内容" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}

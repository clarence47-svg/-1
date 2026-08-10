import type {
  BusinessStatusValue,
  OrderListItem,
  OrderStageKey,
  OrderStageSummary,
  QuantityChangeRecord,
  StageProgress,
  StageRecordField,
  StageRecordsResponse,
} from '../types/orders'

const stage = (
  status: BusinessStatusValue,
  updatedAt: string | null = null,
): OrderStageSummary => ({ status, updatedAt })

export const orders: OrderListItem[] = [
  {
    id: 'O001',
    orderNo: 'DD202608001',
    customerName: '广州市星河设备有限公司',
    contractNo: 'HT202608001',
    productName: '智能装配工作台',
    contractQuantity: 100,
    executionQuantity: 110,
    salesOwner: '王琳',
    createdAt: '2026-08-01 08:45',
    deliveryDate: '2026-08-20',
    overallStatus: 'partial',
    updatedAt: '2026-08-09 15:10',
    stages: {
      order: stage('completed', '2026-08-01 09:20'),
      technical: stage('completed', '2026-08-02 14:10'),
      material: stage('completed', '2026-08-04 10:30'),
      production: stage('partial', '2026-08-07 16:20'),
      inbound: stage('partial', '2026-08-08 11:40'),
      outbound: stage('partial', '2026-08-09 14:20'),
      payment: stage('overdue', '2026-08-09 15:10'),
      invoice: stage('pending'),
      afterSales: stage('pending'),
    },
  },
  {
    id: 'O002',
    orderNo: 'DD202608005',
    customerName: '佛山市华南智造有限公司',
    contractNo: 'HT202608005',
    productName: '精密控制柜',
    contractQuantity: 80,
    executionQuantity: 80,
    salesOwner: '陈敏',
    createdAt: '2026-08-02 10:18',
    deliveryDate: '2026-08-18',
    overallStatus: 'partial',
    updatedAt: '2026-08-09 10:05',
    stages: {
      order: stage('completed', '2026-08-02 11:00'),
      technical: stage('completed', '2026-08-03 15:20'),
      material: stage('completed', '2026-08-05 09:35'),
      production: stage('completed', '2026-08-08 17:10'),
      inbound: stage('partial', '2026-08-09 10:05'),
      outbound: stage('pending'),
      payment: stage('partial', '2026-08-03 10:00'),
      invoice: stage('pending'),
      afterSales: stage('pending'),
    },
  },
  {
    id: 'O003',
    orderNo: 'DD202608008',
    customerName: '深圳市远拓自动化有限公司',
    contractNo: 'HT202608008',
    productName: '自动化输送单元',
    contractQuantity: 100,
    executionQuantity: 100,
    salesOwner: '李杰',
    createdAt: '2026-08-03 09:12',
    deliveryDate: '2026-08-16',
    overallStatus: 'partial',
    updatedAt: '2026-08-09 11:15',
    stages: {
      order: stage('completed', '2026-08-03 09:40'),
      technical: stage('completed', '2026-08-04 16:30'),
      material: stage('completed', '2026-08-05 14:10'),
      production: stage('completed', '2026-08-07 18:20'),
      inbound: stage('completed', '2026-08-08 09:50'),
      outbound: stage('partial', '2026-08-09 11:15'),
      payment: stage('partial', '2026-08-05 10:30'),
      invoice: stage('pending'),
      afterSales: stage('pending'),
    },
  },
  {
    id: 'O004',
    orderNo: 'DD202608012',
    customerName: '东莞市启明工业科技有限公司',
    contractNo: 'HT202608012',
    productName: '工装夹具套件',
    contractQuantity: 50,
    executionQuantity: 50,
    salesOwner: '周航',
    createdAt: '2026-08-05 13:30',
    deliveryDate: '2026-08-25',
    overallStatus: 'pending',
    updatedAt: '2026-08-08 16:45',
    stages: {
      order: stage('partial', '2026-08-08 16:45'),
      technical: stage('pending'),
      material: stage('pending'),
      production: stage('pending'),
      inbound: stage('pending'),
      outbound: stage('pending'),
      payment: stage('pending'),
      invoice: stage('pending'),
      afterSales: stage('pending'),
    },
  },
  {
    id: 'O005',
    orderNo: 'DD202607026',
    customerName: '珠海市新锐机电有限公司',
    contractNo: 'HT202607026',
    productName: '电气控制模块',
    contractQuantity: 60,
    executionQuantity: 60,
    salesOwner: '王琳',
    createdAt: '2026-07-20 10:06',
    deliveryDate: '2026-08-01',
    overallStatus: 'partial',
    updatedAt: '2026-08-08 15:10',
    stages: {
      order: stage('completed', '2026-07-20 11:20'),
      technical: stage('completed', '2026-07-21 16:00'),
      material: stage('completed', '2026-07-23 09:30'),
      production: stage('completed', '2026-07-29 17:40'),
      inbound: stage('completed', '2026-07-30 11:10'),
      outbound: stage('completed', '2026-08-01 14:35'),
      payment: stage('partial', '2026-08-02 10:20'),
      invoice: stage('completed', '2026-08-03 09:45'),
      afterSales: stage('partial', '2026-08-08 15:10'),
    },
  },
  {
    id: 'O006',
    orderNo: 'DD202607018',
    customerName: '中山市汇达装备有限公司',
    contractNo: 'HT202607018',
    productName: '视觉检测工作站',
    contractQuantity: 30,
    executionQuantity: 30,
    salesOwner: '陈敏',
    createdAt: '2026-07-12 09:00',
    deliveryDate: '2026-07-30',
    overallStatus: 'completed',
    updatedAt: '2026-08-06 16:20',
    stages: {
      order: stage('completed', '2026-07-12 10:10'),
      technical: stage('completed', '2026-07-14 15:30'),
      material: stage('completed', '2026-07-16 09:15'),
      production: stage('completed', '2026-07-25 17:00'),
      inbound: stage('completed', '2026-07-26 10:40'),
      outbound: stage('completed', '2026-07-28 13:20'),
      payment: stage('completed', '2026-08-05 11:30'),
      invoice: stage('completed', '2026-08-06 16:20'),
      afterSales: stage('pending'),
    },
  },
  {
    id: 'O007',
    orderNo: 'DD202608016',
    customerName: '惠州市科锐制造有限公司',
    contractNo: 'HT202608016',
    productName: '伺服压装设备',
    contractQuantity: 40,
    executionQuantity: 40,
    salesOwner: '李杰',
    createdAt: '2026-08-06 14:15',
    deliveryDate: '2026-08-28',
    overallStatus: 'partial',
    updatedAt: '2026-08-09 09:25',
    stages: {
      order: stage('completed', '2026-08-06 15:10'),
      technical: stage('completed', '2026-08-07 10:30'),
      material: stage('partial', '2026-08-08 13:50'),
      production: stage('partial', '2026-08-09 09:25'),
      inbound: stage('pending'),
      outbound: stage('pending'),
      payment: stage('partial', '2026-08-07 14:00'),
      invoice: stage('pending'),
      afterSales: stage('pending'),
    },
  },
  {
    id: 'O008',
    orderNo: 'DD202608021',
    customerName: '江门市恒力机械有限公司',
    contractNo: 'HT202608021',
    productName: '非标测试治具',
    contractQuantity: 25,
    executionQuantity: 25,
    salesOwner: '周航',
    createdAt: '2026-08-08 11:40',
    deliveryDate: '2026-08-30',
    overallStatus: 'pending',
    updatedAt: '2026-08-09 08:55',
    stages: {
      order: stage('completed', '2026-08-08 14:20'),
      technical: stage('partial', '2026-08-09 08:55'),
      material: stage('pending'),
      production: stage('pending'),
      inbound: stage('pending'),
      outbound: stage('pending'),
      payment: stage('pending'),
      invoice: stage('pending'),
      afterSales: stage('pending'),
    },
  },
]

const createFields = (...fields: Array<[string, string]>): StageRecordField[] =>
  fields.map(([label, value]) => ({ label, value }))

const o001Records: Partial<Record<OrderStageKey, StageRecordsResponse>> = {
  order: {
    orderId: 'O001',
    orderNo: 'DD202608001',
    stage: 'order',
    currentStatus: 'completed',
    records: [
      {
        id: 'OR001',
        title: '订单确认',
        time: '2026-08-01 09:20',
        operator: '系统管理员',
        status: '已确认',
        fields: createFields(
          ['合同编号', 'HT202608001'],
          ['客户', '广州市星河设备有限公司'],
          ['确认说明', '合同、交付周期及付款条件已确认'],
        ),
      },
    ],
  },
  technical: {
    orderId: 'O001',
    orderNo: 'DD202608001',
    stage: 'technical',
    currentStatus: 'completed',
    records: [
      {
        id: 'TR001',
        title: '首次技术评审',
        time: '2026-08-02 10:15',
        operator: '技术部 · 刘工',
        status: '已评审',
        fields: createFields(['图纸版本', 'V1.0'], ['评审结论', '需调整两处安装孔位']),
      },
      {
        id: 'TR002',
        title: '技术确认',
        time: '2026-08-02 14:10',
        operator: '技术部 · 刘工',
        status: '已确认',
        fields: createFields(['图纸版本', 'V1.1'], ['确认结论', '技术资料齐全，可执行生产']),
      },
    ],
  },
  material: {
    orderId: 'O001',
    orderNo: 'DD202608001',
    stage: 'material',
    currentStatus: 'completed',
    progress: { label: '累计领料', current: '110', total: '110', suffix: '件' },
    records: [
      {
        id: 'MR001',
        title: '第1次领料',
        time: '2026-08-03 09:15',
        operator: '生产部 · 张伟',
        status: '已领料',
        fields: createFields(['数量', '60 件'], ['领料仓库', '原料仓 A区'], ['领料单号', 'LL20260803001']),
      },
      {
        id: 'MR002',
        title: '第2次领料',
        time: '2026-08-04 10:30',
        operator: '生产部 · 张伟',
        status: '已领料',
        fields: createFields(['数量', '50 件'], ['领料仓库', '原料仓 A区'], ['领料单号', 'LL20260804003']),
      },
    ],
  },
  production: {
    orderId: 'O001',
    orderNo: 'DD202608001',
    stage: 'production',
    currentStatus: 'partial',
    progress: { label: '累计生产', current: '80', total: '110', suffix: '件' },
    records: [
      {
        id: 'PR001',
        title: '第1生产批次',
        time: '2026-08-06 17:30',
        operator: '生产部 · 李强',
        status: '已完成',
        fields: createFields(['完成数量', '50 件'], ['生产线', '装配一线'], ['批次号', 'SC20260806001']),
      },
      {
        id: 'PR002',
        title: '第2生产批次',
        time: '2026-08-07 16:20',
        operator: '生产部 · 李强',
        status: '已完成',
        fields: createFields(['完成数量', '30 件'], ['生产线', '装配一线'], ['批次号', 'SC20260807002']),
      },
    ],
  },
  inbound: {
    orderId: 'O001',
    orderNo: 'DD202608001',
    stage: 'inbound',
    currentStatus: 'partial',
    progress: { label: '累计入库', current: '80', total: '110', suffix: '件' },
    records: [
      {
        id: 'IR001',
        title: '第1批入库',
        time: '2026-08-07 18:10',
        operator: '仓库 · 黄静',
        status: '已入库',
        fields: createFields(['数量', '50 件'], ['库位', '成品仓 C-01'], ['入库单号', 'RK20260807006']),
      },
      {
        id: 'IR002',
        title: '第2批入库',
        time: '2026-08-08 11:40',
        operator: '仓库 · 黄静',
        status: '已入库',
        fields: createFields(['数量', '30 件'], ['库位', '成品仓 C-01'], ['入库单号', 'RK20260808002']),
      },
    ],
  },
  outbound: {
    orderId: 'O001',
    orderNo: 'DD202608001',
    stage: 'outbound',
    currentStatus: 'partial',
    progress: { label: '累计发货', current: '50', total: '110', suffix: '件' },
    records: [
      {
        id: 'OB001',
        title: '第1次发货',
        time: '2026-08-05 10:20',
        operator: '仓库 · 黄静',
        status: '已发货',
        fields: createFields(['数量', '30 件'], ['物流公司', '顺丰'], ['物流单号', 'SF202608050018']),
      },
      {
        id: 'OB002',
        title: '第2次发货',
        time: '2026-08-08 15:30',
        operator: '仓库 · 黄静',
        status: '已发货',
        fields: createFields(['数量', '20 件'], ['物流公司', '顺丰'], ['物流单号', 'SF202608080026']),
      },
    ],
  },
  payment: {
    orderId: 'O001',
    orderNo: 'DD202608001',
    stage: 'payment',
    currentStatus: 'overdue',
    progress: { label: '累计收款', current: '90,000', total: '132,000', prefix: '¥' },
    records: [
      {
        id: 'PY001',
        title: '第1次收款',
        time: '2026-08-03 11:00',
        operator: '财务 · 赵雯',
        status: '已到账',
        fields: createFields(['收款金额', '¥50,000'], ['收款方式', '银行转账'], ['凭证号', 'SK20260803001']),
      },
      {
        id: 'PY002',
        title: '第2次收款',
        time: '2026-08-09 15:10',
        operator: '财务 · 赵雯',
        status: '已到账',
        fields: createFields(['收款金额', '¥40,000'], ['收款方式', '银行转账'], ['凭证号', 'SK20260809004']),
      },
    ],
  },
  invoice: {
    orderId: 'O001',
    orderNo: 'DD202608001',
    stage: 'invoice',
    currentStatus: 'pending',
    progress: { label: '累计开票', current: '0', total: '132,000', prefix: '¥' },
    records: [],
  },
  afterSales: {
    orderId: 'O001',
    orderNo: 'DD202608001',
    stage: 'afterSales',
    currentStatus: 'pending',
    records: [],
  },
}

const customRecords: Record<string, Partial<Record<OrderStageKey, StageRecordsResponse>>> = {
  O001: o001Records,
  O005: {
    afterSales: {
      orderId: 'O005',
      orderNo: 'DD202607026',
      stage: 'afterSales',
      currentStatus: 'partial',
      records: [
        {
          id: 'AS001',
          title: '外观异常退修任务',
          time: '2026-08-08 15:10',
          operator: '售后 · 林峰',
          status: '处理中',
          fields: createFields(['涉及数量', '3 件'], ['处理方式', '返厂退修'], ['预计完成', '2026-08-12']),
        },
      ],
    },
  },
}

const stageNames: Record<OrderStageKey, string> = {
  order: '订单确认',
  technical: '技术确认',
  material: '领料',
  production: '生产',
  inbound: '入库',
  outbound: '发货',
  payment: '收款',
  invoice: '开票',
  afterSales: '售后',
}

const createProgress = (
  order: OrderListItem,
  stageKey: OrderStageKey,
  status: BusinessStatusValue,
): StageProgress | undefined => {
  if (['order', 'technical', 'afterSales'].includes(stageKey)) {
    return undefined
  }

  const ratio = status === 'completed' ? 1 : status === 'partial' || status === 'overdue' ? 0.6 : 0

  if (stageKey === 'payment' || stageKey === 'invoice') {
    const total = order.executionQuantity * 1200
    return {
      label: stageKey === 'payment' ? '累计收款' : '累计开票',
      current: Math.round(total * ratio).toLocaleString('zh-CN'),
      total: total.toLocaleString('zh-CN'),
      prefix: '¥',
    }
  }

  return {
    label: `累计${stageNames[stageKey]}`,
    current: String(Math.round(order.executionQuantity * ratio)),
    total: String(order.executionQuantity),
    suffix: '件',
  }
}

const createDefaultRecordFields = (
  order: OrderListItem,
  stageKey: OrderStageKey,
  quantity: number,
): StageRecordField[] => {
  const amount = (order.executionQuantity * 1200 * 0.6).toLocaleString('zh-CN')

  const fields: Record<OrderStageKey, StageRecordField[]> = {
    order: createFields(['合同编号', order.contractNo], ['客户', order.customerName], ['确认说明', '订单资料已审核']),
    technical: createFields(['图纸版本', 'V1.0'], ['技术结论', '资料符合生产要求'], ['确认部门', '技术部']),
    material: createFields(['数量', `${quantity} 件`], ['领料仓库', '原料仓'], ['领料单号', `LL${order.orderNo.slice(2)}`]),
    production: createFields(['完成数量', `${quantity} 件`], ['生产线', '装配一线'], ['生产批次', `SC${order.orderNo.slice(2)}`]),
    inbound: createFields(['数量', `${quantity} 件`], ['库位', '成品仓'], ['入库单号', `RK${order.orderNo.slice(2)}`]),
    outbound: createFields(['数量', `${quantity} 件`], ['物流公司', '顺丰'], ['物流单号', `SF${order.orderNo.slice(2)}`]),
    payment: createFields(['收款金额', `¥${amount}`], ['收款方式', '银行转账'], ['登记部门', '财务部']),
    invoice: createFields(['开票金额', `¥${amount}`], ['发票类型', '增值税专用发票'], ['登记部门', '财务部']),
    afterSales: createFields(['任务类型', '客户反馈处理'], ['涉及数量', '1 件'], ['处理部门', '售后部']),
  }

  return fields[stageKey]
}

const createDefaultStageRecords = (
  order: OrderListItem,
  stageKey: OrderStageKey,
): StageRecordsResponse => {
  const stageSummary = order.stages[stageKey]
  const ratio = stageSummary.status === 'completed' ? 1 : 0.6
  const quantity = Math.max(1, Math.round(order.executionQuantity * ratio))
  const hasRecord = stageSummary.status !== 'pending'

  return {
    orderId: order.id,
    orderNo: order.orderNo,
    stage: stageKey,
    currentStatus: stageSummary.status,
    progress: createProgress(order, stageKey, stageSummary.status),
    records: hasRecord
      ? [
          {
            id: `${order.id}-${stageKey}-01`,
            title: `${stageNames[stageKey]}记录`,
            time: stageSummary.updatedAt ?? order.updatedAt,
            operator: `${stageNames[stageKey]}责任部门`,
            status: stageSummary.status === 'completed'
              ? '已完成'
              : stageSummary.status === 'overdue'
                ? '已逾期'
                : '进行中',
            fields: createDefaultRecordFields(order, stageKey, quantity),
          },
        ]
      : [],
  }
}

export const getMockStageRecords = (
  orderId: string,
  stageKey: OrderStageKey,
): StageRecordsResponse | undefined => {
  const order = orders.find((item) => item.id === orderId)

  if (!order) {
    return undefined
  }

  return customRecords[orderId]?.[stageKey] ?? createDefaultStageRecords(order, stageKey)
}

export const quantityChangesByOrder: Record<string, QuantityChangeRecord[]> = {
  O001: [
    {
      id: 'QC001',
      beforeQuantity: 100,
      afterQuantity: 110,
      reason: '客户追加10件备品，经销售和生产确认后调整执行数量',
      operator: '系统管理员',
      time: '2026-08-04 16:35',
    },
  ],
}

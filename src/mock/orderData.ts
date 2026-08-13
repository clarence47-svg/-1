import type {
  BusinessStatusValue,
  ContractDetail,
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
    orderNo: 'HT202608001',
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
    orderNo: 'HT202608005',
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
    orderNo: 'HT202608008',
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
    orderNo: 'HT202608012',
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
    orderNo: 'HT202607026',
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
    orderNo: 'HT202607018',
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
    orderNo: 'HT202608016',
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
    orderNo: 'HT202608021',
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

orders.forEach((order) => {
  order.orderNo = order.contractNo
})

const contractDetails: Record<string, ContractDetail> = {
  HT202608001: {
    contractNo: 'HT202608001',
    buyerName: '广州市星河设备有限公司',
    products: [
      { id: 'OP001-1', nameModel: '智能装配工作台 / OPM-A100', specification: '标准型', unitPrice: 1200, quantity: 80, amount: 96000 },
      { id: 'OP001-2', nameModel: '配套控制模块 / OPM-C20', specification: '增强型', unitPrice: 1800, quantity: 20, amount: 36000 },
    ],
    totalPrice: 132000,
    settlementMethod: '合同签订后预付30%，验收后付清尾款',
    deliveryDate: '2026-08-20',
  },
  HT202608005: {
    contractNo: 'HT202608005',
    buyerName: '佛山市华南智造有限公司',
    products: [{ id: 'OP002-1', nameModel: '精密控制柜 / CAB-80', specification: '800×600×2200mm', unitPrice: 1500, quantity: 80, amount: 120000 }],
    totalPrice: 120000,
    settlementMethod: '月结30天',
    deliveryDate: '2026-08-18',
  },
  HT202608008: {
    contractNo: 'HT202608008',
    buyerName: '深圳市远拓自动化有限公司',
    products: [{ id: 'OP003-1', nameModel: '自动化输送单元 / CONVEY-100', specification: '1000mm 模块', unitPrice: 800, quantity: 100, amount: 80000 }],
    totalPrice: 80000,
    settlementMethod: '预付50%，交付前付清',
    deliveryDate: '2026-08-16',
  },
  HT202608012: {
    contractNo: 'HT202608012',
    buyerName: '东莞市启明工业科技有限公司',
    products: [{ id: 'OP004-1', nameModel: '工装夹具套件 / TOOLING-50', specification: '定制组合', unitPrice: 900, quantity: 50, amount: 45000 }],
    totalPrice: 45000,
    settlementMethod: '验收合格后15日内付款',
    deliveryDate: '2026-08-25',
  },
  HT202607026: {
    contractNo: 'HT202607026',
    buyerName: '珠海市新锐机电有限公司',
    products: [
      { id: 'OP005-1', nameModel: '电气控制模块 / ECM-60', specification: '标准型', unitPrice: 1500, quantity: 50, amount: 75000 },
      { id: 'OP005-2', nameModel: '扩展控制模块 / ECM-E10', specification: '扩展型', unitPrice: 2500, quantity: 10, amount: 25000 },
    ],
    totalPrice: 100000,
    settlementMethod: '货到付款',
    deliveryDate: '2026-08-01',
  },
  HT202607018: {
    contractNo: 'HT202607018',
    buyerName: '中山市汇达装备有限公司',
    products: [
      { id: 'OP006-1', nameModel: '视觉检测工作站 / VISION-30', specification: '标准检测单元', unitPrice: 8000, quantity: 20, amount: 160000 },
      { id: 'OP006-2', nameModel: '视觉检测工作站 / VISION-PRO', specification: '高精度检测单元', unitPrice: 10000, quantity: 10, amount: 100000 },
    ],
    totalPrice: 260000,
    settlementMethod: '预付30%，发货前付60%，质保后付10%',
    deliveryDate: '2026-07-30',
  },
  HT202608016: {
    contractNo: 'HT202608016',
    buyerName: '惠州市科锐制造有限公司',
    products: [{ id: 'OP007-1', nameModel: '伺服压装设备 / SERVO-40', specification: '40kN', unitPrice: 1700, quantity: 40, amount: 68000 }],
    totalPrice: 68000,
    settlementMethod: '交付验收后付款',
    deliveryDate: '2026-08-28',
  },
  HT202608021: {
    contractNo: 'HT202608021',
    buyerName: '江门市恒力机械有限公司',
    products: [{ id: 'OP008-1', nameModel: '非标测试治具 / TEST-25', specification: '客户定制', unitPrice: 1280, quantity: 25, amount: 32000 }],
    totalPrice: 32000,
    settlementMethod: '合同签订后一次性付款',
    deliveryDate: '2026-08-30',
  },
  HT202608025: {
    contractNo: 'HT202608025',
    buyerName: '佛山市联创自动化有限公司',
    products: [{ id: 'OP025-1', nameModel: '智能检测治具 / FIXTURE-60', specification: '客户定制', unitPrice: 1500, quantity: 60, amount: 90000 }],
    totalPrice: 90000,
    settlementMethod: '预付30%，交付验收后付清',
    deliveryDate: '2026-08-24',
  },
  HT202608028: {
    contractNo: 'HT202608028',
    buyerName: '深圳市拓维科技有限公司',
    products: [{ id: 'OP028-1', nameModel: '自动锁螺丝机 / LOCK-40', specification: '四轴标准型', unitPrice: 3200, quantity: 40, amount: 128000 }],
    totalPrice: 128000,
    settlementMethod: '预付40%，发货前付清',
    deliveryDate: '2026-08-22',
  },
  HT202608030: {
    contractNo: 'HT202608030',
    buyerName: '东莞市智造装备有限公司',
    products: [
      { id: 'OP030-1', nameModel: '高速分拣模块 / SORT-90', specification: '标准分拣单元', unitPrice: 2000, quantity: 80, amount: 160000 },
      { id: 'OP030-2', nameModel: '视觉识别组件 / SORT-V10', specification: '高速视觉版', unitPrice: 3800, quantity: 10, amount: 38000 },
    ],
    totalPrice: 198000,
    settlementMethod: '合同签订后预付50%，验收后付清',
    deliveryDate: '2026-08-18',
  },
  HT202608032: {
    contractNo: 'HT202608032',
    buyerName: '惠州市精工制造有限公司',
    products: [{ id: 'OP032-1', nameModel: '伺服测试平台 / SERVO-TEST-70', specification: '70工位', unitPrice: 1800, quantity: 70, amount: 126000 }],
    totalPrice: 126000,
    settlementMethod: '月结30天',
    deliveryDate: '2026-08-26',
  },
  HT202608036: {
    contractNo: 'HT202608036',
    buyerName: '东莞市宏达自动化有限公司',
    products: [{ id: 'OP036-1', nameModel: '铝型材装配平台 / FRAME-36', specification: '6063-T5 定制型', unitPrice: 2100, quantity: 36, amount: 75600 }],
    totalPrice: 75600,
    settlementMethod: '货到验收后付款',
    deliveryDate: '2026-08-29',
  },
  HT202607011: {
    contractNo: 'HT202607011',
    buyerName: '深圳市鼎盛工业有限公司',
    products: [{ id: 'OP011-1', nameModel: '高精度定位平台 / POSITION-50', specification: '重复定位精度 ±0.02mm', unitPrice: 3000, quantity: 50, amount: 150000 }],
    totalPrice: 150000,
    settlementMethod: '合同签订后预付30%，交付后付清',
    deliveryDate: '2026-07-25',
  },
}

orders.forEach((order) => {
  const detail = contractDetails[order.contractNo]
  if (detail) {
    Object.assign(order, {
      products: detail.products,
      totalPrice: detail.totalPrice,
      settlementMethod: detail.settlementMethod,
    })
  }
})

export const getContractDetailByNo = (contractNo: string): ContractDetail | undefined => {
  const order = orders.find((item) => item.contractNo === contractNo)
  if (order?.products?.length && order.totalPrice !== undefined && order.settlementMethod) {
    return {
      contractNo: order.contractNo,
      buyerName: order.customerName,
      products: order.products,
      totalPrice: order.totalPrice,
      settlementMethod: order.settlementMethod,
      deliveryDate: order.deliveryDate,
    }
  }
  return contractDetails[contractNo]
}

const createFields = (...fields: Array<[string, string]>): StageRecordField[] =>
  fields.map(([label, value]) => ({ label, value }))

const o001Records: Partial<Record<OrderStageKey, StageRecordsResponse>> = {
  order: {
    orderId: 'O001',
    orderNo: 'HT202608001',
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
    orderNo: 'HT202608001',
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
    orderNo: 'HT202608001',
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
    orderNo: 'HT202608001',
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
    orderNo: 'HT202608001',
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
    orderNo: 'HT202608001',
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
    orderNo: 'HT202608001',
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
    orderNo: 'HT202608001',
    stage: 'invoice',
    currentStatus: 'pending',
    progress: { label: '累计开票', current: '0', total: '132,000', prefix: '¥' },
    records: [],
  },
  afterSales: {
    orderId: 'O001',
    orderNo: 'HT202608001',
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
      orderNo: 'HT202607026',
      stage: 'afterSales',
      currentStatus: 'partial',
      records: [
        {
          id: 'AS001',
          title: '外观异常退修任务',
          time: '2026-08-08 15:10',
          operator: '售后 · 林峰',
          status: '处理中',
          sourceLabel: '售后返修',
          fields: createFields(['涉及数量', '3 件'], ['处理方式', '返厂退修'], ['预计完成', '2026-08-12']),
        },
      ],
    },
  },
}

export const upsertAfterSalesOrderRecord = (payload: {
  orderId: string
  orderNo: string
  afterSalesId: string
  title: string
  time: string
  operator: string
  status: string
  quantity: number
  type: string
  currentStatus: BusinessStatusValue
}): void => {
  const order = orders.find((item) => item.id === payload.orderId)
  if (order) {
    order.stages.afterSales = stage(payload.currentStatus, payload.time)
    order.updatedAt = payload.time
  }

  const records = customRecords[payload.orderId]?.afterSales?.records ?? []
  const record: StageRecordsResponse['records'][number] = {
    id: payload.afterSalesId,
    title: payload.title,
    time: payload.time,
    operator: payload.operator,
    status: payload.status,
    sourceLabel: payload.type.includes('补货') ? '售后补货' : '售后返修',
    fields: createFields(['售后类型', payload.type], ['售后数量', `${payload.quantity} 件`], ['售后单号', payload.afterSalesId]),
  }
  const nextRecords = [record, ...records.filter((item) => item.id !== payload.afterSalesId)]
  customRecords[payload.orderId] = {
    ...customRecords[payload.orderId],
    afterSales: {
      orderId: payload.orderId,
      orderNo: payload.orderNo,
      stage: 'afterSales',
      currentStatus: payload.currentStatus,
      records: nextRecords,
    },
  }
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

  const response = customRecords[orderId]?.[stageKey] ?? createDefaultStageRecords(order, stageKey)
  return { ...response, orderNo: order.contractNo }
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

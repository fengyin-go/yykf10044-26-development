import { listRows, saveRows } from '@/data/local-store'
import type {
  ActionRecheckOutlook,
  EntryRow,
  RootFailureInput,
  RootSampleInput,
  RootTodo,
} from '@/data/types'

// 根检补验：田间拆不开根团时不写正常数据，改由手机表单登记未测原因并开出补验单。
// 补验单从 N31 节点接续到移栽试办，运输和最终接栽分别核定；最终接栽必须等拆包实测。
const ORDER_KEY = 'root-order'
const SAMPLE_KEY = 'root-sample'
const TODO_KEY = 'root-todo'
const TRANSPLANT_KEY = 'root-transplant'

export const CHAIN = 'N31'
export const ORDER_STATUS = {
  created: '待补验',
  trial: '运输已办',
  retested: '已核定',
  done: '已完成',
  revoked: '已撤回',
}

export function nowStamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function shiftHours(stamp: string, hours: number): string {
  const date = new Date(stamp.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return stamp
  date.setHours(date.getHours() + hours)
  return nowStamp(date)
}

export function normalizeDepthCm(raw: string): number | null {
  const text = raw.trim()
  if (!text || /正常|合格|无/.test(text)) return null
  const match = text.match(/\d+(?:\.\d+)?/)
  if (!match) return null
  const numeric = Number.parseFloat(match[0])
  if (!Number.isFinite(numeric) || numeric <= 0) return null
  return text.match(/毫米|mm/i) ? numeric / 10 : numeric
}

export function depthLabel(cm: number): string {
  return `${Number.isInteger(cm) ? cm : cm.toFixed(1)} 厘米`
}

export function normalizeSeal(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toUpperCase()
}

export function sameSeal(left: string, right: string): boolean {
  const a = normalizeSeal(left)
  const b = normalizeSeal(right)
  return a !== '' && a === b
}

function nextId(rows: EntryRow[]): number {
  return Math.max(0, ...rows.map((row) => Number(row.id) || 0)) + 1
}

function upsertTodo(order: EntryRow, content: string, reason: string): void {
  const todos = listRows(TODO_KEY)
  const existing = todos.find(
    (row) => row['补验单号'] === order['补验单号'] && row['待办内容'] === content && row.status === '待处理',
  )
  if (existing) {
    saveRows(
      TODO_KEY,
      todos.map((row) =>
        row === existing ? { ...row, '原因': reason, '复验要求': order['复验要求'], '更新时间': nowStamp() } : row,
      ),
    )
    return
  }
  saveRows(TODO_KEY, [
    ...todos,
    {
      id: nextId(todos),
      status: '待处理',
      pending: true,
      abnormal: true,
      '补验单号': order['补验单号'],
      '苗木编号': order['苗木编号'],
      '根团编号': order['根团编号'],
      '待办内容': content,
      '原因': reason,
      '复验要求': order['复验要求'],
      '更新时间': nowStamp(),
    },
  ])
}

function resolveTodos(orderNo: string): void {
  saveRows(
    TODO_KEY,
    listRows(TODO_KEY).map((row) =>
      row['补验单号'] === orderNo && row.status === '待处理'
        ? { ...row, status: '已处理', pending: false, abnormal: false, '复验要求': '已复验', '更新时间': nowStamp() }
        : row,
    ),
  )
}

export function findOrder(id: number): EntryRow | undefined {
  return listRows(ORDER_KEY).find((row) => Number(row.id) === Number(id))
}

export function listOrders(): EntryRow[] {
  return listRows(ORDER_KEY)
}

export function listSamples(orderId: number): EntryRow[] {
  return listRows(SAMPLE_KEY)
    .filter((row) => Number(row['补验单号'] ?? 0) === Number(orderId))
    .sort((a, b) => String(a['检查时间']).localeCompare(String(b['检查时间'])))
}

export function listRootTodos(): RootTodo[] {
  return listRows(TODO_KEY)
    .slice()
    .sort((a, b) => (a.status === b.status ? 0 : a.status === '待处理' ? -1 : 1))
    .map((row) => ({
      id: Number(row.id),
      seedling: String(row['苗木编号'] ?? ''),
      status: String(row.status ?? ''),
      reason: String(row['原因'] ?? ''),
      evidence: String(row['待办内容'] ?? ''),
      pending_retest: String(row['复验要求'] ?? ''),
    }))
}

function updateOrder(id: number, patch: Record<string, string | number | boolean>): EntryRow {
  const rows = listRows(ORDER_KEY)
  const index = rows.findIndex((row) => Number(row.id) === Number(id))
  if (index < 0) throw new Error(`没有找到编号为 ${id} 的根检补验单`)
  const updated = { ...rows[index], ...patch }
  const next = [...rows]
  next[index] = updated
  saveRows(ORDER_KEY, next)
  return updated
}

/** 手机表单：现场没有合格根样时登记无法观察原因，开出移栽根检补验单。 */
export function createRootFailure(input: RootFailureInput): EntryRow {
  const seedling = input.seedling.trim()
  const rootBag = input.root_bag.trim()
  const reason = input.failure_reason.trim()
  const seal = input.field_seal.trim()
  if (!seedling) throw new Error('请填写苗木编号')
  if (!rootBag) throw new Error('请填写根团编号')
  if (!reason) throw new Error('请说明无法观察的原因')
  if (/^0+(?:\.0+)?\s*(?:厘米|cm)?$/i.test(reason) || /^正常$/.test(reason)) {
    throw new Error('无法观察不能写成「0」或「正常」数据，请写清原因')
  }
  if (!seal) throw new Error('请填写现场根团封签编号')
  const duplicate = listRows(ORDER_KEY).find(
    (row) => row['苗木编号'] === seedling && row['根团编号'] === rootBag && row.status !== ORDER_STATUS.done,
  )
  if (duplicate) throw new Error(`${seedling} 的 ${rootBag} 已有未完成的根检补验单`)
  const rows = listRows(ORDER_KEY)
  const id = nextId(rows)
  const order: EntryRow = {
    id,
    status: ORDER_STATUS.created,
    pending: true,
    abnormal: true,
    '补验单号': `RC-${String(id).padStart(4, '0')}`,
    '苗木编号': seedling,
    '根团编号': rootBag,
    '现场封签编号': seal,
    '未测原因': reason,
    '登记时间': input.attempted_at || nowStamp(),
    '登记人': input.checker.trim(),
    '接续节点': CHAIN,
    '运输状态': '未判断',
    '接栽状态': '未判断',
    '封签核对': '未核对',
    '实测根深': '',
    '原根深': '',
    '核定依据': '',
    '复验要求': '拆包后核对封签并实测根深',
    '附注': input.note?.trim() ?? '',
  }
  saveRows(ORDER_KEY, [...rows, order])
  upsertTodo(order, '移栽前根检缺失，等待拆包补验', reason)
  return order
}

/** 移栽人员在试办中接续 N31：先办运输，最终接栽必须等拆包实测。 */
export function startTrial(id: number, handler = ''): EntryRow {
  const order = findOrder(id)
  if (!order) throw new Error('根检补验单不存在')
  if (order.status !== ORDER_STATUS.created) {
    throw new Error(`补验单当前状态「${order.status}」，不能重复接续 N31`)
  }
  const updated = updateOrder(id, {
    status: ORDER_STATUS.trial,
    '运输状态': '已办（可移库）',
    '接栽状态': '待处理包裹',
    '接栽人': handler.trim(),
    '复验要求': '最终接栽前须拆包、核对封签并实测根深',
  })
  const records = listRows(TRANSPLANT_KEY)
  saveRows(TRANSPLANT_KEY, [
    ...records,
    {
      id: nextId(records),
      status: '运输已办',
      pending: true,
      abnormal: false,
      '补验单号': order['补验单号'],
      '苗木编号': order['苗木编号'],
      '根团编号': order['根团编号'],
      '阶段': '试移库',
      '核定结果': `运输可办；${order['苗木编号']} 的 ${order['根团编号']} 须先处理包裹才能查根`,
      '接栽人': handler.trim() || '待指派',
      '核定依据': '',
      '登记时间': nowStamp(),
    },
  ])
  upsertTodo(updated, '最终接栽前需拆包实测根深', '根团包裹未拆，没有本次实测根深')
  return updated
}

/** 另一页补登较早的旧根检：只作原根深追溯，不算这次实测。 */
export function addOldSample(orderId: number, input: RootSampleInput): EntryRow {
  const order = findOrder(orderId)
  if (!order) throw new Error('根检补验单不存在')
  if (!sameSeal(input.seal, String(order['现场封签编号'] ?? ''))) {
    throw new Error(`封签编号与现场封签 ${order['现场封签编号']} 不一致，不能证明是同一根团`)
  }
  const depth = normalizeDepthCm(input.depth)
  if (depth === null) throw new Error('旧根检要填写正数根深，测不出来就登记未测原因')
  const rows = listRows(SAMPLE_KEY)
  const sample: EntryRow = {
    id: nextId(rows),
    status: '旧根检',
    pending: false,
    abnormal: false,
    '补验单号': orderId,
    '苗木编号': order['苗木编号'],
    '根团编号': order['根团编号'],
    '封签编号': input.seal.trim(),
    '根深': depthLabel(depth),
    '检查时间': input.checked_at || nowStamp(),
    '来源': '较早根检（另一页）',
    '封签核对': '未核对',
    '相符': '待核对',
    '是否本次实测': false,
    '迟到': false,
    '原未测原因': '',
    '附注': input.note?.trim() ?? '',
  }
  saveRows(SAMPLE_KEY, [...rows, sample])
  updateOrder(orderId, { '原根深': depthLabel(depth) })
  return sample
}

/** 后台收到同株同一根团的迟到根检：带封签号和原深度，先登记、待核对。 */
export function addLateCheck(orderId: number, input: RootSampleInput): EntryRow {
  const order = findOrder(orderId)
  if (!order) throw new Error('根检补验单不存在')
  if (!sameSeal(input.seal, String(order['现场封签编号'] ?? ''))) {
    throw new Error(`迟到根检的封签 ${input.seal} 与现场封签 ${order['现场封签编号']} 不一致`)
  }
  const depth = normalizeDepthCm(input.depth)
  if (depth === null) throw new Error('迟到根检要带原根深，不能写成 0')
  const checkedAt = input.checked_at || shiftHours(nowStamp(), -2)
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(checkedAt) || Number.isNaN(new Date(checkedAt.replace(' ', 'T')).getTime())) {
    throw new Error('迟到根检的检查时间格式应为 YYYY-MM-DD HH:mm')
  }
  if (checkedAt >= nowStamp()) throw new Error('迟到根检的检查时间必须早于收到时间')
  const rows = listRows(SAMPLE_KEY)
  const sample: EntryRow = {
    id: nextId(rows),
    status: '迟到根检',
    pending: true,
    abnormal: true,
    '补验单号': orderId,
    '苗木编号': order['苗木编号'],
    '根团编号': order['根团编号'],
    '封签编号': input.seal.trim(),
    '根深': depthLabel(depth),
    '检查时间': checkedAt,
    '来源': '迟到根检',
    '封签核对': '未核对',
    '相符': '待核对',
    '是否本次实测': false,
    '迟到': true,
    '原未测原因': '',
    '附注': input.note?.trim() ?? `收到时间 ${nowStamp()}`,
  }
  saveRows(SAMPLE_KEY, [...rows, sample])
  updateOrder(orderId, { '原根深': depthLabel(depth), '迟到根检': sample['根深'] })
  return sample
}

/** 核对封签：编号一致才证明较早的根样与迟到根检相符。 */
export function verifySeal(orderId: number): EntryRow {
  const order = findOrder(orderId)
  if (!order) throw new Error('根检补验单不存在')
  const samples = listSamples(orderId)
  if (!samples.length) throw new Error('还没有可核对的根样，请先登记旧根检或迟到根检')
  const mismatch = samples.find((row) => !sameSeal(String(row['封签编号'] ?? ''), String(order['现场封签编号'] ?? '')))
  if (mismatch) throw new Error(`根样封签 ${mismatch['封签编号']} 与现场封签不一致，不能证明相符`)
  saveRows(
    SAMPLE_KEY,
    listRows(SAMPLE_KEY).map((row) =>
      Number(row['补验单号']) === Number(orderId)
        ? { ...row, '封签核对': '已核对', '相符': '是', status: row['来源'] === '迟到根检' ? '已核对' : row.status, pending: false, abnormal: false }
        : row,
    ),
  )
  return updateOrder(orderId, { '封签核对': '已核对', '复验要求': '封签已核对，可拆包复验根深' })
}

/** 拆包后复验：同一封签、实测根深，才把本次核定落到这张补验单上。 */
export function retestAfterUnpack(orderId: number, input: RootSampleInput): EntryRow {
  const order = findOrder(orderId)
  if (!order) throw new Error('根检补验单不存在')
  if (order.status === ORDER_STATUS.done) throw new Error('补验单已完成，不能再复验')
  if (order['封签核对'] !== '已核对') {
    throw new Error('封签编号尚未核对，不能证明与较早根样相符')
  }
  if (!sameSeal(input.seal, String(order['现场封签编号'] ?? ''))) {
    throw new Error(`复验封签 ${input.seal} 与现场封签不一致`)
  }
  const depth = normalizeDepthCm(input.depth)
  if (depth === null) throw new Error('拆包后要填实测根深；测不出来请继续保留未测原因')
  const rows = listRows(SAMPLE_KEY)
  const priorFailure = String(order['未测原因'] ?? '')
  const sample: EntryRow = {
    id: nextId(rows),
    status: '已复验',
    pending: false,
    abnormal: false,
    '补验单号': orderId,
    '苗木编号': order['苗木编号'],
    '根团编号': order['根团编号'],
    '封签编号': input.seal.trim(),
    '根深': depthLabel(depth),
    '检查时间': input.checked_at || nowStamp(),
    '来源': '拆包复验',
    '封签核对': '已核对',
    '相符': '是',
    '是否本次实测': true,
    '迟到': false,
    '原未测原因': priorFailure,
    '附注': input.note?.trim() ?? '',
  }
  saveRows(SAMPLE_KEY, [...rows, sample])
  const evidence = `拆包复验实测 ${depthLabel(depth)}，封签 ${order['现场封签编号']} 已核对`
  const updated = updateOrder(orderId, {
    status: ORDER_STATUS.retested,
    '实测根深': depthLabel(depth),
    '核定依据': evidence,
    '接栽状态': '可办（已有本次实测）',
    '复验要求': '无，待最终接栽',
  })
  resolveTodos(String(order['补验单号']))
  return updated
}

/** 最终接栽：只认拆包复验的本次实测根深，旧根深仅作追溯。 */
export function completeFinal(orderId: number): EntryRow {
  const order = findOrder(orderId)
  if (!order) throw new Error('根检补验单不存在')
  if (!order['实测根深']) {
    throw new Error('根团尚未拆包实测，不能用旧根深办最终接栽')
  }
  if (order.status === ORDER_STATUS.done) throw new Error('最终接栽已登记')
  if (order['运输状态'] === '未判断') throw new Error('请先接续 N31 办理试移库')
  const updated = updateOrder(orderId, {
    status: ORDER_STATUS.done,
    pending: false,
    abnormal: false,
    '接栽状态': '已完成',
    '复验要求': '无（已完成最终接栽）',
  })
  const records = listRows(TRANSPLANT_KEY)
  saveRows(TRANSPLANT_KEY, [
    ...records,
    {
      id: nextId(records),
      status: '已完成',
      pending: false,
      abnormal: false,
      '补验单号': order['补验单号'],
      '苗木编号': order['苗木编号'],
      '根团编号': order['根团编号'],
      '阶段': '最终接栽',
      '核定结果': '最终接栽完成',
      '核定依据': order['核定依据'],
      '原根深': order['原根深'],
      '登记时间': nowStamp(),
    },
  ])
  resolveTodos(String(order['补验单号']))
  return updated
}

/** 带出核定面板：运输、最终接栽分别办到哪一步，用了哪项证据，还差什么复验。 */
export function recheckOutlook(orderId: number): ActionRecheckOutlook {
  const order = findOrder(orderId)
  if (!order) throw new Error('根检补验单不存在')
  const samples = listSamples(orderId)
  const measured = samples.some((row) => row['是否本次实测'] === true)
  const transport = String(order['运输状态'] ?? '未判断')
  let final = String(order['接栽状态'] ?? '未判断')
  if (order.status === ORDER_STATUS.done) final = '已完成'
  else if (measured) final = '可办（已有本次实测）'
  else if (transport !== '未判断') final = '待拆包补验'
  const evidence = String(order['核定依据'] ?? '')
  const pending = String(order['复验要求'] ?? '')
  let next = '到移栽试办接续 N31'
  if (order.status === ORDER_STATUS.trial) next = '拆包、核对封签后复验根深'
  if (order.status === ORDER_STATUS.retested) next = '办理最终接栽'
  if (order.status === ORDER_STATUS.done) next = '核定已完成，可回查原未测原因、原根深与本次实测'
  return {
    seedling: String(order['苗木编号'] ?? ''),
    status: String(order.status ?? ''),
    transport,
    final,
    evidence,
    measured_this_time: measured,
    pending_retest: pending,
    next,
  }
}

export function listTrialRecords(): EntryRow[] {
  return listRows(TRANSPLANT_KEY)
}

/** 与根系检查模块一起回到初始示例数据。 */
export function resetRootRecheck(): void {
  saveRows(ORDER_KEY, [])
  saveRows(SAMPLE_KEY, [])
  saveRows(TODO_KEY, [])
  saveRows(TRANSPLANT_KEY, [])
}

export function getOrderSamples(orderId: number): EntryRow[] {
  return listSamples(orderId)
}

export function getOrders(): EntryRow[] {
  return listOrders()
}

export function getTodos(): RootTodo[] {
  return listRootTodos()
}
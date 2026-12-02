/** 工作台的记录、分页结果与操作回执。 */

export type EntryRow = {
  id: number
  status: string
  pending: boolean
  abnormal: boolean
  [field: string]: string | number | boolean
}

export type ModuleMeta = {
  key: string
  name: string
  entity: string
  desc: string
  fields: string[]
  statuses: string[]
  actions: string[]
  actionTargets: Record<string, string>
  hold?: { action: string; source: string; match_field: string; source_status: string; message: string } | null
  metrics: string[]
}

export type PageResult = {
  items: EntryRow[]
  total: number
  page: number
  size: number
}

export type ActionResult = {
  ok: boolean
  message: string
}

/** 手机端「登记未能查根」的提交内容。 */
export type RootFailureInput = {
  seedling: string
  root_bag: string
  attempted_at: string
  failure_reason: string
  field_seal: string
  checker: string
  note?: string
}

/** 另一页补登的旧根样，或拆包后的复验。 */
export type RootSampleInput = {
  seedling: string
  root_bag: string
  seal: string
  depth: string
  checked_at: string
  note?: string
}

/** 移栽补验核定面板：分别说明运输、最终接栽能办到哪一步。 */
export type ActionRecheckOutlook = {
  seedling: string
  /** 补验单当前状态：待补验 / 已核定 / 已完成 */
  status: string
  transport: string
  final: string
  /** 本次核定实际采用的证据；还没有核定依据时为空。 */
  evidence: string
  /** 是否把旧根样误当成这次实测。 */
  measured_this_time: boolean
  /** 尚需怎样复验。 */
  pending_retest: string
  next: string
}

/** 根系检查待办里的一条：无法核定的补验单同步到这里。 */
export type RootTodo = {
  id: number
  seedling: string
  status: string
  reason: string
  evidence: string
  pending_retest: string
}

export type OverviewResult = {
  cards: { label: string; value: number }[]
  modules: { name: string; created: number; pending: number; abnormal: number }[]
}

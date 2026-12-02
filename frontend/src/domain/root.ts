import type { EntryRow } from '@/data/types'
import { normalizeDepthCm } from './root-recheck'

export const MODULE = 'root'
export const ENTITY = '根系检查'
export const NAME = '根系检查'
export const OPERATION_TERM = "确认根系"
export const FIELDS = ["检查日期", "根系深度", "须根密度", "病害迹象", "登记编号", "负责人", "附注"]
export const REQUIRED_FIELDS = ["检查日期", "根系深度", "须根密度"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认根系": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

export function validate(values: Record<string, string>): string[] {
  const missing = REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
  if (missing.length) return missing
  // 现场没有合格根样时走手机表单说明原因；根系深度不能填 0 冒充正常数据。
  if (normalizeDepthCm(values["根系深度"]) === null) {
    return ["根系深度（无法观察请用手机表单登记未测原因，不能写成 0 或正常）"]
  }
  return []
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function isMeasured(row: EntryRow): boolean {
  return row.status === "已确认" && normalizeDepthCm(String(row["根系深度"] ?? '')) !== null
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}
<template>
  <section class="page recheck-page" data-testid="root-recheck">
    <header class="page-head">
      <div>
        <h2>根系检查补验</h2>
        <p class="page-desc">
          现场拆不开根团时用手机表单登记未测原因，开出移栽根检补验单；移栽人员从 N31 接续试办，
          拆包实测后才办最终接栽。旧根检只作原根深追溯，不算本次实测。
        </p>
      </div>
      <div class="page-actions">
        <button class="btn primary" data-testid="open-phone-form" type="button" @click="openPhone">
          手机登记未能查根
        </button>
        <button class="btn" data-testid="open-trial" type="button" @click="openTrialDialog">
          移栽试办（接续 N31）
        </button>
      </div>
    </header>

    <p v-if="errorMessage" class="error-text" data-testid="recheck-error">{{ errorMessage }}</p>
    <p v-if="notice" class="notice-text" data-testid="recheck-notice">{{ notice }}</p>

    <h3 class="block-title">移栽根检补验单</h3>
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>补验单号</th>
            <th>苗木编号</th>
            <th>根团编号</th>
            <th>接续节点</th>
            <th>现场封签编号</th>
            <th>未测原因</th>
            <th>原根深</th>
            <th>本次实测</th>
            <th>状态</th>
            <th>核定操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in orders" :key="String(order.id)" :data-testid="`order-${order.id}`" :data-status="String(order.status)">
            <td>{{ order['补验单号'] }}</td>
            <td>{{ order['苗木编号'] }}</td>
            <td>{{ order['根团编号'] }}</td>
            <td>{{ order['接续节点'] }}</td>
            <td>{{ order['现场封签编号'] }}</td>
            <td :class="{ muted: !order['未测原因'] }">{{ order['未测原因'] || '无（不是未测）' }}</td>
            <td>{{ order['原根深'] || '—' }}</td>
            <td :class="{ muted: !order['实测根深'] }">{{ order['实测根深'] || '未拆包，无本次实测' }}</td>
            <td>{{ order.status }}</td>
            <td class="row-actions">
              <button class="link" type="button" :data-testid="`open-order-${order.id}`" @click="selectOrder(order)">
                核定详情
              </button>
              <button
                v-if="order.status === '待补验'"
                class="link"
                type="button"
                :data-testid="`trial-${order.id}`"
                @click="runTrial(Number(order.id))"
              >
                试移库
              </button>
              <button
                v-if="order.status === '待补验' || order.status === '运输已办'"
                class="link"
                type="button"
                :data-testid="`late-${order.id}`"
                @click="openLate(order)"
              >
                补录迟到根检
              </button>
              <button
                v-if="!order['原根深']"
                class="link"
                type="button"
                :data-testid="`old-${order.id}`"
                @click="openOld(order)"
              >
                补登旧根检（另一页）
              </button>
              <button
                class="link"
                type="button"
                :data-testid="`ground-${order.id}`"
                @click="openGround(order)"
              >
                拆包复验
              </button>
            </td>
          </tr>
          <tr v-if="!orders.length">
            <td colspan="10" class="empty-state" data-testid="recheck-empty">
              还没有补验单，现场无法查根时请先用手机表单登记未测原因
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <section v-if="selectedId" class="recheck-panel" data-testid="recheck-panel">
      <header class="panel-head">
        <h3>{{ order?.['补验单号'] }}</h3>
        <div class="page-actions">
          <button v-if="order?.['封签核对'] !== '已核对'" class="btn" data-testid="verify-seal" type="button" @click="runVerifySeal">
            核对封签编号
          </button>
          <button
            v-if="order?.['实测根深'] && order?.status !== '已完成'"
            class="btn primary"
            data-testid="final-transplant"
            type="button"
            @click="runFinal"
          >
            办理最终接栽
          </button>
        </div>
      </header>

      <dl class="recheck-facts">
        <div><dt>未测原因</dt><dd>{{ order?.['未测原因'] || '无（不是未测）' }}</dd></div>
        <div><dt>原根深</dt><dd>{{ order?.['原根深'] || '—' }}</dd></div>
        <div><dt>本次实测</dt><dd>{{ order?.['实测根深'] || '未拆包，不能显示成本次已实测' }}</dd></div>
        <div><dt>封签核对</dt><dd>{{ order?.['封签核对'] }}</dd></div>
        <div><dt>核定依据</dt><dd>{{ order?.['核定依据'] || '还没有核定依据' }}</dd></div>
        <div><dt>复验要求</dt><dd>{{ order?.['复验要求'] }}</dd></div>
      </dl>

      <div class="outlook-row">
        <article class="outlook-card">
          <span class="stat-label">运输</span>
          <strong>{{ outlook?.transport }}</strong>
        </article>
        <article class="outlook-card">
          <span class="stat-label">最终接栽</span>
          <strong>{{ outlook?.final }}</strong>
        </article>
        <article class="outlook-card">
          <span class="stat-label">本次核定证据</span>
          <strong>{{ outlook?.evidence || '无本次实测证据' }}</strong>
        </article>
        <article class="outlook-card">
          <span class="stat-label">下一步</span>
          <strong>{{ outlook?.next }}</strong>
        </article>
      </div>

      <h4 class="block-title">根样记录</h4>
      <table class="data-table" data-testid="sample-table">
        <thead>
          <tr>
            <th>来源</th>
            <th>封签编号</th>
            <th>根深</th>
            <th>检查时间</th>
            <th>封签核对</th>
            <th>相符</th>
            <th>是否本次实测</th>
            <th>原未测原因</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="sample in samples" :key="String(sample.id)" :data-testid="`sample-${sample.id}`">
            <td>{{ sample['来源'] }}</td>
            <td>{{ sample['封签编号'] }}</td>
            <td>{{ sample['根深'] }}</td>
            <td>{{ sample['检查时间'] }}</td>
            <td>{{ sample['封签核对'] }}</td>
            <td>{{ sample['相符'] }}</td>
            <td>{{ sample['是否本次实测'] ? '是' : '否' }}</td>
            <td>{{ sample['原未测原因'] || '—' }}</td>
          </tr>
          <tr v-if="!samples.length">
            <td colspan="8" class="empty-state">还没有登记任何根样，旧根检与迟到根检都不算本次实测</td>
          </tr>
        </tbody>
      </table>
    </section>

    <h3 class="block-title">根系检查待办</h3>
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr><th>苗木编号</th><th>状态</th><th>待办</th><th>原因</th><th>复验要求</th></tr>
        </thead>
        <tbody>
          <tr v-for="todo in todos" :key="todo.id" :data-testid="`todo-${todo.id}`" :data-status="todo.status">
            <td>{{ todo.seedling }}</td>
            <td>{{ todo.status }}</td>
            <td>{{ todo.evidence }}</td>
            <td>{{ todo.reason }}</td>
            <td>{{ todo.pending_retest }}</td>
          </tr>
          <tr v-if="!todos.length">
            <td colspan="5" class="empty-state" data-testid="todo-empty">没有待处理的根系检查待办</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="dialog === 'phone'" class="modal-backdrop" data-testid="phone-modal">
      <form class="modal" @submit.prevent="submitPhone">
        <h3>手机登记：未能查根</h3>
        <p class="page-desc">现场没有合格根样时说明无法观察原因，不填根深；提交后生成移栽根检补验单。</p>
        <label class="create-field">
          <span>苗木编号</span>
          <input v-model="phone.seedling" data-testid="phone-seedling" required />
        </label>
        <label class="create-field">
          <span>根团编号</span>
          <input v-model="phone.root_bag" data-testid="phone-root-bag" required />
        </label>
        <label class="create-field">
          <span>现场封签编号</span>
          <input v-model="phone.field_seal" data-testid="phone-seal" required />
        </label>
        <label class="create-field">
          <span>登记时间</span>
          <input v-model="phone.attempted_at" data-testid="phone-time" :placeholder="nowStamp()" />
        </label>
        <label class="create-field">
          <span>无法观察原因（必填，不能写 0）</span>
          <input v-model="phone.failure_reason" data-testid="phone-reason" required />
        </label>
        <label class="create-field">
          <span>登记人</span>
          <input v-model="phone.checker" data-testid="phone-checker" />
        </label>
        <div class="page-actions">
          <button class="btn" type="button" @click="dialog = ''">取消</button>
          <button class="btn primary" type="submit" data-testid="phone-submit">提交并生成补验单</button>
        </div>
      </form>
    </div>

    <div v-if="dialog === 'late'" class="modal-backdrop" data-testid="late-modal">
      <form class="modal" @submit.prevent="submitLate">
        <h3>补录迟到根检</h3>
        <p class="page-desc">
          同株同一根团前两小时的迟到根检，带根团封签号和原深度；登记后还要核对封签编号才能证明相符。
        </p>
        <label class="create-field">
          <span>根团封签号</span>
          <input v-model="sampleForm.seal" :placeholder="String(order?.['现场封签编号'] ?? '')" data-testid="late-seal" required />
        </label>
        <label class="create-field">
          <span>原深度</span>
          <input v-model="sampleForm.depth" data-testid="late-depth" required />
        </label>
        <label class="create-field">
          <span>检查时间（YYYY-MM-DD HH:mm，留空按两小时前）</span>
          <input v-model="sampleForm.checked_at" data-testid="late-time" />
        </label>
        <label class="create-field">
          <span>附注</span>
          <input v-model="sampleForm.note" data-testid="late-note" />
        </label>
        <div class="page-actions">
          <button class="btn" type="button" @click="dialog = ''">取消</button>
          <button class="btn primary" type="submit" data-testid="late-submit">登记迟到根检</button>
        </div>
      </form>
    </div>

    <div v-if="dialog === 'ground'" class="modal-backdrop" data-testid="ground-modal">
      <form class="modal" @submit.prevent="submitGround">
        <h3>拆包复验</h3>
        <p class="page-desc">
          必须先核对封签编号，再实测根深；复验成功后本次实测与原来的未测原因都保留可回查。
        </p>
        <label class="create-field">
          <span>封签编号</span>
          <input v-model="sampleForm.seal" :placeholder="String(order?.['现场封签编号'] ?? '')" data-testid="ground-seal" required />
        </label>
        <label class="create-field">
          <span>实测根深</span>
          <input v-model="sampleForm.depth" data-testid="ground-depth" required />
        </label>
        <label class="create-field">
          <span>检查时间（留空用当前时间）</span>
          <input v-model="sampleForm.checked_at" data-testid="ground-time" />
        </label>
        <div class="page-actions">
          <button class="btn" type="button" @click="dialog = ''">取消</button>
          <button class="btn primary" type="submit" data-testid="ground-submit">确认复验</button>
        </div>
      </form>
    </div>

    <div v-if="dialog === 'old'" class="modal-backdrop" data-testid="old-modal">
      <form class="modal" @submit.prevent="submitOld">
        <h3>补登旧根检（另一页）</h3>
        <p class="page-desc">
          N31 无法拆包时，另一页记录的旧根检（例如 12 厘米）要带同一个封签号；它只作原根深追溯，不算本次实测。
        </p>
        <label class="create-field">
          <span>根团封签号（须与现场一致）</span>
          <input v-model="sampleForm.seal" :placeholder="String(order?.['现场封签编号'] ?? '')" data-testid="old-seal" required />
        </label>
        <label class="create-field">
          <span>旧根深</span>
          <input v-model="sampleForm.depth" data-testid="old-depth" required />
        </label>
        <label class="create-field">
          <span>检查时间</span>
          <input v-model="sampleForm.checked_at" data-testid="old-time" />
        </label>
        <label class="create-field">
          <span>附注</span>
          <input v-model="sampleForm.note" data-testid="old-note" />
        </label>
        <div class="page-actions">
          <button class="btn" type="button" @click="dialog = ''">取消</button>
          <button class="btn primary" type="submit" data-testid="old-submit">登记旧根检</button>
        </div>
      </form>
    </div>

    <div v-if="dialog === 'trial'" class="modal-backdrop" data-testid="trial-modal">
      <form class="modal" @submit.prevent="submitTrialPick">
        <h3>移栽试办：接续 N31</h3>
        <p class="page-desc">选择要接续的补验单，先办试移库；最终接栽要等拆包实测。</p>
        <label v-for="order in trialCandidates" :key="String(order.id)" class="create-field">
          <input v-model="trialPick" type="radio" :value="Number(order.id)" :data-testid="`trial-pick-${order.id}`" />
          {{ order['补验单号'] }} · {{ order['苗木编号'] }} · {{ order['根团编号'] }} · {{ order.status }}
        </label>
        <p v-if="!trialCandidates.length" class="page-desc">没有待接续的补验单。</p>
        <label class="create-field">
          <span>接栽人（知道哪一株必须先处理包裹才能查根）</span>
          <input v-model="handler" data-testid="trial-handler" />
        </label>
        <div class="page-actions">
          <button class="btn" type="button" @click="dialog = ''">取消</button>
          <button class="btn primary" type="submit" data-testid="trial-submit" :disabled="!trialPick">接续 N31 办理试移库</button>
        </div>
      </form>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import {
  addLateCheck,
  addOldSample,
  completeFinal,
  createRootFailure,
  findOrder,
  getOrderSamples,
  getOrders,
  getTodos,
  nowStamp,
  recheckOutlook,
  retestAfterUnpack,
  startTrial,
  verifySeal,
} from '@/domain/root-recheck'
import type { ActionRecheckOutlook, EntryRow, RootFailureInput, RootSampleInput, RootTodo } from '@/data/types'

const orders = ref<EntryRow[]>(getOrders())
const todos = ref<RootTodo[]>(getTodos())
const selectedId = ref<number | null>(orders.value.length ? Number(orders.value[0].id) : null)
const samples = ref<EntryRow[]>(selectedId.value ? getOrderSamples(selectedId.value) : [])
const errorMessage = ref('')
const notice = ref('')
const dialog = ref<'' | 'phone' | 'late' | 'ground' | 'trial' | 'old'>('')
const trialPick = ref<number | null>(null)
const handler = ref('')

const emptyPhone = (): RootFailureInput => ({
  seedling: '',
  root_bag: '',
  attempted_at: '',
  failure_reason: '',
  field_seal: '',
  checker: '',
  note: '',
})
const emptySample = (): RootSampleInput => ({
  seedling: '',
  root_bag: '',
  seal: '',
  depth: '',
  checked_at: '',
  note: '',
})
const phone = ref<RootFailureInput>(emptyPhone())
const sampleForm = ref<RootSampleInput>(emptySample())

const order = computed(() => (selectedId.value ? findOrder(selectedId.value) ?? null : null))
const outlook = computed<ActionRecheckOutlook | null>(() => {
  // orders/samples 变化时重新取本地数据，避免面板停在旧状态。
  void orders.value
  void samples.value
  if (!selectedId.value || !order.value) return null
  return recheckOutlook(selectedId.value)
})
const trialCandidates = computed(() => orders.value.filter((row) => row.status === '待补验'))

function reload() {
  orders.value = getOrders()
  todos.value = getTodos()
  if (selectedId.value) {
    samples.value = getOrderSamples(selectedId.value)
  }
}

function selectOrder(row: EntryRow) {
  selectedId.value = Number(row.id)
  samples.value = getOrderSamples(Number(row.id))
  errorMessage.value = ''
}

function openPhone() {
  phone.value = emptyPhone()
  errorMessage.value = ''
  notice.value = ''
  dialog.value = 'phone'
}

function openLate(row: EntryRow) {
  selectOrder(row)
  sampleForm.value = emptySample()
  dialog.value = 'late'
}

function openGround(row: EntryRow) {
  selectOrder(row)
  sampleForm.value = emptySample()
  dialog.value = 'ground'
}

function openOld(row: EntryRow) {
  selectOrder(row)
  sampleForm.value = emptySample()
  dialog.value = 'old'
}

function openTrialDialog() {
  trialPick.value = trialCandidates.value.length === 1 ? Number(trialCandidates.value[0].id) : null
  handler.value = ''
  errorMessage.value = ''
  dialog.value = 'trial'
}

function guard(run: () => string) {
  errorMessage.value = ''
  notice.value = ''
  try {
    notice.value = run()
    reload()
    if (selectedId.value) samples.value = getOrderSamples(selectedId.value)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '操作失败'
  }
}

function submitPhone() {
  guard(() => {
    const created = createRootFailure(phone.value)
    selectedId.value = Number(created.id)
    dialog.value = ''
    return `已开出 ${created['补验单号']}，移栽人员可从 ${created['接续节点']} 接续试办`
  })
  if (selectedId.value) samples.value = getOrderSamples(selectedId.value)
}

function submitLate() {
  const id = selectedId.value
  if (!id) return
  guard(() => {
    addLateCheck(id, { ...sampleForm.value, seedling: String(order.value?.['苗木编号'] ?? ''), root_bag: String(order.value?.['根团编号'] ?? '') })
    dialog.value = ''
    return '迟到根检已登记，封签核对通过后才能证明较早根样相符'
  })
}

function submitGround() {
  const id = selectedId.value
  if (!id) return
  guard(() => {
    retestAfterUnpack(id, { ...sampleForm.value, seedling: String(order.value?.['苗木编号'] ?? ''), root_bag: String(order.value?.['根团编号'] ?? '') })
    dialog.value = ''
    return '拆包复验已登记：本次实测根深已核定，原未测原因仍可回查'
  })
}

function submitOld() {
  const id = selectedId.value
  if (!id) return
  guard(() => {
    addOldSample(id, { ...sampleForm.value, seedling: String(order.value?.['苗木编号'] ?? ''), root_bag: String(order.value?.['根团编号'] ?? '') })
    dialog.value = ''
    return '旧根检已登记为原根深追溯，不算本次实测'
  })
}

function submitTrialPick() {
  if (!trialPick.value) return
  guard(() => {
    const updated = startTrial(trialPick.value as number, handler.value)
    selectedId.value = Number(updated.id)
    dialog.value = ''
    samples.value = getOrderSamples(Number(updated.id))
    return '已接续 N31：运输可办（可移库），接栽人已知道要先处理包裹，最终接栽待拆包实测'
  })
}

function runTrial(id: number) {
  guard(() => {
    const updated = startTrial(id)
    selectedId.value = Number(updated.id)
    samples.value = getOrderSamples(Number(updated.id))
    return '已接续 N31：运输可办（可移库），最终接栽待拆包实测'
  })
}

function runVerifySeal() {
  const id = selectedId.value
  if (!id) return
  guard(() => {
    verifySeal(id)
    return '封签编号已核对，可证明较早根样与迟到根检相符'
  })
}

function runFinal() {
  const id = selectedId.value
  if (!id) return
  guard(() => {
    completeFinal(id)
    return '最终接栽已办理：本次核定依据与本次实测根深可追溯'
  })
}

onMounted(() => {
  if (!selectedId.value && orders.value.length) {
    selectOrder(orders.value[0])
  }
  reload()
})
</script>

<style scoped>
.block-title { margin: 22px 0 10px; font-size: 16px; }
.muted { color: var(--muted); }
.notice-text { color: #175849; background: #e7f0e2; border: 1px solid #b9cfae; border-radius: 8px; padding: 8px 12px; }
.recheck-panel { margin-top: 16px; background: #fff; border: 1px solid var(--border); border-radius: 10px; padding: 16px; }
.panel-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.panel-head h3 { margin: 0; }
.recheck-facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px 18px; margin: 14px 0; }
.recheck-facts dt { color: var(--muted); font-size: 12px; }
.recheck-facts dd { margin: 2px 0 0; font-size: 13px; }
.outlook-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; margin-bottom: 6px; }
.outlook-card { border: 1px solid var(--border); border-top: 3px solid #708c70; border-radius: 8px; padding: 10px 12px; }
.outlook-card strong { display: block; margin-top: 4px; font-size: 13px; }
</style>
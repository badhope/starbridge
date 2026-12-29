<template>
  <el-dialog
    v-model="visible"
    class="sb-dialog admin-reports-dialog"
    width="min(760px, 94vw)"
    align-center
    append-to-body
    :show-close="false"
  >
    <template #header>
      <div class="dialog-head">
        <div>
          <span class="dialog-kicker">站点治理 · 仅管理员可见</span>
          <h2 class="dialog-title">举报治理台</h2>
        </div>
        <button
          class="dialog-close"
          type="button"
          aria-label="关闭举报治理台"
          @click="visible = false"
        >
          <AppIcon name="x" :size="17" />
        </button>
      </div>
    </template>

    <div class="admin-reports-body">
      <div class="admin-reports-toolbar">
        <div class="admin-reports-tabs" role="tablist" aria-label="举报状态筛选">
          <button
            v-for="tab in tabs"
            :key="tab.value"
            class="admin-reports-tab"
            :class="{ active: filter === tab.value }"
            type="button"
            role="tab"
            :aria-selected="String(filter === tab.value)"
            @click="changeFilter(tab.value)"
          >
            {{ tab.label }}
            <span class="admin-reports-tab-count">{{ tab.count }}</span>
          </button>
        </div>
        <button
          class="sb-btn sb-btn-ghost sb-btn-sm"
          type="button"
          :disabled="loading"
          @click="load(page, true)"
        >
          刷新
        </button>
      </div>

      <p class="admin-reports-lead">
        用户在项目详情里提交的举报会汇总到这里。请先看项目内容与举报说明，再决定驳回还是下架；下架会同时结束同一项目的其他待处理举报。
      </p>

      <p v-if="loading && !items.length" class="admin-reports-state">正在拉取举报队列…</p>
      <div v-else-if="error && !items.length" class="admin-reports-state is-error">
        <p>{{ error }}</p>
        <button class="sb-btn sb-btn-ghost sb-btn-sm" type="button" @click="load(1, true)">
          重新加载
        </button>
      </div>
      <div v-else-if="!items.length" class="admin-reports-empty">
        <span class="admin-reports-empty-icon"><AppIcon name="shield" :size="24" /></span>
        <h3>{{ emptyTitle }}</h3>
        <p>广场目前很干净。有新举报时会出现在「待处理」里。</p>
      </div>

      <template v-else>
        <ul class="admin-reports-list">
          <li v-for="item in items" :key="item.id" class="admin-report-item" :class="`is-${item.status}`">
            <div class="admin-report-top">
              <div class="admin-report-repo">
                <span class="repo-mark admin-report-mark" :class="repoTone(item.cardTitle)" aria-hidden="true">
                  {{ repoInitial(item.cardTitle) }}
                </span>
                <div class="admin-report-repo-copy">
                  <strong>{{ repoName(item.cardTitle) }}</strong>
                  <small>{{ item.cardOwner?.name || '未知作者' }} 发布 · {{ item.reporter?.name || '匿名用户' }} 举报 · {{ getPastTimeString(item.createdAt) }}</small>
                </div>
              </div>
              <span class="admin-report-status" :class="`is-${item.status}`">{{ statusLabel(item.status) }}</span>
            </div>

            <div class="admin-report-tags">
              <span class="admin-report-reason">
                <AppIcon name="flag" :size="11" />
                {{ reasonLabel(item.reason) }}
              </span>
              <button
                v-if="item.cardExists"
                class="admin-report-open"
                type="button"
                @click="openProject(item)"
              >
                查看项目
                <AppIcon name="chevron-right" :size="12" />
              </button>
              <span v-else class="admin-report-missing">项目已不在广场</span>
            </div>

            <p v-if="item.cardContext" class="admin-report-context">{{ item.cardContext }}</p>
            <p v-if="item.details" class="admin-report-details">
              <span>举报说明</span>{{ item.details }}
            </p>
            <p v-if="item.resolutionNote" class="admin-report-resolution">
              <span>{{ item.status === 'dismissed' ? '处理备注' : '下架说明' }}</span>{{ item.resolutionNote }}
            </p>

            <div v-if="item.status === 'open'" class="admin-report-actions">
              <el-input
                v-model="notes[item.id]"
                class="admin-report-note"
                size="small"
                maxlength="200"
                placeholder="处理备注（选填，最多 200 字）"
              />
              <div class="admin-report-buttons">
                <button
                  class="sb-btn sb-btn-ghost sb-btn-sm"
                  type="button"
                  :disabled="busyId === item.id"
                  @click="resolve(item, 'dismiss')"
                >
                  {{ busyId === item.id && busyAction === 'dismiss' ? '处理中…' : '驳回举报' }}
                </button>
                <button
                  class="sb-btn sb-btn-primary sb-btn-sm"
                  type="button"
                  :disabled="busyId === item.id"
                  @click="resolve(item, 'remove_card')"
                >
                  {{ busyId === item.id && busyAction === 'remove_card' ? '下架中…' : '下架项目' }}
                </button>
              </div>
            </div>
          </li>
        </ul>

        <div v-if="page < pageCount" class="admin-reports-more">
          <button
            class="sb-btn sb-btn-ghost sb-btn-sm"
            type="button"
            :disabled="loading"
            @click="load(page + 1, false)"
          >
            {{ loading ? '加载中…' : `加载更多（还有 ${Math.max(0, count - items.length)} 条）` }}
          </button>
        </div>
      </template>
    </div>
  </el-dialog>
</template>

<script>
import bus from '@/lib/bus.js'
import AppIcon from '@/components/AppIcon.vue'
import { getAdminReports, resolveAdminReport } from '@/api/api'
import { getUserType } from '@/api/login'
import { errorMessage, adminReportDoneMessage } from '@/lib/msg'
import { removeReportedCardConfirm } from '@/lib/confirm'
import { getPastTimeString } from '@/utils/time'
import { getRepoFullName } from '@/lib/share.js'

const STATUS_LABELS = { open: '待处理', resolved: '已下架', dismissed: '已驳回' }
const REASON_LABELS = {
  spam: '垃圾广告 / 刷屏',
  fake_repo: '仓库虚假或不可访问',
  wrong_owner: '冒用他人仓库',
  abuse: '不当内容',
  other: '其他问题',
}

export default {
  name: 'AdminReportsDialog',
  components: { AppIcon },
  data() {
    return {
      visible: false,
      loading: false,
      error: '',
      filter: 'open',
      items: [],
      notes: {},
      page: 1,
      pageCount: 0,
      count: 0,
      counts: { open: 0, resolved: 0, dismissed: 0, all: 0 },
      busyId: '',
      busyAction: '',
      requestSeq: 0,
    }
  },
  computed: {
    tabs() {
      return [
        { value: 'open', label: '待处理', count: this.counts.open },
        { value: 'resolved', label: '已下架', count: this.counts.resolved },
        { value: 'dismissed', label: '已驳回', count: this.counts.dismissed },
        { value: 'all', label: '全部', count: this.counts.all },
      ]
    },
    emptyTitle() {
      if (this.filter === 'open') return '没有待处理的举报'
      if (this.filter === 'resolved') return '还没有下架记录'
      if (this.filter === 'dismissed') return '还没有驳回记录'
      return '还没有举报记录'
    },
  },
  methods: {
    getPastTimeString,
    repoInitial(title) {
      const name = getRepoFullName(title)
      const leaf = (name.includes('/') ? name.split('/').pop() : name) || '#'
      return leaf.trim().charAt(0).toUpperCase() || '#'
    },
    repoTone(title) {
      const text = String(title || '')
      let hash = 0
      for (let i = 0; i < text.length; i += 1) {
        hash = (hash * 31 + text.charCodeAt(i)) >>> 0
      }
      return `tone-${hash % 5}`
    },
    statusLabel(status) {
      return STATUS_LABELS[status] || status
    },
    reasonLabel(reason) {
      return REASON_LABELS[reason] || reason
    },
    repoName(title) {
      return getRepoFullName(title)
    },
    open() {
      this.visible = true
      this.filter = 'open'
      this.items = []
      this.notes = {}
      this.page = 1
      this.pageCount = 0
      this.count = 0
      this.error = ''
      this.busyId = ''
      this.load(1, true)
    },
    changeFilter(value) {
      if (this.filter === value) return
      this.filter = value
      this.items = []
      this.page = 1
      this.load(1, true)
    },
    async load(page = 1, replace = false) {
      const seq = ++this.requestSeq
      this.loading = true
      try {
        const res = await getAdminReports(getUserType(), {
          status: this.filter,
          page,
        })
        if (seq !== this.requestSeq) return
        if (res.error) {
          this.error = res.error
          if (!replace) errorMessage(res.error)
          return
        }
        this.error = ''
        this.counts = res.counts || this.counts
        this.count = Number(res.count) || 0
        this.page = Number(res.page) || page
        this.pageCount = Number(res.pageCount) || 0
        this.items = replace ? res.data : [...this.items, ...res.data]
      } finally {
        if (seq === this.requestSeq) this.loading = false
      }
    },
    openProject(item) {
      this.visible = false
      bus.emit('openProjectDetail', { id: item.cardId, type: item.type })
    },
    async resolve(item, action) {
      if (!item || this.busyId) return
      if (action === 'remove_card') {
        const ok = await removeReportedCardConfirm()
        if (!ok) return
      }
      this.busyId = item.id
      this.busyAction = action
      try {
        const res = await resolveAdminReport(
          getUserType(),
          item.id,
          action,
          String(this.notes[item.id] || '').trim(),
        )
        if (!res.ok) {
          errorMessage(res.message)
          return
        }
        adminReportDoneMessage(
          action === 'remove_card'
            ? '项目已下架，相关待处理举报已一并结案。'
            : '已驳回这条举报。',
        )
        delete this.notes[item.id]
        await this.load(1, true)
      } finally {
        this.busyId = ''
        this.busyAction = ''
      }
    },
  },
}
</script>

<style>
.admin-reports-dialog .el-dialog__body {
  max-height: calc(100vh - 118px);
  max-height: calc(100dvh - 118px);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.admin-reports-body {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.admin-reports-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.admin-reports-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: #f1eadc;
}

.admin-reports-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--sb-muted);
  font-family: inherit;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
}

.admin-reports-tab.active {
  background: #fffdf8;
  color: var(--sb-ink);
  box-shadow: 0 2px 8px -4px rgba(20, 33, 58, 0.35);
}

.admin-reports-tab-count {
  min-width: 16px;
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(20, 33, 58, 0.08);
  color: var(--sb-muted);
  font-size: 10.5px;
  line-height: 1.4;
  text-align: center;
}

.admin-reports-tab.active .admin-reports-tab-count {
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
}

.admin-reports-lead {
  margin: 0;
  color: var(--sb-muted);
  font-size: 12.5px;
  line-height: 1.65;
}

.admin-reports-state,
.admin-reports-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 25px 14px;
  border: 1px dashed var(--sb-line-strong);
  border-radius: 14px;
  background: #fbf8f1;
  color: var(--sb-muted);
  font-size: 13px;
  text-align: center;
}

.admin-reports-empty h3 {
  margin: 2px 0 0;
  color: var(--sb-ink);
  font-size: 16px;
}

.admin-reports-empty p {
  margin: 0;
  max-width: 360px;
  line-height: 1.65;
}

.admin-reports-empty-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: #e9f1ec;
  color: #3b6c56;
}

.admin-reports-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.admin-report-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px 12px;
  border: 1px solid var(--sb-line);
  border-radius: 14px;
  background: #fbf8f1;
}

.admin-report-item.is-open {
  border-color: rgba(185, 138, 61, 0.36);
  background: #fffaf0;
}

.admin-report-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.admin-report-repo {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  flex: 1;
}

.repo-mark.admin-report-mark {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  font-size: 14px;
}

.admin-report-repo-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.admin-report-repo-copy strong {
  overflow: hidden;
  color: var(--sb-ink);
  font-family: var(--sb-mono);
  font-size: 12.5px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.admin-report-repo-copy small {
  color: var(--sb-muted);
  font-size: 11px;
  line-height: 1.5;
}

.admin-report-status {
  flex-shrink: 0;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.4;
}

.admin-report-status.is-open {
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
}

.admin-report-status.is-resolved {
  background: #e9f1ec;
  color: #3b6c56;
}

.admin-report-status.is-dismissed {
  background: #f1eadc;
  color: #7c6e58;
}

.admin-report-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}

.admin-report-reason {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  border: 1px solid rgba(180, 69, 54, 0.22);
  border-radius: 7px;
  background: rgba(180, 69, 54, 0.07);
  color: #a44536;
  font-size: 11.5px;
  font-weight: 650;
  line-height: 1.35;
}

.admin-report-open {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: var(--sb-primary);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.admin-report-open:hover {
  text-decoration: underline;
}

.admin-report-missing {
  color: var(--sb-faint);
  font-size: 11.5px;
}

.admin-report-context {
  margin: 0;
  color: var(--sb-muted);
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.admin-report-details,
.admin-report-resolution {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin: 0;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.62);
  color: var(--sb-text);
  font-size: 12.5px;
  line-height: 1.65;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.admin-report-details span,
.admin-report-resolution span {
  color: var(--sb-faint);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.admin-report-resolution {
  background: rgba(233, 241, 236, 0.65);
}

.admin-report-actions {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-top: 2px;
}

.admin-report-actions .admin-report-note {
  width: 100%;
}

.admin-report-buttons {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 6px;
}

.admin-report-buttons .sb-btn {
  height: 34px;
  min-height: 34px;
  font-size: 12px;
}

.admin-reports-more {
  display: flex;
  justify-content: center;
  padding-top: 2px;
}

@media (max-width: 640px) {
  .admin-reports-dialog .el-dialog__body {
    padding: 12px 16px 18px;
    max-height: calc(100vh - 132px);
    max-height: calc(100dvh - 132px);
  }

  .admin-reports-tab {
    height: 34px;
    padding: 0 8px;
    font-size: 11.5px;
  }

  .admin-report-top {
    align-items: center;
  }

  .admin-report-buttons .sb-btn {
    flex: 1;
    height: 38px;
    min-height: 38px;
  }
}
</style>

<template>
  <el-dialog
    v-model="visible"
    class="sb-dialog report-dialog"
    width="min(520px, 92vw)"
    align-center
    append-to-body
    :show-close="false"
  >
    <template #header>
      <div class="dialog-head">
        <div>
          <span class="dialog-kicker">社区共治</span>
          <h2 class="dialog-title">举报项目</h2>
        </div>
        <button
          class="dialog-close"
          type="button"
          aria-label="关闭举报弹窗"
          @click="visible = false"
        >
          <AppIcon name="x" :size="17" />
        </button>
      </div>
    </template>

    <div class="report-body">
      <p class="report-lead">
        发现 <strong>{{ repoName || '这个项目' }}</strong> 有不符合广场规则的地方？告诉管理员，我们会人工核实；举报不会被对方看到。
      </p>

      <div class="report-reasons" role="radiogroup" aria-label="举报原因">
        <button
          v-for="item in reasons"
          :key="item.value"
          class="report-reason"
          :class="{ active: reason === item.value }"
          type="button"
          role="radio"
          :aria-checked="String(reason === item.value)"
          @click="reason = item.value"
        >
          <strong>{{ item.label }}</strong>
          <small>{{ item.hint }}</small>
        </button>
      </div>

      <label class="report-field">
        <span class="report-field-label">
          补充说明
          <em v-if="reason === 'other'">必填</em>
          <em v-else>选填</em>
        </span>
        <el-input
          v-model="details"
          type="textarea"
          :autosize="{ minRows: 3, maxRows: 5 }"
          maxlength="300"
          show-word-limit
          :placeholder="reason === 'other' ? '请写明具体情况，方便管理员核实。' : '可以补充链接、截图位置或具体问题，方便管理员判断。'"
        />
      </label>

      <p v-if="error" class="report-error" role="alert">{{ error }}</p>

      <div class="report-actions">
        <button class="sb-btn sb-btn-ghost" type="button" @click="visible = false">
          取消
        </button>
        <button
          class="sb-btn sb-btn-primary"
          type="button"
          :disabled="!canSubmit || submitting"
          @click="submit"
        >
          <AppIcon name="flag" :size="15" />
          {{ submitting ? '提交中…' : '提交举报' }}
        </button>
      </div>
      <p class="report-note">
        请如实、克制地使用举报；管理员只看到举报内容与项目信息，不会公开举报人身份。恶意重复举报会被限制。
      </p>
    </div>
  </el-dialog>
</template>

<script>
import AppIcon from '@/components/AppIcon.vue'
import { reportCard } from '@/api/api'
import { errorMessage } from '@/lib/msg'
import { getRepoFullName } from '@/lib/share.js'

const REASONS = [
  { value: 'spam', label: '垃圾广告 / 刷屏', hint: '与开源无关的推广、引流内容' },
  { value: 'fake_repo', label: '仓库虚假或不可访问', hint: '仓库不存在、已私有或与描述不符' },
  { value: 'wrong_owner', label: '冒用他人仓库', hint: '不是作者本人或无权维护者发布' },
  { value: 'abuse', label: '不当内容', hint: '侮辱、骚扰、违法或引人不适' },
  { value: 'other', label: '其他问题', hint: '请在下方补充说明' },
]

export default {
  name: 'ReportCardDialog',
  components: { AppIcon },
  emits: ['reported'],
  data() {
    return {
      visible: false,
      card: null,
      reasons: REASONS,
      reason: 'spam',
      details: '',
      submitting: false,
      error: '',
    }
  },
  computed: {
    repoName() {
      return this.card ? getRepoFullName(this.card.title) : ''
    },
    canSubmit() {
      if (!this.card || this.submitting) return false
      if (this.reason === 'other' && !this.details.trim()) return false
      return true
    },
  },
  methods: {
    open(card) {
      if (!card) return
      this.card = card
      this.reason = 'spam'
      this.details = ''
      this.error = ''
      this.submitting = false
      this.visible = true
    },
    async submit() {
      if (!this.canSubmit || this.submitting) return
      this.submitting = true
      this.error = ''
      try {
        const res = await reportCard(
          this.card.type,
          this.card.id,
          this.reason,
          this.details.trim(),
        )
        if (!res.ok) {
          this.error = res.message
          errorMessage(res.message)
          return
        }
        this.visible = false
        this.$emit('reported', { card: this.card, reportId: res.reportId })
      } finally {
        this.submitting = false
      }
    },
  },
}
</script>

<style>
.report-body {
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.report-lead {
  margin: 0;
  color: var(--sb-muted);
  font-size: 13px;
  line-height: 1.7;
}

.report-lead strong {
  color: var(--sb-ink);
  font-family: var(--sb-mono);
  font-size: 12.5px;
}

.report-reasons {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.report-reason {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 10px 11px;
  border: 1px solid var(--sb-line);
  border-radius: 12px;
  background: #fbf8f1;
  color: var(--sb-ink);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
}

.report-reason:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}

.report-reason strong {
  font-size: 12.5px;
  font-weight: 700;
}

.report-reason small {
  color: var(--sb-muted);
  font-size: 11px;
  line-height: 1.45;
}

.report-reason:hover {
  border-color: var(--sb-line-strong);
}

.report-reason.active {
  border-color: rgba(185, 137, 61, 0.7);
  background: #fff7e6;
  box-shadow: inset 0 0 0 1px rgba(185, 137, 61, 0.18);
}

.report-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.report-field-label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--sb-ink);
  font-size: 12.5px;
  font-weight: 650;
}

.report-field-label em {
  color: var(--sb-faint);
  font-size: 11px;
  font-style: normal;
  font-weight: 500;
}

.report-error {
  margin: 0;
  padding: 8px 10px;
  border: 1px solid rgba(190, 74, 58, 0.28);
  border-radius: 10px;
  background: rgba(190, 74, 58, 0.08);
  color: #b44536;
  font-size: 12.5px;
  line-height: 1.55;
}

.report-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.report-note {
  margin: -3px 0 0;
  color: var(--sb-faint);
  font-size: 11.5px;
  line-height: 1.65;
}

@media (max-width: 640px) {
  .report-dialog .el-dialog__body {
    max-height: calc(100vh - 132px);
    max-height: calc(100dvh - 132px);
    overflow-y: auto;
    padding: 12px 18px 18px;
  }
}

@media (max-width: 520px) {
  .report-reasons {
    grid-template-columns: 1fr;
  }

  .report-reason:last-child:nth-child(odd) {
    grid-column: auto;
  }

  .report-actions .sb-btn {
    flex: 1;
  }
}
</style>

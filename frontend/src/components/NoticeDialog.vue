<template>
  <el-dialog
    v-model="visible"
    class="sb-dialog notice-dialog"
    :width="mobile ? undefined : '560px'"
    :align-center="!mobile"
    :fullscreen="mobile"
    append-to-body
    :show-close="false"
  >
    <template #header>
      <div class="dialog-head">
        <div>
          <span class="dialog-kicker">更新公告 · v{{ version }}</span>
          <h2 class="dialog-title">星桥又往前挪了一步</h2>
        </div>
        <button
          class="dialog-close"
          type="button"
          aria-label="关闭更新公告"
          @click="visible = false"
        >
          <AppIcon name="x" :size="17" />
        </button>
      </div>
    </template>

    <div class="notice-dialog-body">
      <ol class="notice-timeline">
        <li v-for="(notice, index) in notices" :key="notice.date + notice.text">
          <span class="notice-timeline-dot" :class="{ latest: index === 0 }"></span>
          <div class="notice-timeline-content">
            <time>{{ notice.date }}</time>
            <p>{{ notice.text }}</p>
          </div>
        </li>
      </ol>
    </div>

    <div class="dialog-actions notice-dialog-actions">
      <button class="sb-btn sb-btn-primary" type="button" @click="visible = false">
        知道了
      </button>
    </div>
  </el-dialog>
</template>

<script>
import { notices } from '@/data/notices.js'
import { siteConfig } from '@/config.js'

export default {
  name: 'NoticeDialog',
  props: {
    mobile: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      visible: false,
      notices,
      version: siteConfig.version,
    }
  },
  methods: {
    open() {
      this.visible = true
    },
  },
}
</script>

<style scoped>
.notice-dialog-body {
  max-height: min(60vh, 520px);
  margin: 0 -24px;
  padding: 4px 24px 8px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}

.notice-timeline {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.notice-timeline li {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding-left: 2px;
}

.notice-timeline li:not(:last-child)::before {
  content: "";
  position: absolute;
  top: 14px;
  bottom: -18px;
  left: 6px;
  width: 1px;
  background: linear-gradient(180deg, var(--sb-line-strong, #d8d0c2), transparent);
}

.notice-timeline-dot {
  width: 9px;
  height: 9px;
  margin-top: 5px;
  flex-shrink: 0;
  border: 2px solid var(--sb-surface, #fffaf0);
  border-radius: 50%;
  background: #d8c9ae;
  box-shadow: 0 0 0 1px rgba(185, 121, 30, 0.2);
}

.notice-timeline-dot.latest {
  background: var(--sb-star, #d98f1e);
  box-shadow: 0 0 0 3px rgba(217, 143, 30, 0.16);
}

.notice-timeline-content {
  min-width: 0;
}

.notice-timeline time {
  display: block;
  margin-bottom: 3px;
  color: var(--sb-faint, #8a8172);
  font-family: var(--sb-mono);
  font-size: 11.5px;
  letter-spacing: 0.02em;
}

.notice-timeline p {
  margin: 0;
  color: var(--sb-text, #2d2a24);
  font-size: 13.5px;
  line-height: 1.68;
}

.notice-dialog-actions {
  margin-top: 14px;
}

.notice-dialog-actions .sb-btn {
  min-width: 108px;
}

@media (max-width: 720px) {
  .notice-dialog-body {
    max-height: calc(100dvh - 214px);
    margin: 0 -20px;
    padding: 4px 20px 8px;
  }

  .notice-dialog-actions {
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
}
</style>

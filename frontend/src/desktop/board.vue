<template>
  <div class="side-stack">
    <section class="side-card notice-card">
      <header class="side-head">
        <h3>更新公告</h3>
        <span class="notice-badge">v{{ version }}</span>
      </header>
      <ul class="notice-list">
        <li
          v-for="(notice, index) in visibleNotices"
          :key="notice.date + notice.text"
          :style="{ '--notice-i': index }"
        >
          <span class="notice-dot"></span>
          <div>
            <p>{{ notice.text }}</p>
            <time>{{ notice.date }}</time>
          </div>
        </li>
      </ul>
      <button
        v-if="notices.length > showLimit"
        class="notice-toggle"
        type="button"
        :aria-expanded="String(expanded)"
        @click="expanded = !expanded"
      >
        {{ expanded ? '收起公告' : `展开全部 ${notices.length} 条` }}
        <AppIcon name="chevron-down" :size="13" :class="{ 'is-open': expanded }" />
      </button>
    </section>

    <section class="side-card repo-card">
      <div class="repo-card-icon">
        <AppIcon name="github" :size="18" />
      </div>
      <div class="repo-card-text">
        <h3>本站已开源</h3>
        <p>Based on EachStar · GPL-3.0</p>
      </div>
      <a
        v-if="repoUrl"
        class="repo-card-link"
        :href="repoUrl"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="打开 StarBridge 开源仓库"
      >
        <AppIcon name="arrow-up-right" :size="16" />
      </a>
    </section>
  </div>
</template>

<script>
import { siteConfig } from '@/config.js'
import { notices, noticeShowLimit } from '@/data/notices.js'

export default {
  data() {
    return {
      repoUrl: siteConfig.repoUrl,
      version: siteConfig.version,
      expanded: false,
      showLimit: noticeShowLimit,
      notices,
    }
  },
  computed: {
    visibleNotices() {
      return this.expanded ? this.notices : this.notices.slice(0, this.showLimit)
    },
  },
}
</script>

<style scoped>
.side-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.notice-card {
  padding: 20px 20px 18px;
}

.side-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 15px;
}

.side-head h3 {
  margin: 0;
  color: var(--sb-ink);
  font-family: var(--sb-font-serif-cn);
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.015em;
}

.notice-badge {
  display: inline-flex;
  align-items: center;
  height: 23px;
  padding: 0 8px;
  border: 1px solid #d8d0c2;
  border-radius: 999px;
  background: var(--sb-primary-soft);
  color: var(--sb-primary-ink);
  font-family: var(--sb-mono);
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1;
}

.notice-list {
  display: flex;
  flex-direction: column;
  gap: 13px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.notice-list li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.notice-dot {
  width: 6px;
  height: 6px;
  margin-top: 6px;
  flex-shrink: 0;
  border-radius: 50%;
  background: #d8c9ae;
}

.notice-list li:first-child .notice-dot {
  background: var(--sb-star);
  box-shadow: 0 0 0 3px rgba(185, 121, 30, 0.16);
}

.notice-list p {
  margin: 0;
  color: var(--sb-text);
  font-size: 13px;
  line-height: 1.6;
}

.notice-list time {
  display: block;
  margin-top: 3px;
  color: var(--sb-faint);
  font-family: var(--sb-mono);
  font-size: 11.5px;
  letter-spacing: 0.02em;
}

.repo-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px 16px;
}

.repo-card-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 11px;
  background: linear-gradient(160deg, #213858 0%, var(--sb-navy) 100%);
  color: #ffffff;
  box-shadow: 0 8px 16px -10px rgba(16, 27, 49, 0.55);
}

.repo-card-text {
  min-width: 0;
}

.repo-card-text h3 {
  margin: 0;
  color: var(--sb-ink);
  font-size: 14px;
  font-weight: 700;
}

.repo-card-text p {
  margin: 2px 0 0;
  color: var(--sb-muted);
  font-size: 12.5px;
  line-height: 1.45;
}

.repo-card-link {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  margin-left: auto;
  flex-shrink: 0;
  border: 1px solid var(--sb-line);
  border-radius: 9px;
  color: var(--sb-muted);
  transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease;
}

.repo-card-link:hover {
  border-color: var(--sb-line-strong);
  background: #f2ede3;
  color: var(--sb-ink);
}

/* ===== 子夜星图主题：可收起的星夜公告 ===== */
.notice-card {
  padding: 18px 19px 15px;
  background:
    radial-gradient(240px 120px at 96% 0%, rgba(243, 181, 74, 0.12), transparent 74%),
    linear-gradient(180deg, var(--sb-surface-strong) 0%, var(--sb-surface) 100%);
  border-color: rgba(255, 247, 230, 0.68);
}

.side-head {
  margin-bottom: 12px;
}

.side-head h3 {
  font-size: 16px;
}

.notice-badge {
  border-color: #e8d3ae;
  background: linear-gradient(135deg, #f9e8c4 0%, #f3d49c 100%);
  color: var(--sb-star-ink);
}

.notice-list {
  gap: 12px;
}

.notice-list li {
  animation: sb-notice-in 0.28s ease both;
  animation-delay: calc(var(--notice-i, 0) * 35ms);
}

.notice-list li:first-child .notice-dot {
  background: var(--sb-star);
  box-shadow: 0 0 0 3px rgba(217, 143, 30, 0.18), 0 0 10px rgba(243, 181, 74, 0.38);
}

.notice-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  height: 34px;
  margin-top: 13px;
  padding: 0 10px;
  border: 1px solid var(--sb-line);
  border-radius: 10px;
  background: rgba(255, 252, 245, 0.7);
  color: var(--sb-primary);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
}

.notice-toggle:hover {
  border-color: var(--sb-brass-line);
  background: #fffaf0;
  color: var(--sb-primary-ink);
}

.notice-toggle .app-icon {
  transition: transform 0.18s ease;
}

.notice-toggle .app-icon.is-open {
  transform: rotate(180deg);
}

@keyframes sb-notice-in {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (prefers-reduced-motion: reduce) {
  .notice-list li {
    animation: none;
  }
  .notice-toggle .app-icon {
    transition: none;
  }
}
</style>
<template>
  <section class="recent-card" :class="{ 'is-mobile': mobile }" aria-label="最近互助动态">
    <button
      v-if="mobile"
      class="recent-head recent-head-btn"
      type="button"
      aria-controls="recent-activity-body"
      :aria-expanded="String(open)"
      @click="open = !open"
    >
      <span class="recent-head-main">
        <span class="recent-icon"><AppIcon name="sparkles" :size="15" /></span>
        <span class="recent-title">
          <strong>最近互助</strong>
          <small>真实发生的帮点与 Fork</small>
        </span>
      </span>
      <span class="recent-toggle">
        {{ open ? '收起' : items.length ? `最近 ${items.length} 条` : '展开' }}
        <AppIcon name="chevron-down" :size="14" class="recent-chevron" :class="{ up: open }" />
      </span>
    </button>
    <div v-else class="recent-head">
      <span class="recent-head-main">
        <span class="recent-icon"><AppIcon name="sparkles" :size="15" /></span>
        <span class="recent-title">
          <strong>最近互助</strong>
          <small>真实发生的帮点与 Fork</small>
        </span>
      </span>
      <span class="recent-live"><i></i>实时</span>
    </div>

    <div v-show="!mobile || open" id="recent-activity-body" class="recent-body">
      <p v-if="loading && !items.length" class="recent-state">正在看看谁在互相点亮…</p>
      <div v-else-if="error && !items.length" class="recent-state is-error">
        <span>{{ error }}</span>
        <button class="recent-retry" type="button" @click="load()">重试</button>
      </div>
      <p v-else-if="!items.length" class="recent-state">
        还没有公开的互助动态。帮别人的项目点一颗星，这里就会亮起来。
      </p>
      <ul v-else class="recent-list">
        <li v-for="(item, index) in items" :key="itemKey(item, index)">
          <button class="recent-item" type="button" @click="openItem(item)">
            <span class="recent-actor" aria-hidden="true">
              <img
                v-if="actorAvatar(item) && !brokenAvatars[itemKey(item, index)]"
                :src="actorAvatar(item)"
                alt=""
                loading="lazy"
                decoding="async"
                referrerpolicy="no-referrer"
                @error="brokenAvatars[itemKey(item, index)] = true"
              />
              <template v-else>{{ actorInitial(item) }}</template>
            </span>
            <span class="recent-copy">
              <span class="recent-line">
                <strong>{{ item.actor?.name || '匿名伙伴' }}</strong>
                {{ item.eventType === 'fork' ? 'Fork 了' : '帮' }}
                <span class="recent-repo">{{ repoName(item.title) }}</span>
                <template v-if="item.eventType !== 'fork'">点了 Star</template>
              </span>
              <span class="recent-meta">
                <span class="recent-action" :class="item.eventType">
                  <AppIcon :name="item.eventType === 'fork' ? 'fork' : 'star-filled'" :size="11" />
                  {{ item.eventType === 'fork' ? 'Fork' : 'Star' }}
                </span>
                <time :datetime="item.createdAt">{{ getPastTimeString(item.createdAt) }}</time>
              </span>
            </span>
          </button>
        </li>
      </ul>
    </div>
  </section>
</template>

<script>
import bus from '@/lib/bus.js'
import AppIcon from '@/components/AppIcon.vue'
import { getRecentActivity } from '@/api/api'
import { getUserType } from '@/api/login'
import { avatarUrl } from '@/lib/avatar.js'
import { getRepoFullName } from '@/lib/share.js'
import { getPastTimeString } from '@/utils/time'

export default {
  name: 'RecentActivity',
  components: { AppIcon },
  props: {
    mobile: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      open: !this.mobile,
      loading: false,
      error: '',
      items: [],
      type: getUserType(),
      brokenAvatars: {},
      requestSeq: 0,
      refreshTimer: null,
      pollTimer: null,
    }
  },
  mounted() {
    this.load()
    bus.on('afterUpdated', this.handleTypeChange)
    bus.on('cardStarChanged', this.scheduleRefresh)
    bus.on('cardForkChanged', this.scheduleRefresh)
    document.addEventListener('visibilitychange', this.handleVisibility)
    this.pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && (!this.mobile || this.open)) {
        this.load(true)
      }
    }, 60000)
  },
  beforeUnmount() {
    bus.off('afterUpdated', this.handleTypeChange)
    bus.off('cardStarChanged', this.scheduleRefresh)
    bus.off('cardForkChanged', this.scheduleRefresh)
    document.removeEventListener('visibilitychange', this.handleVisibility)
    if (this.refreshTimer) clearTimeout(this.refreshTimer)
    if (this.pollTimer) clearInterval(this.pollTimer)
  },
  methods: {
    getPastTimeString,
    handleTypeChange() {
      const next = getUserType()
      if (next === this.type) return
      this.type = next
      this.items = []
      this.error = ''
      this.load()
    },
    handleVisibility() {
      if (document.visibilityState === 'visible') this.load(true)
    },
    scheduleRefresh() {
      if (this.refreshTimer) return
      this.refreshTimer = setTimeout(() => {
        this.refreshTimer = null
        this.load(true)
      }, 700)
    },
    async load(quiet = false) {
      const seq = ++this.requestSeq
      if (!quiet) this.loading = true
      try {
        const type = this.type || getUserType()
        const res = await getRecentActivity(type, this.mobile ? 8 : 12)
        if (seq !== this.requestSeq) return
        if (res.error) {
          this.error = res.error
          return
        }
        this.error = ''
        this.items = res.data
        this.brokenAvatars = {}
      } finally {
        if (seq === this.requestSeq) this.loading = false
      }
    },
    itemKey(item, index) {
      return `${item.eventType}-${item.cardId}-${item.createdAt}-${index}`
    },
    actorAvatar(item) {
      return avatarUrl(item?.actor?.avatar)
    },
    actorInitial(item) {
      return String(item?.actor?.name || 'S').trim().charAt(0).toUpperCase() || 'S'
    },
    repoName(title) {
      return getRepoFullName(title)
    },
    openItem(item) {
      if (!item || item.cardId == null) return
      bus.emit('openProjectDetail', { id: item.cardId, type: item.type || this.type })
    },
  },
}
</script>

<style scoped>
.recent-card {
  overflow: hidden;
  border: 1px solid var(--sb-line);
  border-radius: 16px;
  background: var(--sb-surface);
  box-shadow: var(--sb-shadow-card);
}

.recent-card.is-mobile {
  margin: 0 0 14px;
  border-radius: 15px;
  box-shadow: var(--sb-shadow-sm);
}

.recent-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 13px 15px;
  border: 0;
  border-bottom: 1px solid var(--sb-line);
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
}

.recent-head-btn {
  cursor: pointer;
}

.recent-head-btn:focus-visible {
  outline: 2px solid rgba(31, 63, 110, 0.35);
  outline-offset: -3px;
}

.recent-head-main {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.recent-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
}

.recent-title {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.recent-title strong {
  color: var(--sb-ink);
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.3;
}

.recent-title small {
  color: var(--sb-muted);
  font-size: 11px;
  line-height: 1.3;
}

.recent-live {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  color: var(--sb-muted);
  font-size: 11px;
  font-weight: 650;
}

.recent-live i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4cae9d;
  box-shadow: 0 0 0 3px rgba(76, 174, 157, 0.14);
}

.recent-toggle {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
  color: var(--sb-primary);
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
}

.recent-chevron {
  transition: transform 0.18s ease;
}

.recent-chevron.up {
  transform: rotate(180deg);
}

.recent-body {
  padding: 9px 10px 10px;
}

.recent-state {
  margin: 0;
  padding: 12px 10px;
  color: var(--sb-muted);
  font-size: 12px;
  line-height: 1.65;
}

.recent-state.is-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: #9b4b3b;
}

.recent-retry {
  flex-shrink: 0;
  padding: 2px 8px;
  border: 1px solid var(--sb-line-strong);
  border-radius: 8px;
  background: #fffdf8;
  color: var(--sb-primary);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 650;
  cursor: pointer;
}

.recent-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.recent-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  padding: 7px 6px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.recent-item:hover {
  background: #fbf7ee;
}

.recent-item:focus-visible {
  outline: 2px solid rgba(31, 63, 110, 0.35);
  outline-offset: -1px;
}

.recent-actor {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 25px;
  height: 25px;
  margin-top: 1px;
  overflow: hidden;
  border-radius: 50%;
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
  font-size: 10.5px;
  font-weight: 700;
}

.recent-actor img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.recent-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1;
}

.recent-line {
  color: var(--sb-text);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.recent-line strong {
  color: var(--sb-ink);
  font-weight: 700;
}

.recent-repo {
  color: var(--sb-primary);
  font-family: var(--sb-mono);
  font-size: 11.5px;
}

.recent-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--sb-faint);
  font-size: 10.5px;
}

.recent-action {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 5px;
  border-radius: 999px;
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
  font-weight: 700;
}

.recent-action.fork {
  background: rgba(76, 174, 157, 0.13);
  color: #236a61;
}

@media (max-width: 860px) {
  .recent-body {
    padding: 8px 8px 9px;
  }

  .recent-head {
    padding: 12px 13px;
  }
}
</style>

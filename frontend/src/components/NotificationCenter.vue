<template>
  <template v-if="loggedIn">
    <button
      class="sb-btn sb-btn-ghost sb-btn-sm notice-trigger"
      :class="{ 'is-mobile': mobile }"
      type="button"
      :aria-label="noticeAriaLabel"
      :title="unreadCount > 0 ? `${unreadCount} 条未读通知` : '通知中心'"
      @click="openDialog"
    >
      <AppIcon name="bell" :size="mobile ? 17 : 16" />
      <span v-if="!mobile" class="notice-label">通知</span>
      <span v-if="unreadCount > 0" class="notice-badge" aria-hidden="true">{{ badgeText }}</span>
    </button>

    <el-dialog
      v-model="visible"
      class="sb-dialog notifications-dialog"
      width="min(640px, 92vw)"
      align-center
      append-to-body
      :show-close="false"
    >
      <template #header>
        <div class="dialog-head">
          <div>
            <span class="dialog-kicker">站内动态</span>
            <h2 class="dialog-title">通知中心</h2>
          </div>
          <button
            class="dialog-close"
            type="button"
            aria-label="关闭通知中心"
            @click="visible = false"
          >
            <AppIcon name="x" :size="17" />
          </button>
        </div>
      </template>

      <div class="notice-body">
        <div class="notice-toolbar">
          <div class="notice-tabs" role="tablist" aria-label="通知筛选">
            <button
              v-for="tab in tabs"
              :key="tab.value"
              class="notice-tab"
              :class="{ active: filter === tab.value }"
              type="button"
              role="tab"
              :aria-selected="String(filter === tab.value)"
              @click="changeFilter(tab.value)"
            >
              {{ tab.label }}
              <span class="notice-tab-count">{{ tab.count }}</span>
            </button>
          </div>
          <div class="notice-actions">
            <div class="notice-mode" role="group" aria-label="通知展示方式">
              <button
                class="notice-mode-btn"
                :class="{ active: groupMode === 'event' }"
                type="button"
                :aria-pressed="String(groupMode === 'event')"
                @click="changeGroupMode('event')"
              >
                逐条
              </button>
              <button
                class="notice-mode-btn"
                :class="{ active: groupMode === 'card' }"
                type="button"
                :aria-pressed="String(groupMode === 'card')"
                @click="changeGroupMode('card')"
              >
                按项目
              </button>
            </div>
            <button
              class="sb-btn sb-btn-ghost sb-btn-sm notice-read-all"
              type="button"
              :disabled="unreadCount <= 0 || markingAll"
              @click="markAll"
            >
              {{ markingAll ? '处理中…' : '全部已读' }}
            </button>
          </div>
        </div>

        <p class="notice-lead">
          这里记录别人在星桥真实帮你点过的 Star、Fork，以及你关注的作者新发布的项目；点开一条会标为已读并打开项目详情。「按项目」会把同一仓库的动态合并成一组，适合一次看全。需要回 Star 的伙伴，仍会出现在「回赞提醒」里。
        </p>

        <p v-if="loading && !hasItems" class="notice-state">正在整理通知…</p>
        <div v-else-if="error && !hasItems" class="notice-state is-error">
          <p>{{ error }}</p>
          <button class="sb-btn sb-btn-ghost sb-btn-sm" type="button" @click="load(1, true)">
            重新加载
          </button>
        </div>
        <div v-else-if="!hasItems" class="notice-empty">
          <span class="notice-empty-icon"><AppIcon name="bell" :size="23" /></span>
          <h3>{{ filter === 'unread' ? '没有未读通知' : filter === 'project' ? '关注作者还没有新项目' : '还没有收到通知' }}</h3>
          <p v-if="filter === 'project'">关注感兴趣的作者后，他们新发布的项目会在这里提醒你。</p>
          <p v-else>把仓库分享给朋友，别人登录帮你点 Star 或 Fork 后，这里会记下这份支持。</p>
        </div>

        <template v-else>
          <ul v-if="groupMode === 'event'" class="notice-list">
            <li
              v-for="item in items"
              :key="item.eventKey"
              class="notice-item"
              :class="{ 'is-unread': !item.read }"
            >
              <button class="notice-item-main" type="button" @click="openItem(item)">
                <span class="notice-actor" aria-hidden="true">
                  <img
                    v-if="actorAvatar(item) && !brokenAvatars[item.eventKey]"
                    :src="actorAvatar(item)"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    referrerpolicy="no-referrer"
                    @error="brokenAvatars[item.eventKey] = true"
                  />
                  <template v-else>{{ actorInitial(item) }}</template>
                </span>
                <span class="notice-copy">
                  <span class="notice-line">
                    <strong>{{ item.actor?.name || '匿名伙伴' }}</strong>
                    {{ latestActionText(item.eventType) }}
                  </span>
                  <span class="notice-repo">{{ repoName(item.title) }}</span>
                  <span class="notice-meta">
                    <time :datetime="item.createdAt">{{ getPastTimeString(item.createdAt) }}</time>
                    <span v-if="!item.read" class="notice-unread-tag">未读</span>
                  </span>
                </span>
              </button>
              <button
                v-if="!item.read"
                class="notice-item-read"
                type="button"
                :disabled="markingKey === item.eventKey"
                :aria-label="`把 ${item.actor?.name || '这条通知'} 的帮助标为已读`"
                @click="markOne(item)"
              >
                {{ markingKey === item.eventKey ? '…' : '标为已读' }}
              </button>
            </li>
          </ul>

          <ul v-else class="notice-list notice-group-list">
            <li
              v-for="group in groups"
              :key="groupKey(group)"
              class="notice-item notice-group-item"
              :class="{ 'is-unread': !group.read }"
            >
              <button class="notice-item-main" type="button" @click="openGroup(group)">
                <span class="notice-actors" aria-hidden="true">
                  <span
                    v-for="(actor, index) in group.actors.slice(0, 3)"
                    :key="`${groupKey(group)}:${index}`"
                    class="notice-actor notice-actor-stack"
                  >
                    <img
                      v-if="groupActorAvatar(actor, group, index)"
                      :src="groupActorAvatar(actor, group, index)"
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerpolicy="no-referrer"
                      @error="brokenGroupAvatar(group, index)"
                    />
                    <template v-else>{{ actorInitialOf(actor) }}</template>
                  </span>
                  <span v-if="group.actorCount > 3" class="notice-actor-more">+{{ group.actorCount - 3 }}</span>
                </span>
                <span class="notice-copy">
                  <span class="notice-repo notice-group-repo">{{ repoName(group.title) }}</span>
                  <span class="notice-line">
                    <template v-if="group.actors.length === 1">
                      <strong>{{ group.actors[0]?.name || '匿名伙伴' }}</strong>
                      {{ latestActionText(group.latestEventType) }}
                    </template>
                    <template v-else>
                      <strong>{{ group.actors[0]?.name || '匿名伙伴' }}</strong>
                      等 {{ group.actorCount }} 位伙伴 · 共 {{ group.totalCount }} 条动态
                    </template>
                  </span>
                  <span class="notice-meta">
                    <time :datetime="group.latestAt">最新 {{ getPastTimeString(group.latestAt) }}</time>
                    <span v-if="group.unreadCount > 0" class="notice-unread-tag">{{ group.unreadCount }} 条未读</span>
                  </span>
                </span>
              </button>
              <button
                v-if="group.unreadCount > 0"
                class="notice-item-read"
                type="button"
                :disabled="markingGroupKey === groupKey(group)"
                :aria-label="`把 ${repoName(group.title)} 的通知全部标为已读`"
                @click="markGroup(group)"
              >
                {{ markingGroupKey === groupKey(group) ? '…' : '标为已读' }}
              </button>
            </li>
          </ul>

          <div v-if="page < pageCount" class="notice-more">
            <button
              class="sb-btn sb-btn-ghost sb-btn-sm"
              type="button"
              :disabled="loading"
              @click="load(page + 1, false)"
            >
              {{ loading ? '加载中…' : groupMode === 'card' ? `加载更多（还有 ${Math.max(0, count - groups.length)} 组）` : `加载更多（还有 ${Math.max(0, count - items.length)} 条）` }}
            </button>
          </div>
        </template>
      </div>
    </el-dialog>
  </template>
</template>

<script>
import bus from '@/lib/bus.js'
import AppIcon from '@/components/AppIcon.vue'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationCardRead,
  markNotificationRead,
} from '@/api/api'
import { errorMessage } from '@/lib/msg'
import { getUserType, isLogin } from '@/api/login'
import { avatarUrl } from '@/lib/avatar.js'
import { getPastTimeString } from '@/utils/time'
import { getRepoFullName } from '@/lib/share.js'

export default {
  name: 'NotificationCenter',
  components: { AppIcon },
  props: {
    mobile: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      loggedIn: false,
      type: 'GitHub',
      visible: false,
      loading: false,
      error: '',
      filter: 'all',
      groupMode: 'event',
      page: 1,
      pageCount: 0,
      count: 0,
      items: [],
      groups: [],
      counts: { all: 0, star: 0, fork: 0, project: 0, unread: 0 },
      unreadCount: 0,
      markingKey: '',
      markingGroupKey: '',
      markingAll: false,
      brokenAvatars: {},
      requestSeq: 0,
      pollTimer: null,
    }
  },
  computed: {
    hasItems() {
      return this.groupMode === 'card' ? this.groups.length > 0 : this.items.length > 0
    },
    noticeAriaLabel() {
      if (this.unreadCount <= 0) return '通知'
      const badge = String(this.badgeText ?? '').trim()
      return badge
        ? `通知 ${badge}，${this.unreadCount} 条未读`
        : `通知，${this.unreadCount} 条未读`
    },
    badgeText() {
      return this.unreadCount > 99 ? '99+' : String(this.unreadCount)
    },
    tabs() {
      return [
        { value: 'all', label: '全部', count: this.counts.all },
        { value: 'unread', label: '未读', count: this.counts.unread },
        { value: 'star', label: '收到 Star', count: this.counts.star },
        { value: 'fork', label: '收到 Fork', count: this.counts.fork },
        { value: 'project', label: '关注动态', count: this.counts.project },
      ]
    },
  },
  mounted() {
    this.syncLogin()
    bus.on('afterUpdated', this.syncLogin)
    document.addEventListener('visibilitychange', this.handleVisibility)
    this.pollTimer = setInterval(() => {
      if (this.loggedIn && document.visibilityState === 'visible' && !this.visible) {
        this.refreshCounts()
      }
    }, 30000)
  },
  beforeUnmount() {
    bus.off('afterUpdated', this.syncLogin)
    document.removeEventListener('visibilitychange', this.handleVisibility)
    if (this.pollTimer) clearInterval(this.pollTimer)
  },
  methods: {
    getPastTimeString,
    syncLogin() {
      this.type = getUserType()
      this.loggedIn = isLogin(this.type)
      if (this.loggedIn) {
        this.refreshCounts()
      } else {
        this.visible = false
        this.items = []
        this.groups = []
        this.counts = { all: 0, star: 0, fork: 0, project: 0, unread: 0 }
        this.unreadCount = 0
      }
    },
    handleVisibility() {
      if (document.visibilityState === 'visible' && this.loggedIn) {
        this.refreshCounts()
      }
    },
    async refreshCounts() {
      const type = getUserType()
      if (!isLogin(type)) return
      try {
        const res = await getNotifications(type, { filter: 'all', page: 1 })
        if (res.error || type !== getUserType()) return
        this.counts = { all: 0, star: 0, fork: 0, project: 0, unread: 0, ...(res.counts || {}) }
        this.unreadCount = Number(res.unreadCount) || 0
      } catch {
        // 静默刷新失败不影响当前页面
      }
    },
    openDialog() {
      if (!isLogin(getUserType())) return
      this.visible = true
      this.filter = 'all'
      this.groupMode = 'event'
      this.items = []
      this.groups = []
      this.page = 1
      this.pageCount = 0
      this.error = ''
      this.load(1, true)
    },
    changeFilter(value) {
      if (this.filter === value) return
      this.filter = value
      this.items = []
      this.groups = []
      this.page = 1
      this.load(1, true)
    },
    changeGroupMode(mode) {
      if (this.groupMode === mode) return
      this.groupMode = mode
      this.items = []
      this.groups = []
      this.page = 1
      this.pageCount = 0
      this.load(1, true)
    },
    async load(page = 1, replace = false) {
      const seq = ++this.requestSeq
      const mode = this.groupMode
      this.loading = true
      try {
        const res = await getNotifications(getUserType(), {
          filter: this.filter,
          page,
          group: mode,
        })
        if (seq !== this.requestSeq) return
        if (res.error) {
          this.error = res.error
          if (!replace) errorMessage(res.error)
          return
        }
        this.error = ''
        this.counts = { ...this.counts, ...(res.counts || {}) }
        this.unreadCount = Number(res.unreadCount) || 0
        this.count = Number(res.count) || 0
        this.page = Number(res.page) || page
        this.pageCount = Number(res.pageCount) || 0
        if (mode === 'card') {
          this.groups = replace ? res.groups : [...this.groups, ...res.groups]
          this.items = []
        } else {
          this.items = replace ? res.data : [...this.items, ...res.data]
          this.groups = []
        }
      } finally {
        if (seq === this.requestSeq) this.loading = false
      }
    },
    actorAvatar(item) {
      return this.avatarFor(item?.actor)
    },
    avatarFor(actor) {
      return avatarUrl(actor?.avatar)
    },
    actorInitialOf(actor) {
      return String(actor?.name || 'S').trim().charAt(0).toUpperCase() || 'S'
    },
    actorInitial(item) {
      return this.actorInitialOf(item?.actor)
    },
    groupKey(group) {
      return `${group?.type || getUserType()}:${group?.cardId}`
    },
    groupActorAvatar(actor, group, index) {
      if (this.brokenAvatars[`${this.groupKey(group)}:${index}`]) return ''
      return this.avatarFor(actor)
    },
    brokenGroupAvatar(group, index) {
      this.brokenAvatars[`${this.groupKey(group)}:${index}`] = true
    },
    latestActionText(eventType) {
      return eventType === 'fork'
        ? 'Fork 了你的仓库'
        : eventType === 'project'
          ? '发布了新项目'
          : '帮你的仓库点了 Star'
    },
    repoName(title) {
      return getRepoFullName(title)
    },
    applyLocalRead(item) {
      if (item.read) return
      item.read = true
      this.counts.unread = Math.max(0, Number(this.counts.unread) - 1)
      this.unreadCount = this.counts.unread
      if (this.filter === 'unread') {
        this.items = this.items.filter((entry) => entry.eventKey !== item.eventKey)
        this.count = Math.max(0, Number(this.count) - 1)
        this.pageCount = Math.ceil(this.count / 20)
      }
    },
    applyLocalGroupRead(group) {
      const unread = Number(group.unreadCount) || 0
      group.unreadCount = 0
      group.read = true
      if (unread > 0) {
        this.counts.unread = Math.max(0, Number(this.counts.unread) - unread)
        this.unreadCount = this.counts.unread
      }
      if (this.filter === 'unread') {
        const key = this.groupKey(group)
        this.groups = this.groups.filter((item) => this.groupKey(item) !== key)
        this.count = Math.max(0, Number(this.count) - 1)
        this.pageCount = Math.ceil(this.count / 20)
      }
    },
    async markGroup(group) {
      if (!group || group.read || this.markingGroupKey) return true
      const key = this.groupKey(group)
      this.markingGroupKey = key
      try {
        const res = await markNotificationCardRead(group.type || getUserType(), group.cardId)
        if (!res.ok) {
          errorMessage(res.message)
          return false
        }
        this.applyLocalGroupRead(group)
        return true
      } finally {
        this.markingGroupKey = ''
      }
    },
    async openGroup(group) {
      const ok = await this.markGroup(group)
      if (!ok) return
      this.visible = false
      bus.emit('openProjectDetail', { id: group.cardId, type: group.type })
    },
    async markOne(item) {
      if (!item || item.read || this.markingKey) return true
      const type = item.type || getUserType()
      this.markingKey = item.eventKey
      try {
        const res = await markNotificationRead(type, item.eventKey)
        if (!res.ok) {
          errorMessage(res.message)
          return false
        }
        this.applyLocalRead(item)
        return true
      } finally {
        this.markingKey = ''
      }
    },
    async openItem(item) {
      const ok = await this.markOne(item)
      if (!ok) return
      this.visible = false
      bus.emit('openProjectDetail', { id: item.cardId, type: item.type })
    },
    async markAll() {
      if (this.markingAll || this.unreadCount <= 0) return
      this.markingAll = true
      try {
        const res = await markAllNotificationsRead(getUserType())
        if (!res.ok) {
          errorMessage(res.message)
          return
        }
        this.counts.unread = 0
        this.unreadCount = 0
        this.items.forEach((item) => {
          item.read = true
        })
        this.groups.forEach((group) => {
          group.unreadCount = 0
          group.read = true
        })
        if (this.filter === 'unread') {
          this.filter = 'all'
          await this.load(1, true)
        }
      } finally {
        this.markingAll = false
      }
    },
  },
}
</script>

<style>
.notice-trigger {
  position: relative;
  padding: 0 10px;
}

.notice-trigger.is-mobile {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--sb-line);
  border-radius: 50%;
  background: linear-gradient(180deg, #fffdf8 0%, var(--sb-surface) 100%);
  color: var(--sb-muted);
  box-shadow: var(--sb-shadow-sm);
}

.notice-trigger.is-mobile:active {
  color: var(--sb-ink);
  border-color: var(--sb-line-strong);
  background: #f2ede3;
}

.notice-label {
  font-size: 13px;
}

.notice-badge {
  position: absolute;
  top: -5px;
  right: -5px;
  display: grid;
  place-items: center;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  background: #e25b45;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 2px 6px rgba(120, 30, 18, 0.35);
}

.notifications-dialog .el-dialog__body {
  max-height: calc(100vh - 118px);
  max-height: calc(100dvh - 118px);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.notifications-dialog .notice-body {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.notifications-dialog .notice-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.notifications-dialog .notice-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: #f1eadc;
}

.notifications-dialog .notice-tab {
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

.notifications-dialog .notice-tab.active {
  background: #fffdf8;
  color: var(--sb-ink);
  box-shadow: 0 2px 8px -4px rgba(20, 33, 58, 0.35);
}

.notifications-dialog .notice-tab-count {
  min-width: 16px;
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(20, 33, 58, 0.08);
  color: var(--sb-muted);
  font-size: 10.5px;
  line-height: 1.4;
  text-align: center;
}

.notifications-dialog .notice-tab.active .notice-tab-count {
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
}

.notifications-dialog .notice-read-all {
  height: 32px;
  min-height: 32px;
  font-size: 12px;
}

.notifications-dialog .notice-lead {
  margin: 0;
  color: var(--sb-muted);
  font-size: 12.5px;
  line-height: 1.65;
}

.notifications-dialog .notice-state,
.notifications-dialog .notice-empty {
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

.notifications-dialog .notice-empty h3 {
  margin: 2px 0 0;
  color: var(--sb-ink);
  font-size: 16px;
}

.notifications-dialog .notice-empty p {
  margin: 0;
  max-width: 360px;
  line-height: 1.65;
}

.notifications-dialog .notice-empty-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
}

.notifications-dialog .notice-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.notifications-dialog .notice-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 11px;
  border: 1px solid var(--sb-line);
  border-radius: 13px;
  background: #fbf8f1;
}

.notifications-dialog .notice-item.is-unread {
  border-color: rgba(185, 138, 61, 0.36);
  background: #fffaf0;
}

.notifications-dialog .notice-item-main {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.notifications-dialog .notice-actor {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  overflow: hidden;
  border-radius: 50%;
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
  font-size: 13px;
  font-weight: 700;
}

.notifications-dialog .notice-actor img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.notifications-dialog .notice-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.notifications-dialog .notice-line {
  color: var(--sb-ink);
  font-size: 13px;
  line-height: 1.5;
}

.notifications-dialog .notice-line strong {
  font-weight: 700;
}

.notifications-dialog .notice-repo {
  margin-top: 1px;
  overflow: hidden;
  color: var(--sb-primary);
  font-family: var(--sb-mono);
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notifications-dialog .notice-meta {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 3px;
  color: var(--sb-muted);
  font-size: 11px;
}

.notifications-dialog .notice-unread-tag {
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
  font-size: 10px;
  font-weight: 700;
}

.notifications-dialog .notice-item-read {
  flex-shrink: 0;
  height: 30px;
  padding: 0 9px;
  border: 1px solid var(--sb-line-strong);
  border-radius: 9px;
  background: #fffdf8;
  color: var(--sb-muted);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 650;
  cursor: pointer;
}

.notifications-dialog .notice-item-read:hover {
  border-color: var(--sb-gold);
  color: var(--sb-star-ink);
}

.notifications-dialog .notice-more {
  display: flex;
  justify-content: center;
  padding-top: 2px;
}

.notifications-dialog .notice-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.notifications-dialog .notice-mode {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: #f1eadc;
}

.notifications-dialog .notice-mode-btn {
  height: 26px;
  padding: 0 9px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--sb-muted);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 650;
  cursor: pointer;
}

.notifications-dialog .notice-mode-btn.active {
  background: #fffdf8;
  color: var(--sb-ink);
  box-shadow: 0 2px 8px -4px rgba(20, 33, 58, 0.35);
}

.notifications-dialog .notice-actor-stack {
  margin-left: -7px;
  border: 2px solid #fffaf0;
  box-sizing: content-box;
}

.notifications-dialog .notice-actor-stack:first-child {
  margin-left: 0;
}

.notifications-dialog .notice-actors {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding-left: 0;
}

.notifications-dialog .notice-actor-more {
  display: grid;
  place-items: center;
  min-width: 26px;
  height: 26px;
  margin-left: -5px;
  padding: 0 5px;
  border: 2px solid #fffaf0;
  border-radius: 999px;
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
  font-size: 10px;
  font-weight: 700;
  box-sizing: content-box;
}

.notifications-dialog .notice-group-repo {
  display: block;
  margin: 0 0 2px;
  overflow: visible;
  color: var(--sb-ink);
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.35;
  text-overflow: clip;
  white-space: normal;
  overflow-wrap: anywhere;
}

.notifications-dialog .notice-group-item .notice-copy {
  gap: 1px;
}

.notifications-dialog .notice-group-item .notice-meta {
  flex-wrap: wrap;
  row-gap: 3px;
}

.notifications-dialog .notice-group-item .notice-meta time,
.notifications-dialog .notice-group-item .notice-unread-tag {
  white-space: nowrap;
}

@media (max-width: 640px) {
  .notifications-dialog .el-dialog__body {
    max-height: calc(100vh - 132px);
    max-height: calc(100dvh - 132px);
    padding: 14px 18px 18px;
  }

  .notifications-dialog .notice-tab {
    height: 34px;
    padding: 0 8px;
    font-size: 11.5px;
  }

  .notifications-dialog .notice-read-all {
    min-height: 38px;
  }

  .notifications-dialog .notice-item {
    align-items: flex-start;
  }

  .notifications-dialog .notice-item-read {
    height: 34px;
    padding: 0 8px;
  }

  .notifications-dialog .notice-group-item {
    gap: 6px;
    padding-right: 9px;
    padding-left: 9px;
  }

  .notifications-dialog .notice-group-item .notice-item-main {
    gap: 8px;
  }

  .notifications-dialog .notice-group-repo {
    font-size: 13px;
  }
}

@media (max-width: 350px) {
  .notifications-dialog .notice-group-item {
    flex-wrap: wrap;
  }

  .notifications-dialog .notice-group-item .notice-item-main {
    flex: 1 1 100%;
  }

  .notifications-dialog .notice-group-item .notice-item-read {
    margin-left: auto;
  }
}
</style>

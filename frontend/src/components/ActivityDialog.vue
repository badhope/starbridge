<template>
  <el-dialog
    v-model="visible"
    class="sb-dialog activity-dialog"
    width="min(620px, 92vw)"
    align-center
    append-to-body
    :show-close="false"
  >
    <template #header>
      <div class="dialog-head">
        <div>
          <span class="dialog-kicker">互助手记</span>
          <h2 class="dialog-title">{{ isReceived ? '收到的帮助' : '我的互助记录' }}</h2>
        </div>
        <button
          class="dialog-close"
          type="button"
          :aria-label="isReceived ? '关闭收到的帮助' : '关闭我的互助记录'"
          @click="visible = false"
        >
          <AppIcon name="x" :size="17" />
        </button>
      </div>
    </template>

    <div class="activity-body">
      <div class="activity-tabs" role="tablist" :aria-label="isReceived ? '收到的帮助类型' : '互助记录类型'">
        <button
          class="activity-tab"
          :class="{ active: activeTab === 'stars' }"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'stars'"
          @click="switchTab('stars')"
        >
          <AppIcon name="star-filled" :size="14" />
          {{ isReceived ? '收到的 Star' : '我帮过的 Star' }}
          <span class="activity-count">{{ stars.length }}</span>
        </button>
        <button
          class="activity-tab"
          :class="{ active: activeTab === 'forks' }"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'forks'"
          @click="switchTab('forks')"
        >
          <AppIcon name="fork" :size="14" />
          {{ isReceived ? '收到的 Fork' : '我 Fork 的仓库' }}
          <span class="activity-count">{{ forks.length }}</span>
        </button>
      </div>

      <p class="activity-lead">
        {{
          isReceived
            ? '这里记录别人在星桥真实帮你点过的 Star 与做过的 Fork；还没回 Star 的伙伴，会出现在「回赞提醒」里。'
            : '这里记录你在星桥真实完成的 Star 与 Fork；帮过你的人，会出现在「回赞提醒」里等你回 Star。'
        }}
      </p>

      <p v-if="loading" class="activity-state">
        {{ isReceived ? '正在整理收到的帮助…' : '正在翻阅你的互助记录…' }}
      </p>
      <div v-else-if="error" class="activity-state is-error">
        <p>{{ error }}</p>
        <button class="sb-btn sb-btn-ghost sb-btn-sm" type="button" @click="load">
          重新加载
        </button>
      </div>

      <div v-else-if="!currentItems.length" class="activity-empty">
        <span class="activity-empty-icon">
          <AppIcon :name="activeTab === 'stars' ? 'star' : 'fork'" :size="24" />
        </span>
        <h3>{{ emptyTitle }}</h3>
        <p>{{ emptyDesc }}</p>
        <button
          class="sb-btn sb-btn-primary sb-btn-sm"
          type="button"
          @click="isReceived ? (visible = false) : goBrowse()"
        >
          {{ isReceived ? '知道了' : '去项目广场看看' }}
          <AppIcon v-if="!isReceived" name="arrow-up-right" :size="14" />
        </button>
      </div>

      <ul v-else ref="activityList" class="activity-list">
        <li
          v-for="(item, index) in currentItems"
          :key="activeTab + '-' + item.cardId + '-' + index"
          class="activity-item"
        >
          <span class="activity-mark" aria-hidden="true">
            <img
              v-if="isReceived && actorAvatar(item)"
              :src="actorAvatar(item)"
              alt=""
              loading="lazy"
              decoding="async"
              referrerpolicy="no-referrer"
              @error="clearActorAvatar(item)"
            />
            <template v-else>{{ isReceived ? actorInitial(item) : repoInitial(item.title) }}</template>
          </span>
          <div class="activity-main">
            <div class="activity-row">
              <a
                class="activity-repo"
                :href="item.title"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{{ repoName(item.title) }}</span>
                <AppIcon name="arrow-up-right" :size="13" />
              </a>
              <time class="activity-time" :datetime="item.createdAt">
                {{
                  getPastTimeString(item.createdAt) +
                  (isReceived
                    ? activeTab === 'stars' ? ' 帮了你 Star' : ' Fork 了你的仓库'
                    : activeTab === 'stars' ? ' 帮点' : ' Fork')
                }}
              </time>
            </div>
            <p class="activity-context">
              {{ String(item.context || '').trim() || '作者还没有补充推荐语。' }}
            </p>
            <div v-if="isReceived" class="activity-meta">
              <span>来自 {{ item.actor?.name || '匿名伙伴' }}</span>
              <span>{{ activeTab === 'stars' ? '给你的项目点了一颗 Star' : '把你的仓库 Fork 到了 TA 的账号' }}</span>
            </div>
            <div v-else class="activity-meta">
              <span>来自 {{ item.owner?.name || '匿名作者' }}</span>
              <span>本站帮点 {{ Number(item.starCount) || 0 }} · Fork {{ Number(item.forkCount) || 0 }}</span>
            </div>
          </div>
        </li>
      </ul>
    </div>
  </el-dialog>
</template>

<script>
import { getMyActivity, getMyReceived } from '@/api/api'
import { getUserType } from '@/api/login'
import { getPastTimeString } from '@/utils/time'
import { avatarUrl } from '@/lib/avatar.js'

export default {
  name: 'ActivityDialog',
  props: {
    mode: {
      type: String,
      default: 'given',
    },
  },
  emits: ['browse'],
  data() {
    return {
      visible: false,
      loading: false,
      error: '',
      activeTab: 'stars',
      stars: [],
      forks: [],
      requestSeq: 0,
    }
  },
  computed: {
    isReceived() {
      return this.mode === 'received'
    },
    currentItems() {
      return this.activeTab === 'stars' ? this.stars : this.forks
    },
    emptyTitle() {
      if (this.isReceived) {
        return this.activeTab === 'stars' ? '还没有人帮点你的项目' : '还没有人 Fork 你的项目'
      }
      return this.activeTab === 'stars' ? '还没有帮点过项目' : '还没有 Fork 过仓库'
    },
    emptyDesc() {
      if (this.isReceived) {
        return this.activeTab === 'stars'
          ? '把项目分享给朋友，对方登录后帮你点一颗 Star，这里就会出现 TA 的名字。'
          : '有人 Fork 你的项目后会记在这里；也可以把项目分享给正在找代码参考的伙伴。'
      }
      return this.activeTab === 'stars'
        ? '去项目广场挑一个喜欢的仓库，点亮第一颗星，对方也会收到提醒。'
        : '在项目广场点「Fork 仓库」，把想跟进的开源项目复制到自己的账号下。'
    },
  },
  methods: {
    getPastTimeString,
    switchTab(tab) {
      this.activeTab = tab === 'forks' ? 'forks' : 'stars'
      this.$nextTick(() => {
        if (this.$refs.activityList) this.$refs.activityList.scrollTop = 0
      })
    },
    open(tab = 'stars') {
      this.visible = true
      this.activeTab = tab === 'forks' ? 'forks' : 'stars'
      this.load()
      this.$nextTick(() => {
        if (this.$refs.activityList) this.$refs.activityList.scrollTop = 0
      })
    },
    async load() {
      const seq = ++this.requestSeq
      this.loading = true
      this.error = ''
      const res = this.isReceived
        ? await getMyReceived(getUserType())
        : await getMyActivity(getUserType())
      if (seq !== this.requestSeq) return
      this.stars = res.stars || []
      this.forks = res.forks || []
      this.error = res.error || ''
      this.loading = false
    },
    actorAvatar(item) {
      return avatarUrl(item?.actor?.avatar)
    },
    actorInitial(item) {
      return String(item?.actor?.name || 'S').trim().charAt(0).toUpperCase() || 'S'
    },
    clearActorAvatar(item) {
      if (item && item.actor) item.actor.avatar = ''
    },
    repoName(title) {
      return String(title || '')
        .replace(/^https:\/\/github\.com\//, '')
        .replace(/^https:\/\/gitee\.com\//, '')
    },
    repoInitial(title) {
      const parts = this.repoName(title).split('/').filter(Boolean)
      const leaf = parts.pop() || '#'
      return leaf.charAt(0).toUpperCase()
    },
    goBrowse() {
      this.visible = false
      this.$emit('browse')
    },
  },
}
</script>

<style scoped>
.activity-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.activity-tabs {
  display: flex;
  gap: 6px;
  padding: 4px;
  border: 1px solid var(--sb-line);
  border-radius: 12px;
  background: var(--sb-surface-muted);
}

.activity-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--sb-muted);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.activity-tab.active {
  border-color: rgba(31, 63, 110, 0.16);
  background: var(--sb-surface);
  color: var(--sb-primary);
  box-shadow: 0 2px 8px rgba(16, 27, 49, 0.06);
}

.activity-count {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(31, 63, 110, 0.08);
  color: inherit;
  font-family: var(--sb-mono);
  font-size: 11.5px;
  font-weight: 700;
}

.activity-lead {
  margin: 0;
  color: var(--sb-muted);
  font-size: 12.5px;
  line-height: 1.65;
}

.activity-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin: 8px 0;
  padding: 26px 16px;
  border: 1px dashed var(--sb-line);
  border-radius: 16px;
  color: var(--sb-muted);
  font-size: 13px;
  text-align: center;
}

.activity-state p {
  margin: 0;
}

.activity-state.is-error {
  color: var(--sb-danger, #c0392b);
}

.activity-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 28px 18px 26px;
  border: 1px dashed var(--sb-line);
  border-radius: 16px;
  background: linear-gradient(180deg, #fbf7ee 0%, #fbf6ec 100%);
  text-align: center;
}

.activity-empty-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 15px;
  background: var(--sb-star-soft, #fff6e5);
  color: var(--sb-star, #b7791f);
}

.activity-empty h3 {
  margin: 4px 0 0;
  color: var(--sb-ink);
  font-size: 15px;
}

.activity-empty p {
  max-width: 320px;
  margin: 0 0 6px;
  color: var(--sb-muted);
  font-size: 12.5px;
  line-height: 1.65;
}

.activity-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
  max-height: min(50vh, 430px);
  margin: 0;
  padding: 0 4px 0 0;
  overflow-y: auto;
  list-style: none;
  overscroll-behavior: contain;
}

.activity-item {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 12px 13px;
  border: 1px solid var(--sb-line);
  border-radius: 14px;
  background: var(--sb-surface);
}

.activity-mark {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 11px;
  background: linear-gradient(155deg, #e8edf3 0%, #fbf7ee 100%);
  color: var(--sb-primary);
  font-family: var(--sb-mono);
  font-size: 14px;
  font-weight: 700;
}

.activity-mark img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.activity-main {
  flex: 1;
  min-width: 0;
}

.activity-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.activity-repo {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  color: var(--sb-ink);
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.4;
  text-decoration: none;
  word-break: break-word;
}

.activity-repo:hover {
  color: var(--sb-primary);
}

.activity-repo :deep(svg) {
  flex-shrink: 0;
}

.activity-time {
  flex-shrink: 0;
  padding-top: 2px;
  color: var(--sb-faint);
  font-size: 12px;
  white-space: nowrap;
}

.activity-context {
  display: -webkit-box;
  margin: 5px 0 0;
  overflow: hidden;
  color: var(--sb-muted);
  font-size: 12.5px;
  line-height: 1.55;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.activity-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 7px;
  color: var(--sb-faint);
  font-size: 12px;
}

@media (max-width: 560px) {
  .activity-tab {
    gap: 4px;
    padding: 0 6px;
    font-size: 12px;
  }

  .activity-item {
    padding: 11px;
  }

  .activity-time {
    font-size: 11.5px;
  }

  .activity-row {
    flex-direction: column;
    gap: 4px;
  }
}

@media (max-width: 380px) {
  .activity-tabs {
    gap: 3px;
    padding: 3px;
  }
  .activity-tab {
    gap: 4px;
    padding: 0 6px;
    font-size: 12px;
    white-space: nowrap;
  }
  .activity-count {
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    font-size: 11px;
  }
}
</style>
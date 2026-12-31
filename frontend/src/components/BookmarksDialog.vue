<template>
  <el-dialog
    v-model="visible"
    class="sb-dialog bookmarks-dialog"
    width="min(680px, 92vw)"
    align-center
    append-to-body
    :show-close="false"
  >
    <template #header>
      <div class="dialog-head">
        <div>
          <span class="dialog-kicker">稍后再看</span>
          <h2 class="dialog-title">我的收藏</h2>
        </div>
        <button
          class="dialog-close"
          type="button"
          aria-label="关闭我的收藏"
          @click="visible = false"
        >
          <AppIcon name="x" :size="17" />
        </button>
      </div>
    </template>

    <div class="bookmarks-body">
      <p class="bookmarks-lead">
        先把感兴趣的项目存着，不必当场决定要不要帮点。想参与时再打开仓库读 README，顺手点 Star 或提个小 PR。
      </p>

      <p v-if="loading && !items.length" class="bookmarks-state">正在整理你的收藏…</p>
      <div v-else-if="error && !items.length" class="bookmarks-state is-error">
        <p>{{ error }}</p>
        <button class="sb-btn sb-btn-ghost sb-btn-sm" type="button" @click="load(1, true)">
          重新加载
        </button>
      </div>
      <div v-else-if="!items.length" class="bookmarks-empty">
        <span class="bookmarks-empty-icon">
          <AppIcon name="bookmark" :size="24" />
        </span>
        <h3>还没有收藏项目</h3>
        <p>在项目详情里点「收藏」，就能把项目放进这里，之后慢慢看。</p>
        <button class="sb-btn sb-btn-primary sb-btn-sm" type="button" @click="goBrowse">
          去项目广场看看
          <AppIcon name="arrow-up-right" :size="14" />
        </button>
      </div>

      <template v-else>
        <ul class="bookmarks-list">
          <li v-for="item in items" :key="item.id" class="bookmark-item">
            <span class="bookmark-mark" aria-hidden="true">{{ repoInitial(item.title) }}</span>
            <div class="bookmark-main">
              <div class="bookmark-row">
                <button class="bookmark-repo" type="button" @click="openCard(item)">
                  <span>{{ repoName(item.title) }}</span>
                  <AppIcon name="chevron-right" :size="13" />
                </button>
                <span class="bookmark-owner">{{ item.owner?.name || '匿名作者' }}</span>
              </div>
              <p class="bookmark-context">
                {{ String(item.context || item.repo?.description || '').trim() || '作者还没有补充推荐语。' }}
              </p>
              <div class="bookmark-meta">
                <span>
                  <AppIcon name="star-filled" :size="12" />
                  本站帮点 {{ Number(item.starCount) || 0 }}
                </span>
                <span>
                  <AppIcon name="fork" :size="12" />
                  本站 Fork {{ Number(item.forkCount) || 0 }}
                </span>
                <span v-if="item.repo?.language">{{ item.repo.language }}</span>
              </div>
              <div class="bookmark-actions">
                <button
                  class="sb-btn sb-btn-primary sb-btn-sm"
                  type="button"
                  @click="openCard(item)"
                >
                  打开详情
                </button>
                <a
                  class="sb-btn sb-btn-ghost sb-btn-sm bookmark-link"
                  :href="item.title"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  查看仓库
                  <AppIcon name="arrow-up-right" :size="13" />
                </a>
                <button
                  class="sb-btn sb-btn-ghost sb-btn-sm bookmark-remove"
                  type="button"
                  :disabled="removingId === item.id"
                  @click="remove(item)"
                >
                  {{ removingId === item.id ? '处理中…' : '取消收藏' }}
                </button>
              </div>
            </div>
          </li>
        </ul>

        <div v-if="hasMore" class="bookmarks-more">
          <button
            class="sb-btn sb-btn-ghost sb-btn-sm"
            type="button"
            :disabled="loading"
            @click="load(page + 1, false)"
          >
            {{ loading ? '加载中…' : `加载更多（还有 ${remaining} 个）` }}
          </button>
        </div>
      </template>
    </div>
  </el-dialog>
</template>

<script>
import bus from '@/lib/bus.js'
import AppIcon from '@/components/AppIcon.vue'
import { getBookmarks, unbookmarkCard } from '@/api/api'
import { errorMessage } from '@/lib/msg'
import { getUserType } from '@/api/login'
import { getRepoFullName } from '@/lib/share.js'

export default {
  name: 'BookmarksDialog',
  components: { AppIcon },
  emits: ['open-card', 'browse', 'count-changed'],
  data() {
    return {
      visible: false,
      loading: false,
      error: '',
      items: [],
      page: 1,
      pageCount: 0,
      total: 0,
      removingId: '',
      requestSeq: 0,
    }
  },
  computed: {
    hasMore() {
      return this.page < this.pageCount && this.items.length < this.total
    },
    remaining() {
      return Math.max(0, this.total - this.items.length)
    },
  },
  methods: {
    open() {
      this.visible = true
      this.items = []
      this.page = 1
      this.pageCount = 0
      this.total = 0
      this.error = ''
      this.load(1, true)
    },
    async load(page = 1, replace = false) {
      const seq = ++this.requestSeq
      this.loading = true
      if (replace) this.error = ''
      try {
        const res = await getBookmarks(getUserType(), page)
        if (seq !== this.requestSeq) return
        if (res.error) {
          this.error = res.error
          if (!replace) errorMessage(res.error)
          return
        }
        const list = Array.isArray(res.data) ? res.data : []
        this.items = replace ? list : [...this.items, ...list]
        this.page = Number(res.page) || page
        this.pageCount = Number(res.pageCount) || 0
        this.total = Number(res.count) || 0
        this.error = ''
        this.$emit('count-changed', this.total)
      } finally {
        if (seq === this.requestSeq) this.loading = false
      }
    },
    repoName(title) {
      return getRepoFullName(title)
    },
    repoInitial(title) {
      const full = getRepoFullName(title)
      const leaf = (full.includes('/') ? full.split('/').pop() : full) || '#'
      return leaf.trim().charAt(0).toUpperCase() || '#'
    },
    openCard(item) {
      this.visible = false
      this.$emit('open-card', item)
    },
    goBrowse() {
      this.visible = false
      this.$emit('browse')
    },
    async remove(item) {
      if (!item || this.removingId) return
      this.removingId = item.id
      try {
        const res = await unbookmarkCard(item.type || getUserType(), item.id)
        if (!res.ok) {
          errorMessage(res.message)
          return
        }
        this.items = this.items.filter((entry) => String(entry.id) !== String(item.id))
        this.total = Math.max(0, this.total - 1)
        this.pageCount = Math.ceil(this.total / 10)
        // 无论是否因当前页清空而回退重载，都先广播收藏态与计数，避免详情/卡片仍显示已收藏。
        this.$emit('count-changed', this.total)
        bus.emit('cardBookmarkChanged', {
          cardId: item.id,
          bookmarked: false,
          count: this.total,
        })
        if (!this.items.length && this.page > 1) {
          this.page = 1
          await this.load(1, true)
        }
      } finally {
        this.removingId = ''
      }
    },
  },
}
</script>

<style>
.bookmarks-dialog .el-dialog__body {
  max-height: calc(100vh - 118px);
  max-height: calc(100dvh - 118px);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.bookmarks-dialog .bookmarks-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.bookmarks-dialog .bookmarks-lead {
  margin: 0;
  color: var(--sb-muted);
  font-size: 13px;
  line-height: 1.7;
}

.bookmarks-dialog .bookmarks-state,
.bookmarks-dialog .bookmarks-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  padding: 26px 14px;
  border: 1px dashed var(--sb-line-strong);
  border-radius: 14px;
  background: #fbf8f1;
  color: var(--sb-muted);
  font-size: 13px;
  text-align: center;
}

.bookmarks-dialog .bookmarks-empty h3 {
  margin: 2px 0 0;
  color: var(--sb-ink);
  font-size: 16px;
}

.bookmarks-dialog .bookmarks-empty p {
  margin: 0 0 4px;
  max-width: 380px;
  line-height: 1.65;
}

.bookmarks-dialog .bookmarks-empty-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
}

.bookmarks-dialog .bookmarks-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bookmarks-dialog .bookmark-item {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 12px;
  border: 1px solid var(--sb-line);
  border-radius: 13px;
  background: #fbf8f1;
}

.bookmarks-dialog .bookmark-mark {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
  font-family: var(--sb-mono);
  font-size: 14px;
  font-weight: 700;
}

.bookmarks-dialog .bookmark-main {
  min-width: 0;
  flex: 1;
}

.bookmarks-dialog .bookmark-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 10px;
}

.bookmarks-dialog .bookmark-repo {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  max-width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--sb-ink);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
  overflow-wrap: anywhere;
}

.bookmarks-dialog .bookmark-repo:hover {
  color: var(--sb-primary);
}

.bookmarks-dialog .bookmark-owner {
  color: var(--sb-muted);
  font-size: 11.5px;
}

.bookmarks-dialog .bookmark-context {
  margin: 4px 0 0;
  color: var(--sb-muted);
  font-size: 12px;
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.bookmarks-dialog .bookmark-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  margin-top: 6px;
  color: var(--sb-muted);
  font-size: 11.5px;
}

.bookmarks-dialog .bookmark-meta span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.bookmarks-dialog .bookmark-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 9px;
}

.bookmarks-dialog .bookmark-link,
.bookmarks-dialog .bookmark-remove {
  height: 32px;
  min-height: 32px;
  padding: 0 10px;
  font-size: 12px;
  text-decoration: none;
}

.bookmarks-dialog .bookmark-remove {
  margin-left: auto;
  color: var(--sb-muted);
}

.bookmarks-dialog .bookmarks-more {
  display: flex;
  justify-content: center;
  padding-top: 2px;
}

@media (max-width: 640px) {
  .bookmarks-dialog .el-dialog__body {
    max-height: calc(100vh - 132px);
    max-height: calc(100dvh - 132px);
    overflow-y: auto;
    padding: 14px 18px 18px;
  }

  .bookmarks-dialog .bookmark-actions .sb-btn {
    flex: 1 1 auto;
    min-height: 38px;
  }

  .bookmarks-dialog .bookmark-remove {
    margin-left: 0;
  }
}
</style>

<template>
  <el-dialog
    v-model="visible"
    class="sb-dialog following-dialog"
    width="min(640px, 92vw)"
    align-center
    append-to-body
    :show-close="false"
  >
    <template #header>
      <div class="dialog-head">
        <div>
          <span class="dialog-kicker">关注动态</span>
          <h2 class="dialog-title">我关注的作者</h2>
        </div>
        <button
          class="dialog-close"
          type="button"
          aria-label="关闭我关注的作者"
          @click="visible = false"
        >
          <AppIcon name="x" :size="17" />
        </button>
      </div>
    </template>

    <div class="following-body">
      <p class="following-lead">
        关注感兴趣的作者后，他们之后在星桥发布新项目，会在通知中心里提醒你。关注只是便于发现，不会改变 1:1 帮点与回赞规则。
      </p>

      <p v-if="loading && !items.length" class="following-state">正在整理你关注的作者…</p>
      <div v-else-if="error && !items.length" class="following-state is-error">
        <p>{{ error }}</p>
        <button class="sb-btn sb-btn-ghost sb-btn-sm" type="button" @click="load(1, true)">
          重新加载
        </button>
      </div>
      <div v-else-if="!items.length" class="following-empty">
        <span class="following-empty-icon"><AppIcon name="user" :size="23" /></span>
        <h3>还没有关注任何作者</h3>
        <p>打开项目详情或作者主页，点「关注作者」就能在这里看到他们的更新入口。</p>
        <button class="sb-btn sb-btn-primary sb-btn-sm" type="button" @click="goBrowse">
          去项目广场看看
          <AppIcon name="arrow-up-right" :size="14" />
        </button>
      </div>

      <template v-else>
        <ul class="following-list">
          <li v-for="item in items" :key="item.name" class="following-item">
            <span class="following-avatar" aria-hidden="true">
              <img
                v-if="avatarOf(item) && !brokenAvatars[item.name]"
                :src="avatarOf(item)"
                alt=""
                loading="lazy"
                decoding="async"
                referrerpolicy="no-referrer"
                @error="brokenAvatars[item.name] = true"
              />
              <template v-else>{{ initialOf(item) }}</template>
            </span>
            <div class="following-main">
              <div class="following-title-row">
                <a
                  class="following-name"
                  :href="authorUrl(item)"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {{ item.name }}
                  <AppIcon name="arrow-up-right" :size="12" />
                </a>
                <span class="following-meta">
                  {{ Number(item.cardCount) || 0 }} 个公开项目 · {{ Number(item.followerCount) || 0 }} 位关注者
                </span>
              </div>
              <p class="following-time">
                关注于 {{ getPastTimeString(item.followedAt) }}
              </p>
            </div>
            <button
              class="sb-btn sb-btn-ghost sb-btn-sm following-remove"
              type="button"
              :disabled="removingName === item.name"
              :aria-label="`取消关注 ${item.name}`"
              @click="remove(item)"
            >
              {{ removingName === item.name ? '处理中…' : '取消关注' }}
            </button>
          </li>
        </ul>

        <div v-if="hasMore" class="following-more">
          <button
            class="sb-btn sb-btn-ghost sb-btn-sm"
            type="button"
            :disabled="loading"
            @click="load(page + 1, false)"
          >
            {{ loading ? '加载中…' : `加载更多（还有 ${remaining} 位）` }}
          </button>
        </div>
      </template>
    </div>
  </el-dialog>
</template>

<script>
import bus from '@/lib/bus.js'
import AppIcon from '@/components/AppIcon.vue'
import { getFollowingAuthors, unfollowAuthor } from '@/api/api'
import { errorMessage } from '@/lib/msg'
import { getUserType } from '@/api/login'
import { avatarUrl } from '@/lib/avatar.js'
import { getPastTimeString } from '@/utils/time'

export default {
  name: 'FollowingAuthorsDialog',
  components: { AppIcon },
  data() {
    return {
      visible: false,
      loading: false,
      error: '',
      items: [],
      total: 0,
      page: 1,
      pageCount: 0,
      removingName: '',
      brokenAvatars: {},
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
    getPastTimeString,
    open() {
      this.visible = true
      this.items = []
      this.total = 0
      this.page = 1
      this.pageCount = 0
      this.error = ''
      this.brokenAvatars = {}
      this.load(1, true)
    },
    async load(page = 1, replace = false) {
      const seq = ++this.requestSeq
      this.loading = true
      if (replace) this.error = ''
      try {
        const res = await getFollowingAuthors(getUserType(), page)
        if (seq !== this.requestSeq) return
        if (res.error) {
          this.error = res.error
          if (!replace) errorMessage(res.error)
          return
        }
        const list = Array.isArray(res.data) ? res.data : []
        this.items = replace ? list : [...this.items, ...list]
        this.total = Number(res.count) || 0
        this.page = Number(res.page) || page
        this.pageCount = Number(res.pageCount) || 0
        this.error = ''
      } finally {
        if (seq === this.requestSeq) this.loading = false
      }
    },
    avatarOf(item) {
      return avatarUrl(item?.avatar)
    },
    initialOf(item) {
      return String(item?.name || 'S').trim().charAt(0).toUpperCase() || 'S'
    },
    authorUrl(item) {
      const type = getUserType() === 'Gitee' ? '?type=Gitee' : ''
      return `/u/${encodeURIComponent(item.name)}${type}`
    },
    goBrowse() {
      this.visible = false
      bus.emit('updateCard', { myrepo: false, page: 1 })
    },
    async remove(item) {
      if (!item || this.removingName) return
      this.removingName = item.name
      try {
        const type = getUserType()
        const res = await unfollowAuthor(type, item.name)
        if (!res.ok) {
          errorMessage(res.message)
          return
        }
        this.items = this.items.filter((entry) => entry.name !== item.name)
        this.total = Math.max(0, this.total - 1)
        this.pageCount = Math.ceil(this.total / 10)
        bus.emit('authorFollowChanged', {
          type,
          name: item.name,
          following: false,
          followerCount: res.followerCount,
        })
        if (!this.items.length && this.page > 1) {
          this.page = 1
          await this.load(1, true)
        }
      } finally {
        this.removingName = ''
      }
    },
  },
}
</script>

<style>
.following-dialog .el-dialog__body {
  max-height: calc(100vh - 118px);
  max-height: calc(100dvh - 118px);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.following-dialog .following-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.following-dialog .following-lead {
  margin: 0;
  color: var(--sb-muted);
  font-size: 13px;
  line-height: 1.7;
}

.following-dialog .following-state,
.following-dialog .following-empty {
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

.following-dialog .following-state p,
.following-dialog .following-empty p {
  margin: 0;
  max-width: 360px;
  line-height: 1.65;
}

.following-dialog .following-empty h3 {
  margin: 2px 0 0;
  color: var(--sb-ink);
  font-size: 16px;
}

.following-dialog .following-empty-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
}

.following-dialog .following-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.following-dialog .following-item {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 12px;
  border: 1px solid var(--sb-line);
  border-radius: 13px;
  background: #fbf8f1;
}

.following-dialog .following-avatar {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  overflow: hidden;
  border-radius: 50%;
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
  font-size: 14px;
  font-weight: 700;
}

.following-dialog .following-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.following-dialog .following-main {
  flex: 1;
  min-width: 0;
}

.following-dialog .following-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 9px;
}

.following-dialog .following-name {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--sb-ink);
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
}

.following-dialog .following-name:hover {
  color: var(--sb-primary);
}

.following-dialog .following-meta {
  color: var(--sb-muted);
  font-size: 12px;
}

.following-dialog .following-time {
  margin: 4px 0 0;
  color: var(--sb-faint);
  font-size: 11.5px;
}

.following-dialog .following-remove {
  flex-shrink: 0;
  height: 32px;
  min-height: 32px;
  font-size: 12px;
}

.following-dialog .following-more {
  display: flex;
  justify-content: center;
  padding-top: 2px;
}

@media (max-width: 640px) {
  .following-dialog .el-dialog__body {
    max-height: calc(100vh - 132px);
    max-height: calc(100dvh - 132px);
    padding: 14px 18px 18px;
  }

  .following-dialog .following-item {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .following-dialog .following-main {
    flex-basis: calc(100% - 50px);
  }

  .following-dialog .following-remove {
    width: 100%;
    height: 36px;
  }
}
</style>

<template>
  <button
    class="sb-btn sb-btn-ghost bookmark-btn"
    :class="{ 'sb-btn-sm': !mobile, 'is-mobile': mobile, 'is-active': bookmarked }"
    type="button"
    :disabled="loading"
    :aria-pressed="String(bookmarked)"
    @click="toggle"
  >
    <span v-if="loading" class="sb-spin"></span>
    <AppIcon v-else :name="bookmarked ? 'bookmark-filled' : 'bookmark'" :size="mobile ? 16 : 15" />
    {{ loading ? '处理中…' : bookmarked ? '已收藏' : '收藏' }}
  </button>
</template>

<script>
import bus from '@/lib/bus.js'
import AppIcon from '@/components/AppIcon.vue'
import { bookmarkCard, unbookmarkCard } from '@/api/api'
import { bookmarkMessage, errorMessage, nologinMessage } from '@/lib/msg'
import { isLogin, getUserType } from '@/api/login.js'

export default {
  name: 'RepoBookmarkButton',
  components: { AppIcon },
  props: {
    card: {
      type: Object,
      required: true,
    },
    mobile: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['changed'],
  data() {
    return {
      loading: false,
      bookmarked: Boolean(this.card?.bookmarked),
    }
  },
  watch: {
    'card.bookmarked'(value) {
      this.bookmarked = Boolean(value)
    },
  },
  methods: {
    async toggle() {
      const type = this.card.type || getUserType()
      if (!isLogin(type)) {
        nologinMessage()
        return
      }
      if (this.loading) return
      const next = !this.bookmarked
      this.loading = true
      try {
        const res = next
          ? await bookmarkCard(type, this.card.id)
          : await unbookmarkCard(type, this.card.id)
        if (!res.ok) {
          errorMessage(res.message)
          return
        }
        this.bookmarked = res.bookmarked
        this.card.bookmarked = this.bookmarked
        bookmarkMessage(this.bookmarked)
        bus.emit('cardBookmarkChanged', {
          cardId: this.card.id,
          bookmarked: this.bookmarked,
          count: res.count,
        })
        this.$emit('changed', {
          cardId: this.card.id,
          bookmarked: this.bookmarked,
        })
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style scoped>
.bookmark-btn {
  min-width: 92px;
  height: 38px;
}

.bookmark-btn.is-active {
  border-color: rgba(185, 138, 61, 0.55);
  background: var(--sb-star-soft);
  color: var(--sb-star-ink);
}

.bookmark-btn.is-mobile {
  width: 100%;
  min-width: 0;
  height: 42px;
  border-radius: 12px;
  font-size: 13.5px;
}
</style>

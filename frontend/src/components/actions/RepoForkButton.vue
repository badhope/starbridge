<template>
  <button
    v-if="card.forked"
    class="sb-btn sb-btn-soft fork-btn"
    :class="{ 'sb-btn-sm': !mobile, 'is-mobile': mobile }"
    type="button"
    disabled
  >
    <AppIcon name="check" :size="16" />
    {{ forkedButton }}
  </button>
  <button
    v-else-if="forking"
    class="sb-btn sb-btn-ghost fork-btn"
    :class="{ 'sb-btn-sm': !mobile, 'is-mobile': mobile }"
    type="button"
    disabled
  >
    <span class="sb-spin"></span>
    {{ forkingButton }}
  </button>
  <button
    v-else-if="cooldown"
    class="sb-btn sb-btn-ghost fork-btn"
    :class="{ 'sb-btn-sm': !mobile, 'is-mobile': mobile }"
    type="button"
    disabled
  >
    <span class="sb-spin"></span>
    请稍候...
  </button>
  <button
    v-else
    class="sb-btn sb-btn-ghost fork-btn"
    :class="{ 'sb-btn-sm': !mobile, 'is-mobile': mobile }"
    type="button"
    @click="fork"
  >
    <AppIcon name="fork" :size="mobile ? 16 : 15" />
    {{ forkButton }}
  </button>
</template>

<script>
import bus from '@/lib/bus.js'
import { forkButton, forkingButton, forkedButton } from '@/assets/text.js'
import { forkCard, getSharedCard } from '@/api/api'
import {
  forkMessage,
  alreadyForkedMessage,
  errorMessage,
  nologinMessage,
} from '@/lib/msg'
import { isLogin, getUserType } from '@/api/login.js'

export default {
  name: 'RepoForkButton',
  props: {
    card: {
      type: Object,
      required: true,
    },
    cooldown: {
      type: Boolean,
      required: true,
    },
    mobile: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      forkButton,
      forkingButton,
      forkedButton,
      forking: false,
    }
  },
  methods: {
    syncCardState(data) {
      if (data.forkCount !== undefined) this.card.forkCount = data.forkCount
      if (data.forked !== undefined) this.card.forked = data.forked
      if (data.starCount !== undefined) this.card.starCount = data.starCount
      if (data.starred !== undefined) this.card.starred = data.starred
      if (data.repo) this.card.repo = data.repo
    },
    async refreshCardState(type) {
      try {
        const res = await getSharedCard(type, this.card.id)
        if (res.card) this.syncCardState(res.card)
      } catch {
        // 详情补拉失败时保留本地已 Fork 标记，不影响主流程
      }
    },
    emitForkChanged() {
      bus.emit('cardForkChanged', {
        cardId: this.card.id,
        forkCount: this.card.forkCount,
        forked: true,
      })
    },
    async fork() {
      const type = this.card.type || getUserType()
      if (!isLogin(type)) {
        nologinMessage()
        return
      }
      this.$emit('fork')
      this.forking = true
      try {
        const res = await forkCard(type, this.card.id)
        if (res.ok) {
          this.card.forked = true
          this.card.forkCount =
            res.card?.forkCount ?? (Number(this.card.forkCount) || 0) + 1
          if (res.card) this.syncCardState(res.card)
          forkMessage()
          this.emitForkChanged()
          bus.emit('afterUpdated')
          return
        }
        if (res.code === 'ALREADY_FORKED') {
          this.card.forked = true
          if (!Number(this.card.forkCount)) this.card.forkCount = 1
          alreadyForkedMessage()
          await this.refreshCardState(type)
          this.emitForkChanged()
          bus.emit('afterUpdated')
          return
        }
        errorMessage(res.message)
      } finally {
        this.forking = false
      }
    },
  },
}
</script>

<style scoped>
.fork-btn {
  min-width: 112px;
  height: 38px;
}

.fork-btn.is-mobile {
  width: 100%;
  min-width: 0;
  height: 42px;
  border-radius: 12px;
  font-size: 13.5px;
}
</style>

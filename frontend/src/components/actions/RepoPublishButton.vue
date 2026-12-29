<template>
  <div v-if="showButton" :class="mobile ? 'publish-inline' : 'public-wrap'">
    <RepoPublishDialog ref="dialog" :mobile="mobile" />
    <button
      v-if="mobile"
      class="publish-btn"
      type="button"
      @click="handleClick"
    >
      <AppIcon name="plus" :size="18" :stroke-width="2.2" />
      <span>发布仓库</span>
    </button>
    <button
      v-else
      class="sb-btn sb-btn-primary sb-btn-lg sb-btn-block public-button"
      type="button"
      @click="handleClick"
    >
      <AppIcon name="plus" :size="18" />
      发布仓库
    </button>
  </div>
</template>

<script>
import bus from '@/lib/bus.js'
import RepoPublishDialog from '@/components/RepoPublishDialog.vue'
import { nologinMessage } from '@/lib/msg.js'
import { isLogin } from '@/api/login.js'

export default {
  name: 'RepoPublishButton',
  components: { RepoPublishDialog },
  props: {
    mobile: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      logined: isLogin(),
    }
  },
  computed: {
    showButton() {
      return !this.mobile || this.logined
    },
  },
  mounted() {
    bus.on('afterUpdated', this.syncLoginState)
    if (!this.mobile) bus.on('openPublish', this.handleOpenPublish)
  },
  beforeUnmount() {
    bus.off('afterUpdated', this.syncLoginState)
    if (!this.mobile) bus.off('openPublish', this.handleOpenPublish)
  },
  methods: {
    syncLoginState() {
      this.logined = isLogin()
    },
    handleClick() {
      if (isLogin()) {
        this.$refs.dialog.openPage()
      } else {
        nologinMessage()
      }
    },
    handleOpenPublish(payload) {
      if (!isLogin()) {
        nologinMessage()
        return
      }
      const title = payload && typeof payload.title === 'string' ? payload.title : ''
      this.$refs.dialog?.openPage(title ? { title } : undefined)
    },
  },
}
</script>

<style scoped>
.public-wrap,
.publish-inline {
  width: 100%;
}

.publish-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 46px;
  padding: 0 18px;
  border: 0;
  border-radius: 14px;
  background: linear-gradient(135deg, #ffe5a8 0%, var(--sb-gold) 58%, #df9726 100%);
  color: #1b1407;
  font-family: inherit;
  font-size: 14.5px;
  font-weight: 800;
  letter-spacing: 0.01em;
  box-shadow: var(--sb-shadow-gold);
  cursor: pointer;
  transition: transform 0.16s ease, filter 0.18s ease;
}

.publish-btn:active {
  filter: brightness(0.96);
  transform: translateY(1px);
}

.publish-btn .app-icon {
  color: #3c2908;
  filter: drop-shadow(0 1px 0 rgba(255, 247, 220, 0.45));
}
</style>

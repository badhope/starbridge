<template>
  <button
    class="sb-btn sb-btn-ghost sb-btn-sm share-trigger"
    :class="{ 'share-trigger-icon': iconOnly }"
    type="button"
    :title="title"
    @click="openShare"
  >
    <AppIcon name="share" :size="15" />
    <span v-if="!iconOnly">{{ label }}</span>
    <span class="share-sr">{{ srText }}</span>
  </button>

  <ShareDialog ref="dialog" />
</template>

<script>
import ShareDialog from '@/components/ShareDialog.vue'
import { getCardShareMeta, getRepoFullName, getSiteShareMeta } from '@/lib/share.js'

export default {
  name: 'ShareButton',
  components: { ShareDialog },
  props: {
    card: {
      type: Object,
      default: null,
    },
    label: {
      type: String,
      default: '分享',
    },
    iconOnly: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    title() {
      if (this.card) {
        return '分享 ' + getRepoFullName(this.card.title)
      }
      return '分享 StarBridge 星桥'
    },
    srText() {
      if (this.iconOnly) return this.title
      const rest = this.title.replace(/^分享\s*/, '')
      return rest || this.label
    },
  },
  methods: {
    openShare() {
      const meta = this.card ? getCardShareMeta(this.card) : getSiteShareMeta()
      this.$refs.dialog.open(meta)
    },
  },
}
</script>

<style scoped>
.share-trigger {
  white-space: nowrap;
}

.share-trigger-icon {
  width: 38px;
  padding: 0;
}

.share-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
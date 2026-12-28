<template>
  <button class="sb-btn sb-btn-ghost sb-btn-sm" type="button" @click="edit">
    <AppIcon name="edit" :size="15" />
    {{ editButton }}
  </button>

  <RepoEditDialog ref="editDialog" :mobile="mobile" />
</template>

<script>
import { editButton } from '@/assets/text.js'
import RepoEditDialog from '@/components/RepoEditDialog.vue'

export default {
  name: 'RepoEditButton',
  components: { RepoEditDialog },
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
  data() {
    return {
      editButton,
    }
  },
  methods: {
    edit() {
      this.$refs.editDialog.openPage(this.card)
    },
  },
}
</script>

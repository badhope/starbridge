<template>
  <component
    :is="icon"
    class="app-icon"
    :size="size"
    :stroke-width="strokeWidth"
    :fill="filled ? 'currentColor' : 'none'"
    aria-hidden="true"
    focusable="false"
  />
</template>

<script>
import {
  ArrowUpRight,
  Bell,
  Bookmark,
  BookMarked,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleHelp,
  Clock,
  Compass,
  Copy,
  Download,
  Flag,
  GitFork,
  Github,
  Link,
  LogOut,
  Pencil,
  Plus,
  QrCode,
  ScrollText,
  Search,
  Share2,
  Shield,
  Sparkles,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-vue-next'

// 统一使用 Lucide 图标库；这里只维护全站语义名称到图标组件的映射。
const ICONS = {
  'arrow-up-right': ArrowUpRight,
  alert: CircleAlert,
  bell: Bell,
  bookmark: Bookmark,
  'bookmark-filled': Bookmark,
  check: Check,
  'chevron-down': ChevronDown,
  'chevron-right': ChevronRight,
  clock: Clock,
  compass: Compass,
  copy: Copy,
  download: Download,
  edit: Pencil,
  flag: Flag,
  fork: GitFork,
  github: Github,
  help: CircleHelp,
  link: Link,
  logout: LogOut,
  plus: Plus,
  qr: QrCode,
  repo: BookMarked,
  scroll: ScrollText,
  search: Search,
  share: Share2,
  shield: Shield,
  sparkles: Sparkles,
  star: Star,
  'star-filled': Star,
  trash: Trash2,
  user: User,
  x: X,
}

export default {
  name: 'AppIcon',
  props: {
    name: {
      type: String,
      required: true,
    },
    size: {
      type: [Number, String],
      default: 18,
    },
    strokeWidth: {
      type: [Number, String],
      default: 1.8,
    },
  },
  computed: {
    icon() {
      return ICONS[this.name] || CircleAlert
    },
    filled() {
      return this.name === 'star-filled' || this.name === 'bookmark-filled'
    },
  },
}
</script>

<style scoped>
.app-icon {
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
}
</style>

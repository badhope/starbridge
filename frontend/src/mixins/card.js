import bus from '@/lib/bus.js'
import { avatarUrl } from '@/lib/avatar.js'
import { isLogin } from '@/api/login'
import { getPastTimeString } from '@/utils/time'

export default {
  props: {
    data: {
      type: Array,
      default: () => [],
    },
    groups: {
      type: Array,
      default: () => [],
    },
    myrepo: {
      type: Boolean,
      required: true,
    },
    type: {
      type: String,
      required: true,
    },
    totalPage: {
      type: Number,
      required: true,
    },
    loading: {
      type: Boolean,
      default: false,
    },
    error: {
      type: String,
      default: '',
    },
    query: {
      type: String,
      default: '',
    },
  },
  emits: ['retry', 'clear-search', 'open-detail', 'filter'],
  data() {
    return {
      page: 1,
      expandedGroups: {},
    }
  },
  computed: {
    loggedIn() {
      return isLogin(this.type)
    },
    displayGroups() {
      if (this.groups.length) return this.groups
      if (this.data.length) {
        return [{ owner: null, isOwner: false, cards: this.data }]
      }
      return []
    },
  },
  mounted() {
    bus.on('updateCard', this.updatePage)
  },
  beforeUnmount() {
    bus.off('updateCard', this.updatePage)
  },
  methods: {
    getPastTimeString,
    normalizeText(value) {
      return String(value || '')
        .toLowerCase()
        .replace(/[\s，。,.!?！？：:；;、"'“”‘’（）()\-—_]/g, '')
    },
    hasDescription(item) {
      return Boolean(
        String(item.context || '').trim() ||
          String(item.repo?.description || '').trim()
      )
    },
    mainDescription(item) {
      return (
        String(item.context || '').trim() ||
        String(item.repo?.description || '').trim() ||
        '作者还没有补充项目简介。'
      )
    },
    officialDescription(item) {
      const desc = String(item.repo?.description || '').trim()
      const context = String(item.context || '').trim()
      if (!desc || !context) return ''
      const a = this.normalizeText(desc)
      const b = this.normalizeText(context)
      if (!a || !b || a === b || a.includes(b) || b.includes(a)) return ''
      return desc
    },
    repoUpdatedAt(item) {
      return item.repo?.pushedAt || item.updatedAt
    },
    repoTimeLabel(item) {
      if (item.repo?.pushedAt) {
        return `更新于 ${getPastTimeString(item.repo.pushedAt)}`
      }
      return getPastTimeString(item.updatedAt)
    },
    updatePage(info = {}) {
      // 与 plaza.updateCard 分页规则保持一致：未显式传 page 时父级会回到第 1 页
      this.page =
        info.page != undefined && info.page != null && info.page != 0
          ? info.page
          : 1
    },
    parseTitle(str) {
      return String(str || '')
        .replace('https://github.com/', '')
        .replace('https://gitee.com/', '')
    },
    repoShortName(title) {
      const full = this.parseTitle(title)
      const parts = full.split('/').filter(Boolean)
      return parts.pop() || full
    },
    repoInitial(title) {
      const repo = this.parseTitle(title).split('/').filter(Boolean).pop() || '#'
      return repo.charAt(0).toUpperCase()
    },
    repoTone(title) {
      const text = this.parseTitle(title)
      let hash = 0
      for (let i = 0; i < text.length; i += 1) {
        hash = (hash * 31 + text.charCodeAt(i)) >>> 0
      }
      return `tone-${hash % 5}`
    },
    canFold(group) {
      return Boolean(
        !this.myrepo &&
          !this.query &&
          group.owner &&
          (group.cards || []).length > 2
      )
    },
    isExpanded(group) {
      return Boolean(this.expandedGroups[this.groupKey(group)])
    },
    visibleCards(group) {
      if (this.canFold(group) && !this.isExpanded(group)) {
        return group.cards.slice(0, 1)
      }
      return group.cards
    },
    foldedNames(group) {
      return (group.cards || [])
        .slice(1)
        .map((item) => this.repoShortName(item.title))
        .join(' · ')
    },
    toggleGroup(group) {
      const key = this.groupKey(group)
      this.expandedGroups = {
        ...this.expandedGroups,
        [key]: !this.expandedGroups[key],
      }
    },
    groupKey(group) {
      if (!group.owner) return 'flat'
      const firstId = group.cards && group.cards[0] ? group.cards[0].id : ''
      return `${group.owner.name}:${firstId}`
    },
    ownerInitial(name) {
      return (name || 'S').trim().charAt(0).toUpperCase()
    },
    starredCount(group) {
      return (group.cards || []).filter((card) => card.starred).length
    },
    ownerNote(group) {
      const total = (group.cards || []).length
      const helped = this.starredCount(group)
      if (group.isOwner) {
        return '这些是你发布的仓库；自己的项目不能自己帮点，按钮已置灰，点「分享给朋友」发给朋友来帮你点 Star 和 Fork。'
      }
      if (!this.loggedIn) {
        return '同一作者的项目放在一起，登录后可以帮点 Star，也可以 Fork 到自己账号。'
      }
      if (helped >= total) {
        return total === 1
          ? '这个仓库你已经帮点过了，谁帮过谁一目了然。'
          : `这 ${total} 个仓库你都帮点过了，谁帮过谁一目了然。`
      }
      if (helped > 0) {
        return `你已帮 TA 点亮 ${helped} 个，还有 ${total - helped} 个可以继续帮点。`
      }
      return '还没帮 TA 点过，挑一个仓库开始吧。'
    },
    avatarUrl,
    hideAvatar(event) {
      if (event && event.target) {
        event.target.style.display = 'none'
      }
    },
    handleChange(page) {
      bus.emit('updateCard', { page })
    },
    handleCardClick(event, item) {
      if (event && event.target && event.target.closest &&
          event.target.closest('a, button, input, textarea, select, [role="button"]')) {
        return
      }
      const selection = window.getSelection ? String(window.getSelection()).trim() : ''
      if (selection) return
      this.$emit('open-detail', item)
    },
  },
}

import bus from '@/lib/bus.js'
import { getReturnFavorites, starCard } from '@/api/api'
import { getUserType, isLogin } from '@/api/login.js'
import { getPastTimeString } from '@/utils/time'
import { returnStarMessage, alreadyStarredMessage, errorMessage } from '@/lib/msg'
import { avatarUrl } from '@/lib/avatar.js'

export default {
  data() {
    return {
      logined: isLogin(),
      type: getUserType(),
      loading: false,
      error: '',
      count: 0,
      pending: 0,
      quota: { limit: 15, used: 0, remaining: 15, resetAt: '' },
      items: [],
      returningId: null,
      pollTimer: null,
      requestSeq: 0,
    }
  },
  computed: {
    pendingItems() {
      return this.items.filter((item) => !item.returned && item.card)
    },
    unavailableCount() {
      return this.items.filter((item) => !item.returned && !item.card).length
    },
    emptyText() {
      if (!this.count) {
        return '有人帮你点 Star 后，会出现在这里，点一下就能回 Star。'
      }
      return '你已经把帮过你的人回 Star 了。'
    },
  },
  mounted() {
    this.fetchData()
    bus.on('afterUpdated', this.handleAfterUpdated)
    document.addEventListener('visibilitychange', this.handleVisibilityChange)
    // 有人新帮点后，20 秒内刷新回赞提醒并触发弹窗
    this.pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        this.fetchData({ silent: true })
      }
    }, 20000)
  },
  beforeUnmount() {
    bus.off('afterUpdated', this.handleAfterUpdated)
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    if (this.pollTimer) window.clearInterval(this.pollTimer)
    this.pollTimer = null
  },
  methods: {
    getPastTimeString,
    avatarUrl,
    handleAfterUpdated() {
      this.fetchData({ silent: true })
    },
    handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        this.fetchData({ silent: true })
      }
    },
    openPolicy() {
      bus.emit('openPolicy')
    },
    initial(name) {
      return (name || 'S').trim().charAt(0).toUpperCase()
    },
    repoName(title) {
      const text = String(title || '')
      return text.replace('https://github.com/', '').replace('https://gitee.com/', '')
    },
    claimLabel(item) {
      const claim = Number(item.claimCount) || 0
      const back = Number(item.returnedCount) || 0
      if (claim > 1 && back > 0) return `已回 ${back}/${claim}`
      if (claim > 1) return `帮过你 ${claim} 次`
      return '帮过你'
    },
    async fetchData(options = {}) {
      const seq = ++this.requestSeq
      const silent = options && options.silent === true
      this.logined = isLogin()
      this.type = getUserType()
      if (!this.logined) {
        this.items = []
        this.count = 0
        this.pending = 0
        this.quota = { limit: 15, used: 0, remaining: 15, resetAt: '' }
        this.error = ''
        this.loading = false
        bus.emit('returnFavoritesLoaded', {
          loggedIn: false,
          pending: 0,
          count: 0,
          unseen: 0,
          unseenData: [],
        })
        return
      }
      if (!silent) {
        this.loading = true
        this.error = ''
      }
      const res = await getReturnFavorites(this.type)
      if (seq !== this.requestSeq) return
      this.loading = false
      if (res.error) {
        this.error = res.error
        if (!silent) {
          this.items = []
          this.count = 0
          this.pending = 0
        }
        return
      }
      this.error = ''
      this.count = Number(res.count) || 0
      this.pending = Number(res.pending) || 0
      this.quota = res.quota && Number(res.quota.limit)
        ? res.quota
        : { limit: 15, used: 0, remaining: 15, resetAt: '' }
      this.items = Array.isArray(res.data) ? res.data : []
      bus.emit('returnFavoritesLoaded', {
        loggedIn: true,
        pending: this.pending,
        count: this.count,
        unseen: Number(res.unseen) || 0,
        unseenData: Array.isArray(res.unseenData) ? res.unseenData : [],
      })
    },
    async returnStar(item) {
      if (this.returningId || !item.card) return
      this.returningId = item.claimer.id
      const res = await starCard(this.type, item.card.id)
      this.returningId = null
      if (res.ok) {
        returnStarMessage()
        bus.emit('cardStarChanged', {
          cardId: item.card.id,
          starCount: res.card?.starCount,
          starred: true,
        })
        bus.emit('afterUpdated')
      } else if (res.code === 'ALREADY_STARRED') {
        alreadyStarredMessage()
        bus.emit('afterUpdated')
      } else {
        errorMessage(res.message)
        this.fetchData()
      }
    },
  },
}

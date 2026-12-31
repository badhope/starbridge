import bus from '@/lib/bus.js'
import { getGroupedCard, getMyCards } from '@/api/api'
import { getUserType, isLogin } from '@/api/login'
import { nologinMessage } from '@/lib/msg'
import { sharedLandingMixin } from '@/lib/shared_landing.js'
import {
  applyCardDensity,
  getCardDensity,
  saveCardDensity,
} from '@/lib/prefs.js'
import {
  clearPendingPublish,
  consumeShareTarget,
  readPendingPublish,
  savePendingPublish,
} from '@/lib/share_target.js'

/**
 * 项目广场桌面端 / 移动端共用的数据加载、筛选、排序、卡片状态同步逻辑。
 * 两端只在模板、导航组件和登录态展示上不同，行为统一收口在这里。
 */
export default {
  mixins: [sharedLandingMixin],
  data() {
    return {
      type: getUserType(),
      myrepo: false,
      page: 1,
      query: '',
      sort: 'active',
      cardRequestSeq: 0,
      cardCount: 0,
      pageCount: 0,
      mySummary: null,
      bookmarkCount: 0,
      density: getCardDensity(),
      cardData: [],
      cardGroups: [],
      cardLoading: true,
      cardError: '',
      starCooldown: false,
      forkCooldown: false,
      starCooldownTimer: null,
      forkCooldownTimer: null,
    }
  },
  mounted() {
    applyCardDensity(this.density)
    this.updateCard({})
    this.handleShareTarget()

    bus.on('updateCard', this.updateCard)
    bus.on('updateUser', this.updateUser)
    bus.on('cardStarChanged', this.handleCardStarChanged)
    bus.on('cardForkChanged', this.handleCardForkChanged)
    bus.on('cardBookmarkChanged', this.handleCardBookmarkChanged)
    bus.on('openProjectDetail', this.handleOpenProjectDetail)
    bus.on('openHelp', this.openHelp)
    bus.on('openAdminReports', this.openAdminReports)
    bus.on('openFollowingAuthors', this.openFollowingAuthors)
  },
  beforeUnmount() {
    this.cardRequestSeq += 1
    if (this.starCooldownTimer) window.clearTimeout(this.starCooldownTimer)
    if (this.forkCooldownTimer) window.clearTimeout(this.forkCooldownTimer)
    this.starCooldownTimer = null
    this.forkCooldownTimer = null
    bus.off('updateCard', this.updateCard)
    bus.off('updateUser', this.updateUser)
    bus.off('cardStarChanged', this.handleCardStarChanged)
    bus.off('cardForkChanged', this.handleCardForkChanged)
    bus.off('cardBookmarkChanged', this.handleCardBookmarkChanged)
    bus.off('openProjectDetail', this.handleOpenProjectDetail)
    bus.off('openHelp', this.openHelp)
    bus.off('openAdminReports', this.openAdminReports)
    bus.off('openFollowingAuthors', this.openFollowingAuthors)
  },
  methods: {
    handleShareTarget() {
      const sharedTitle = consumeShareTarget()
      if (sharedTitle) {
        if (isLogin()) {
          this.openSharedPublish(sharedTitle)
        } else {
          savePendingPublish(sharedTitle)
          nologinMessage()
        }
        return
      }
      if (!isLogin()) return
      const pending = readPendingPublish()
      if (pending) {
        clearPendingPublish()
        this.openSharedPublish(pending)
      }
    },
    openSharedPublish(title) {
      this.$nextTick(() => {
        bus.emit('openPublish', { title })
      })
    },
    openHelp() {
      this.$refs.helpGuide?.open()
    },
    openAdminReports() {
      this.$refs.adminReports?.open()
    },
    openFollowingAuthors() {
      this.$refs.followingAuthors?.open()
    },
    openDetail(item) {
      if (!item || item.id == null) return
      this.$refs.projectDetail?.open(item.id, item.type || this.type)
    },
    handleOpenProjectDetail(payload) {
      if (!payload) return
      this.openDetail({
        id: payload.id ?? payload.cardId,
        type: payload.type || this.type,
      })
    },
    handleCardStarChanged(info = {}) {
      this.patchSharedCard(info)
      const card = this.cardData.find((item) => item.id === info.cardId)
      if (!card) return
      if (info.starCount != undefined) card.starCount = info.starCount
      if (info.starred) card.starred = true
    },
    handleCardForkChanged(info = {}) {
      this.patchSharedCard(info)
      const card = this.cardData.find((item) => item.id === info.cardId)
      if (!card) return
      if (info.forkCount != undefined) card.forkCount = info.forkCount
      if (info.forked) card.forked = true
      if (info.starCount != undefined) card.starCount = info.starCount
      if (info.starred) card.starred = true
    },
    handleCardBookmarkChanged(info = {}) {
      if (info.count != null) this.bookmarkCount = Number(info.count) || 0
      const card = this.cardData.find((item) => item.id === info.cardId)
      if (card && info.bookmarked != null) card.bookmarked = Boolean(info.bookmarked)
    },
    setDensity(value) {
      this.density = saveCardDensity(value)
      applyCardDensity(this.density)
    },
    async updateCard(info = {}) {
      this.cardLoading = true
      this.type =
        info.type != '' && info.type != null && info.type != undefined
          ? info.type
          : this.type
      this.page =
        info.page != undefined && info.page != null && info.page != 0
          ? info.page
          : 1
      this.myrepo =
        info.myrepo != undefined && info.myrepo != null
          ? info.myrepo
          : this.myrepo
      if (info.q !== undefined && info.q !== null) {
        this.query = String(info.q).trim().slice(0, 60)
      }
      if (info.sort !== undefined && info.sort !== null) {
        this.sort = info.sort
      }
      const seq = ++this.cardRequestSeq
      if (this.myrepo) {
        const nowData = await getMyCards(this.type, (this.page - 1) * 10)
        if (seq !== this.cardRequestSeq) return
        this.cardCount = nowData.count
        this.pageCount = Math.ceil(nowData.count / 10)
        this.mySummary = nowData.summary || null
        this.bookmarkCount = Number(nowData.bookmarkCount) || 0
        this.cardData = nowData.data
        this.cardGroups = []
        this.cardError = nowData.error || ''
      } else {
        const nowData = await getGroupedCard(this.type, this.page, {
          q: this.query,
          sort: this.sort,
        })
        if (seq !== this.cardRequestSeq) return
        this.cardCount = nowData.count
        this.pageCount = nowData.pageCount || 0
        this.mySummary = null
        this.cardGroups = nowData.data || []
        this.cardData = this.cardGroups.flatMap((group) => group.cards || [])
        this.cardError = nowData.error || ''
      }
      this.cardLoading = false
      document.documentElement.scrollTop = 0
    },
    handleSearch(query) {
      const next = String(query || '').trim().slice(0, 60)
      this.query = next
      bus.emit('updateCard', { q: next, page: 1, myrepo: false })
    },
    handleSortChange(sort) {
      this.sort = sort
      bus.emit('updateCard', { sort, page: 1 })
    },
    clearSearch() {
      this.query = ''
      bus.emit('updateCard', { q: '', page: 1, myrepo: false })
    },
    async updateUser(type = getUserType()) {
      if (type != this.type) {
        this.type = type
        await this.updateCard({ type, myrepo: false })
      }

      bus.emit('afterUpdated')
    },
    async handleRepo(myrepo) {
      if (this.myrepo === myrepo) return
      this.myrepo = myrepo
      await this.updateCard({ myrepo })
    },
    handleStar() {
      if (this.starCooldownTimer) window.clearTimeout(this.starCooldownTimer)
      this.starCooldown = true
      this.starCooldownTimer = window.setTimeout(() => {
        this.starCooldown = false
        this.starCooldownTimer = null
      }, 2000)
    },
    handleFork() {
      if (this.forkCooldownTimer) window.clearTimeout(this.forkCooldownTimer)
      this.forkCooldown = true
      this.forkCooldownTimer = window.setTimeout(() => {
        this.forkCooldown = false
        this.forkCooldownTimer = null
      }, 2000)
    },
    handleTotalPage() {
      return this.pageCount
    },
  },
}

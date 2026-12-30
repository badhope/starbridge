import axios from 'axios'
import type { Context } from 'koa'
import { getAccessToken, getAuth, requireAuth } from '../auth/session'
import {
  AppError,
  badRequest,
  conflict,
  forbidden,
  notFound,
  unauthorized,
} from '../errors'
import serviceConfig from '../config'
import { hydrateCardsMeta, refreshCardMeta } from '../services/repo_meta'
import { requestGithub, safeErrorSummary } from '../services/platform_http'
import { repository } from '../stores'
import {
  CARD_REPORT_REASONS,
  isAuthType,
  type AuthType,
  type Card,
  type CardReportReason,
  type CardReportStatus,
  type NotificationFilter,
} from '../types'

const REPO_PATTERNS: Record<AuthType, RegExp> = {
  GitHub: /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/?$/,
  Gitee: /^https:\/\/gitee\.com\/([\w.-]+)\/([\w.-]+)\/?$/,
}

const REPO_HOSTS: Record<AuthType, string> = {
  GitHub: 'https://github.com',
  Gitee: 'https://gitee.com',
}

function getBody(ctx: Context): Record<string, unknown> {
  return (ctx.request.body ?? {}) as Record<string, unknown>
}

function parseAuthType(value: unknown): AuthType {
  if (!isAuthType(value)) {
    throw badRequest('INVALID_TYPE', 'type 必须是 GitHub 或 Gitee')
  }
  return value
}

function parsePositiveBigInt(value: unknown, field: string, max: bigint): bigint {
  const text =
    typeof value === 'string' || typeof value === 'number'
      ? String(value).trim()
      : ''
  if (!/^\d+$/.test(text)) {
    throw badRequest('INVALID_PARAM', `${field} 不合法`)
  }
  const parsed = BigInt(text)
  if (parsed <= 0n || parsed > max) {
    throw badRequest('INVALID_PARAM', `${field} 超出允许范围`)
  }
  return parsed
}

function parseAuthorName(raw: unknown): string {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (
    !text ||
    text.length > 100 ||
    text === '.' ||
    text === '..' ||
    !/^[\w.-]+$/.test(text)
  ) {
    throw badRequest('INVALID_AUTHOR_NAME', '作者昵称格式不正确')
  }
  return text
}

function parseOffset(value: unknown): number {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return 0
  return Math.min(Number(value), 100_000)
}

function parsePage(value: unknown): number {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return 1
  return Math.min(Math.max(1, Number(value)), 10_000)
}

function parseRepoUrl(type: AuthType, raw: unknown): { url: string; fullName: string } {
  if (typeof raw !== 'string') {
    throw badRequest('INVALID_REPO_URL', '项目链接格式不正确')
  }
  const trimmed = raw.trim()
  if (trimmed.length > 200) {
    throw badRequest('INVALID_REPO_URL', '项目链接过长')
  }
  const matched = REPO_PATTERNS[type].exec(trimmed)
  if (!matched) {
    const example =
      type === 'GitHub'
        ? 'https://github.com/owner/repo'
        : 'https://gitee.com/owner/repo'
    throw badRequest(
      'INVALID_REPO_URL',
      `请输入正确的 ${type} 仓库地址，例如 ${example}`,
    )
  }
  const owner = matched[1]
  let repo = matched[2]
  if (repo.toLowerCase().endsWith('.git')) {
    repo = repo.slice(0, -4)
  }
  if (
    !repo ||
    owner === '.' ||
    owner === '..' ||
    repo === '.' ||
    repo === '..' ||
    owner.length > 100 ||
    repo.length > 100
  ) {
    throw badRequest('INVALID_REPO_URL', '项目链接格式不正确')
  }
  return {
    url: `${REPO_HOSTS[type]}/${owner}/${repo}`,
    fullName: `${owner}/${repo}`,
  }
}

function parseContext(raw: unknown): string {
  if (raw === undefined || raw === null) return ''
  if (typeof raw !== 'string') {
    throw badRequest('INVALID_CONTEXT', '卡片描述格式不正确')
  }
  const text = raw.trim()
  if (text.length > 500) {
    throw badRequest('INVALID_CONTEXT', '卡片描述不能超过 500 字')
  }
  return text
}

/**
 * 发布归属校验：只能发布自己名下的仓库；组织仓库需要当前账号具备推送权限。
 * 仓库作者与登录账号同名时直接通过，不同名时向 GitHub 查询 permissions（Gitee 仅校验作者名）。
 */
async function verifyRepoOwnership(
  auth: { type: AuthType; user: { id: bigint; name: string } },
  fullName: string,
  token: string | undefined,
): Promise<boolean> {
  const owner = fullName.split('/')[0] || ''
  if (owner.toLowerCase() === String(auth.user.name || '').trim().toLowerCase()) {
    return true
  }
  if (auth.type !== 'GitHub' || !token) return false
  try {
    const res = await requestGithub((client) =>
      client.get(`https://api.github.com/repos/${fullName}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
        },
        timeout: 8_000,
      }),
    )
    const permissions = (res.data as { permissions?: Record<string, unknown> })?.permissions
    return Boolean(permissions?.admin || permissions?.maintain || permissions?.push)
  } catch (err) {
    console.warn('[publish] ownership check failed:', safeErrorSummary(err))
    return false
  }
}

function toPublicCard(
  card: Card,
  starred: boolean,
  forked = false,
  bookmarked = false,
) {
  const { userId: _userId, repoMetaAt: _repoMetaAt, repoMetaFailed: _repoMetaFailed, ...rest } = card
  return { ...rest, starred, forked, bookmarked }
}

function isAdminUser(auth: { type: AuthType; user: { name: string } }): boolean {
  const name = String(auth.user.name || '').trim().toLowerCase()
  if (!name) return false
  const account = `${auth.type}:${name}`.toLowerCase()
  return (
    serviceConfig.adminAccounts.includes(account) ||
    serviceConfig.adminAccounts.includes(name)
  )
}

function logPlatformError(
  action: string,
  platform: string,
  err: unknown,
): void {
  if (axios.isAxiosError(err)) {
    console.error(
      `[${action}/${platform}] request failed`,
      err.response?.status,
      err.response?.data,
    )
  } else {
    console.error(`[${action}/${platform}] request failed`, err)
  }
}

async function starOnGitHub(token: string, fullName: string): Promise<boolean> {
  try {
    await requestGithub((client) =>
      client.put(`https://api.github.com/user/starred/${fullName}`, null, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Length': '0',
        },
        timeout: 15_000,
      }),
    )
    return true
  } catch (err) {
    logPlatformError('star', 'GitHub', err)
    return false
  }
}

async function starOnGitee(token: string, fullName: string): Promise<boolean> {
  try {
    await axios.put(`https://gitee.com/api/v5/user/starred/${fullName}`, null, {
      // Gitee API v5 文档使用 access_token 查询参数认证
      params: { access_token: token },
      headers: {
        Accept: 'application/json',
        'Content-Length': '0',
      },
      timeout: 10_000,
    })
    return true
  } catch (err) {
    logPlatformError('star', 'Gitee', err)
    return false
  }
}

async function forkOnGitHub(token: string, fullName: string): Promise<boolean> {
  try {
    await requestGithub((client) =>
      client.post(
        `https://api.github.com/repos/${fullName}/forks`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          timeout: 15_000,
        },
      ),
    )
    return true
  } catch (err) {
    logPlatformError('fork', 'GitHub', err)
    return false
  }
}

async function forkOnGitee(token: string, fullName: string): Promise<boolean> {
  try {
    await axios.post(`https://gitee.com/api/v5/repos/${fullName}/forks`, null, {
      params: { access_token: token },
      headers: {
        Accept: 'application/json',
        'Content-Length': '0',
      },
      timeout: 15_000,
    })
    return true
  } catch (err) {
    logPlatformError('fork', 'Gitee', err)
    return false
  }
}

interface ViewerState {
  userId?: bigint
  starredIds: Set<string>
  forkedIds: Set<string>
  bookmarkedIds: Set<string>
  token?: string
}

async function getViewerState(
  ctx: Context,
  type: AuthType,
): Promise<ViewerState> {
  const auth = getAuth(ctx)
  if (!auth || auth.type !== type) {
    return { starredIds: new Set(), forkedIds: new Set(), bookmarkedIds: new Set() }
  }
  const [starred, forkedCardIds, bookmarkedIds] = await Promise.all([
    repository.getUserStarred(type, auth.user.id),
    repository.getUserForkedCardIds(type, auth.user.id),
    repository.getUserBookmarkedCardIds(type, auth.user.id),
  ])
  return {
    userId: auth.user.id,
    starredIds: new Set(starred.map((item) => item.cardId.toString())),
    forkedIds: new Set(forkedCardIds),
    bookmarkedIds,
    token: getAccessToken(ctx) || undefined,
  }
}

export class CardController {
  /**
   * 项目广场：按发布者分组返回仓库，便于看清同一作者的项目和帮点关系。
   * 不返回 userId；同一作者的全部仓库在同一组里，按作者组分页。
   */
  async getCardsGrouped(ctx: Context) {
    const type = parseAuthType(ctx.query.type)
    const page = parsePage(ctx.query.page)
    const rawQuery = typeof ctx.query.q === 'string' ? ctx.query.q : ''
    const query = rawQuery.trim().slice(0, 60)
    const rawSort = typeof ctx.query.sort === 'string' ? ctx.query.sort : 'active'
    const sort =
      rawSort === 'stars' || rawSort === 'forks' || rawSort === 'newest'
        ? rawSort
        : 'active'
    const data = await repository.getGroupedCards(type, page, { query, sort })

    const viewer = await getViewerState(ctx, type)
    const allCards = data.groups.flatMap((group) => group.cards)
    await hydrateCardsMeta(allCards, viewer.token)

    ctx.body = {
      count: data.count,
      ownerCount: data.ownerCount,
      page,
      pageSize: data.pageSize,
      pageCount: Math.ceil(data.ownerCount / data.pageSize),
      data: data.groups.map((group) => ({
        owner: group.owner,
        isOwner: Boolean(
          viewer.userId !== undefined && viewer.userId === group.userId,
        ),
        cards: group.cards.map((card) =>
          toPublicCard(
            card,
            viewer.starredIds.has(card.id.toString()),
            viewer.forkedIds.has(card.id.toString()),
            viewer.bookmarkedIds.has(card.id.toString()),
          ),
        ),
      })),
    }
  }

  async getCardDetail(ctx: Context) {
    const type = parseAuthType(ctx.query.type)
    const cardId = parsePositiveBigInt(ctx.query.cardId, 'cardId', 9_007_199_254_740_991n)
    const card = await repository.getCardById(type, cardId)
    if (!card) {
      throw notFound('CARD_NOT_FOUND', '分享的仓库不存在或已被删除')
    }

    const viewer = await getViewerState(ctx, type)
    const [helpers, ownerCards, ownerCardCount, trend, authorFollow] = await Promise.all([
      repository.getCardHelpers(type, cardId, 8),
      repository.getOwnerOtherCards(type, card.userId, cardId, 12),
      repository.getOwnerCardCount(type, card.userId, cardId),
      repository.getCardTrend(type, cardId, 14),
      repository.getAuthorFollowState(
        type,
        card.userId,
        viewer.userId !== undefined && viewer.userId !== card.userId
          ? viewer.userId
          : undefined,
      ),
    ])
    await Promise.all([
      hydrateCardsMeta([card], viewer.token),
      hydrateCardsMeta(ownerCards, viewer.token),
    ])

    const isOwner = Boolean(
      viewer.userId !== undefined && viewer.userId === card.userId,
    )
    ctx.body = {
      ...toPublicCard(
        card,
        viewer.starredIds.has(card.id.toString()),
        viewer.forkedIds.has(card.id.toString()),
        viewer.bookmarkedIds.has(card.id.toString()),
      ),
      isOwner,
      ownerCardCount,
      ownerCards: ownerCards.map((item) =>
        toPublicCard(
          item,
          viewer.starredIds.has(item.id.toString()),
          viewer.forkedIds.has(item.id.toString()),
          viewer.bookmarkedIds.has(item.id.toString()),
        ),
      ),
      starHelpers: helpers.starHelpers,
      forkHelpers: helpers.forkHelpers,
      trend,
      authorFollow,
    }
  }

  async getSelfCards(ctx: Context) {
    const auth = requireAuth(ctx)
    if (ctx.query.type !== undefined && ctx.query.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    const data = await repository.getCardsByUserId(
      auth.type,
      auth.user.id,
      parseOffset(ctx.query.start),
    )
    const [summary, bookmarkCount, followStats] = await Promise.all([
      repository.getUserSummary(auth.type, auth.user.id),
      repository.getBookmarkCount(auth.type, auth.user.id),
      repository.getAuthorFollowState(auth.type, auth.user.id),
    ])
    await hydrateCardsMeta(data.data, getAccessToken(ctx) || undefined)
    ctx.body = {
      count: data.count,
      summary,
      bookmarkCount,
      followingCount: followStats.followingCount,
      followerCount: followStats.followerCount,
      isAdmin: isAdminUser(auth),
      data: data.data.map((card) => toPublicCard(card, false, false)),
    }
  }

  /** 轻量账号信息：仅用于前端判断是否展示治理台入口，不返回任何 id。 */
  async getAccount(ctx: Context) {
    const auth = requireAuth(ctx)
    if (ctx.query.type !== undefined && ctx.query.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    ctx.body = {
      type: auth.type,
      name: auth.user.name,
      isAdmin: isAdminUser(auth),
    }
  }

  /** 举报项目：只允许举报别人的现存项目；同一项目同时只能有一条待处理举报。 */
  async reportCard(ctx: Context) {
    const auth = requireAuth(ctx)
    const body = getBody(ctx)
    if (body.type !== undefined && body.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '请求的账号类型与当前登录不一致')
    }
    const cardId = parsePositiveBigInt(body.cardId, 'cardId', 9_007_199_254_740_991n)
    const reasonRaw = typeof body.reason === 'string' ? body.reason.trim() : ''
    if (!(CARD_REPORT_REASONS as readonly string[]).includes(reasonRaw)) {
      throw badRequest('INVALID_REPORT_REASON', '请选择有效的举报原因')
    }
    const details = typeof body.details === 'string' ? body.details.trim() : ''
    if (details.length > 300) {
      throw badRequest('REPORT_DETAILS_TOO_LONG', '补充说明不能超过 300 字')
    }
    if (reasonRaw === 'other' && !details) {
      throw badRequest('REPORT_DETAIL_REQUIRED', '选择「其他」时请补充说明原因')
    }
    const card = await repository.getCardById(auth.type, cardId)
    if (!card) throw notFound('CARD_NOT_FOUND', '项目不存在或已被删除')
    if (card.userId === auth.user.id) {
      throw badRequest('CANNOT_REPORT_OWN_CARD', '不能举报自己发布的项目')
    }
    const reportId = await repository.createCardReport(
      auth.type,
      auth.user.id,
      cardId,
      card.title,
      reasonRaw as CardReportReason,
      details,
    )
    ctx.status = 201
    ctx.body = {
      ok: true,
      reportId,
      message: '举报已提交，管理员会尽快核实。感谢你一起维护广场质量。',
    }
  }

  /** 管理员举报列表：仅治理管理员可见；不返回举报人 / 作者的用户 ID。 */
  async getAdminReports(ctx: Context) {
    const auth = requireAuth(ctx)
    if (!isAdminUser(auth)) {
      throw forbidden('ADMIN_ONLY', '只有站点管理员可以查看举报')
    }
    if (ctx.query.type !== undefined && ctx.query.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    const rawStatus = typeof ctx.query.status === 'string' ? ctx.query.status : 'open'
    const status: CardReportStatus | 'all' =
      rawStatus === 'resolved' ||
      rawStatus === 'dismissed' ||
      rawStatus === 'all'
        ? rawStatus
        : 'open'
    const page = parsePage(ctx.query.page)
    ctx.body = await repository.getCardReports(auth.type, status, page)
  }

  /** 管理员处理举报：dismiss 驳回 / remove_card 下架项目并结案同项目所有待处理举报。 */
  async resolveAdminReport(ctx: Context) {
    const auth = requireAuth(ctx)
    if (!isAdminUser(auth)) {
      throw forbidden('ADMIN_ONLY', '只有站点管理员可以处理举报')
    }
    const body = getBody(ctx)
    if (body.type !== undefined && body.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '请求的账号类型与当前登录不一致')
    }
    const reportId = parsePositiveBigInt(ctx.params.id, 'reportId', 9_007_199_254_740_991n)
    const actionRaw = typeof body.action === 'string' ? body.action.trim() : ''
    if (actionRaw !== 'dismiss' && actionRaw !== 'remove_card') {
      throw badRequest('INVALID_ADMIN_ACTION', '处理动作只能是 dismiss 或 remove_card')
    }
    const note = typeof body.note === 'string' ? body.note.trim() : ''
    if (note.length > 200) {
      throw badRequest('ADMIN_NOTE_TOO_LONG', '处理备注不能超过 200 字')
    }
    const result = await repository.resolveCardReport(
      auth.type,
      auth.user.id,
      reportId,
      actionRaw,
      note,
    )
    ctx.body = { ok: true, ...result }
  }

  async getActivity(ctx: Context) {
    const auth = requireAuth(ctx)
    if (ctx.query.type !== undefined && ctx.query.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    ctx.body = await repository.getUserActivity(auth.type, auth.user.id)
  }

  async getReceivedActivity(ctx: Context) {
    const auth = requireAuth(ctx)
    if (ctx.query.type !== undefined && ctx.query.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    ctx.body = await repository.getReceivedActivity(auth.type, auth.user.id)
  }

  async getNotifications(ctx: Context) {
    const auth = requireAuth(ctx)
    if (ctx.query.type !== undefined && ctx.query.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    const rawFilter = typeof ctx.query.filter === 'string' ? ctx.query.filter : 'all'
    const filter: NotificationFilter =
      rawFilter === 'star' ||
      rawFilter === 'fork' ||
      rawFilter === 'project' ||
      rawFilter === 'unread'
        ? rawFilter
        : 'all'
    const page = parsePage(ctx.query.page)
    const group = ctx.query.group === 'card' ? 'card' : 'event'
    ctx.body = await repository.getNotifications(auth.type, auth.user.id, {
      filter,
      page,
      group,
    })
  }

  async markNotificationsRead(ctx: Context) {
    const auth = requireAuth(ctx)
    const body = getBody(ctx)
    if (body.type !== undefined && body.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '请求的账号类型与当前登录不一致')
    }
    if (body.all === true || body.all === 'true' || body.all === '1') {
      const readAt = await repository.markAllNotificationsRead(auth.type, auth.user.id)
      ctx.body = { ok: true, all: true, readAt: readAt.toISOString() }
      return
    }
    if (body.cardId !== undefined) {
      const cardId = parsePositiveBigInt(
        body.cardId,
        'cardId',
        9_007_199_254_740_991n,
      )
      const ok = await repository.markCardNotificationsRead(
        auth.type,
        auth.user.id,
        cardId,
      )
      if (!ok) throw notFound('NOTIFICATION_NOT_FOUND', '通知不存在')
      ctx.body = { ok: true, cardId: cardId.toString() }
      return
    }
    const eventKey = typeof body.eventKey === 'string' ? body.eventKey.trim() : ''
    if (!/^(star|fork|project):\d{1,19}$/.test(eventKey)) {
      throw badRequest('INVALID_PARAM', 'eventKey 不合法')
    }
    const ok = await repository.markNotificationRead(
      auth.type,
      auth.user.id,
      eventKey,
    )
    if (!ok) throw notFound('NOTIFICATION_NOT_FOUND', '通知不存在')
    ctx.body = { ok: true, eventKey }
  }

  /** 作者关注状态与公开关注数；未登录返回 following=false（仍可显示数量）。 */
  async getFollowState(ctx: Context) {
    const type = parseAuthType(ctx.query.type)
    const name = parseAuthorName(ctx.query.name)
    const author = await repository.resolvePublicAuthor(type, name)
    if (!author) {
      throw notFound('AUTHOR_NOT_FOUND', '作者不存在或还没有公开项目')
    }
    const auth = getAuth(ctx)
    const viewerId =
      auth && auth.type === type ? auth.user.id : undefined
    const stats = await repository.getAuthorFollowState(
      type,
      BigInt(author.id),
      viewerId,
    )
    ctx.body = {
      ok: true,
      name: author.name,
      following: stats.following,
      followerCount: stats.followerCount,
      followingCount: stats.followingCount,
    }
  }

  /** 关注作者：幂等、不能关注自己、只允许关注同平台有公开项目的作者。 */
  async followAuthor(ctx: Context) {
    const auth = requireAuth(ctx)
    const body = getBody(ctx)
    if (body.type !== undefined && body.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '请求的账号类型与当前登录不一致')
    }
    const name = parseAuthorName(body.name)
    const author = await repository.resolvePublicAuthor(auth.type, name)
    if (!author) {
      throw notFound('AUTHOR_NOT_FOUND', '作者不存在或还没有公开项目')
    }
    if (BigInt(author.id) === auth.user.id) {
      throw badRequest('CANNOT_FOLLOW_SELF', '不能关注自己')
    }
    const stats = await repository.followAuthor(
      auth.type,
      auth.user.id,
      BigInt(author.id),
    )
    ctx.body = {
      ok: true,
      name: author.name,
      following: stats.following,
      followerCount: stats.followerCount,
      followingCount: stats.followingCount,
    }
  }

  /** 取消关注作者：幂等。 */
  async unfollowAuthor(ctx: Context) {
    const auth = requireAuth(ctx)
    const type = parseAuthType(ctx.query.type)
    if (type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    const name = parseAuthorName(ctx.query.name)
    const author = await repository.resolvePublicAuthor(auth.type, name)
    if (!author) {
      throw notFound('AUTHOR_NOT_FOUND', '作者不存在或还没有公开项目')
    }
    const stats = await repository.unfollowAuthor(
      auth.type,
      auth.user.id,
      BigInt(author.id),
    )
    ctx.body = {
      ok: true,
      name: author.name,
      following: stats.following,
      followerCount: stats.followerCount,
      followingCount: stats.followingCount,
    }
  }

  /** 我关注的作者列表（仅当前登录账号、只返回仍有公开项目的作者，不泄漏用户 ID）。 */
  async getFollowingAuthors(ctx: Context) {
    const auth = requireAuth(ctx)
    if (ctx.query.type !== undefined && ctx.query.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    const page = parsePage(ctx.query.page)
    ctx.body = await repository.getFollowingAuthors(
      auth.type,
      auth.user.id,
      page,
    )
  }

  /** 广场最近互助动态：公开真实 Star/Fork 事件流，不要求登录，不含用户 ID。 */
  async getRecentActivity(ctx: Context) {
    const type = parseAuthType(ctx.query.type)
    const rawLimit = ctx.query.limit
    const limit =
      typeof rawLimit === 'string' && /^\d+$/.test(rawLimit)
        ? Math.min(50, Math.max(1, Number(rawLimit)))
        : 20
    const data = await repository.getRecentActivity(type, limit)
    ctx.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=30')
    ctx.body = data
  }

  async getBookmarks(ctx: Context) {
    const auth = requireAuth(ctx)
    if (ctx.query.type !== undefined && ctx.query.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    const page = parsePage(ctx.query.page)
    const data = await repository.getBookmarkedCards(auth.type, auth.user.id, page)
    const viewer = await getViewerState(ctx, auth.type)
    await hydrateCardsMeta(data.data, getAccessToken(ctx) || undefined)
    ctx.body = {
      count: data.count,
      page,
      pageSize: 10,
      pageCount: Math.ceil(data.count / 10),
      data: data.data.map((card) => {
        const id = card.id.toString()
        return toPublicCard(
          card,
          viewer.starredIds.has(id),
          viewer.forkedIds.has(id),
          true,
        )
      }),
    }
  }

  async bookmarkCard(ctx: Context) {
    const auth = requireAuth(ctx)
    const body = getBody(ctx)
    if (body.type !== undefined && body.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '请求的账号类型与当前登录不一致')
    }
    const cardId = parsePositiveBigInt(body.cardId, 'cardId', 9_007_199_254_740_991n)
    const card = await repository.getCardById(auth.type, cardId)
    if (!card) throw notFound('CARD_NOT_FOUND', '卡片不存在')
    const saved = await repository.addCardBookmark(auth.type, auth.user.id, cardId)
    if (!saved) throw notFound('CARD_NOT_FOUND', '卡片不存在')
    const count = await repository.getBookmarkCount(auth.type, auth.user.id)
    ctx.body = { ok: true, bookmarked: true, count }
  }

  async unbookmarkCard(ctx: Context) {
    const auth = requireAuth(ctx)
    const type = parseAuthType(ctx.query.type)
    if (type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    const cardId = parsePositiveBigInt(ctx.query.cardId, 'cardId', 9_007_199_254_740_991n)
    await repository.removeCardBookmark(auth.type, auth.user.id, cardId)
    const count = await repository.getBookmarkCount(auth.type, auth.user.id)
    ctx.body = { ok: true, bookmarked: false, count }
  }

  async getReturnFavorites(ctx: Context) {
    const auth = requireAuth(ctx)
    if (ctx.query.type !== undefined && ctx.query.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    ctx.body = await repository.getReturnFavorites(auth.type, auth.user.id)
  }

  async markReturnFavoritesSeen(ctx: Context) {
    const auth = requireAuth(ctx)
    if (ctx.query.type !== undefined && ctx.query.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    const seenAt = await repository.markReturnReminderSeen(auth.type, auth.user.id)
    ctx.body = { ok: true, seenAt: seenAt.toISOString() }
  }

  async createOrUpdateCard(ctx: Context) {
    const auth = requireAuth(ctx)
    const body = getBody(ctx)

    if (body.type !== undefined && body.type !== auth.type) {
      throw badRequest('TYPE_MISMATCH', '请求的账号类型与当前登录不一致')
    }

    const type = auth.type
    const repo = parseRepoUrl(type, body.title)
    const context = parseContext(body.context)

    const rawCardId = body.cardId
    const isUpdate =
      rawCardId !== undefined && rawCardId !== null && rawCardId !== ''

    if (isUpdate) {
      const cardId = parsePositiveBigInt(rawCardId, 'cardId', 9_007_199_254_740_991n)
      const updatedCard = await repository.updateCard(
        cardId,
        type,
        auth.user.id,
        repo.url,
        context,
      )
      await refreshCardMeta(updatedCard, getAccessToken(ctx) || undefined)
      ctx.body = toPublicCard(updatedCard, false, false)
      return
    }

    const canPublish = await verifyRepoOwnership(
      auth,
      repo.fullName,
      getAccessToken(ctx) || undefined,
    )
    if (!canPublish) {
      throw forbidden(
        'REPO_NOT_OWNED',
        auth.type === 'GitHub'
          ? '只能发布自己名下的公开仓库；组织仓库需要当前 GitHub 账号具备推送权限。'
          : '只能发布自己名下的公开仓库。',
      )
    }

    const createdCard = await repository.createCard(
      auth.user.id,
      type,
      repo.url,
      context,
    )
    await refreshCardMeta(createdCard, getAccessToken(ctx) || undefined)
    ctx.status = 201
    ctx.body = toPublicCard(createdCard, false, false)
  }

  async deleteCard(ctx: Context) {
    const auth = requireAuth(ctx)
    const type = parseAuthType(ctx.query.type)
    if (type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '当前登录的账号类型与请求不一致')
    }
    const cardId = parsePositiveBigInt(ctx.query.cardId, 'cardId', 9_007_199_254_740_991n)
    await repository.deleteCard(type, auth.user.id, cardId)
    ctx.status = 204
  }

  async starCard(ctx: Context) {
    const auth = requireAuth(ctx)
    const body = getBody(ctx)
    if (body.type !== undefined && body.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '请求的账号类型与当前登录不一致')
    }
    const cardId = parsePositiveBigInt(body.cardId, 'cardId', 9_007_199_254_740_991n)

    const card = await repository.getCardById(auth.type, cardId)
    if (!card) throw notFound('CARD_NOT_FOUND', '卡片不存在')
    if (card.userId === auth.user.id) {
      throw badRequest('CANNOT_STAR_OWN_CARD', '不能给自己发布的仓库点 Star')
    }
    if (await repository.findUserStar(auth.type, auth.user.id, cardId)) {
      throw conflict('ALREADY_STARRED', '你已经帮这个仓库点过 Star 了')
    }

    // Star 风控护栏：每日上限、最短间隔，避免连续快速帮点触发 GitHub / Gitee 风控
    const { quota, lastStarAt } = await repository.getStarQuota(
      auth.type,
      auth.user.id,
    )
    if (quota.remaining <= 0) {
      const retryAfter = Math.max(
        1,
        Math.ceil((quota.resetAt.getTime() - Date.now()) / 1000),
      )
      ctx.set('Retry-After', String(retryAfter))
      throw new AppError(
        429,
        'STAR_DAILY_LIMIT',
        `今天已经帮 ${quota.limit} 个项目点过 Star 了。慢一点，账号更安全，明天再来。`,
      )
    }
    if (lastStarAt && serviceConfig.starMinIntervalMs > 0) {
      const elapsed = Date.now() - lastStarAt.getTime()
      if (elapsed < serviceConfig.starMinIntervalMs) {
        const waitSec = Math.max(
          1,
          Math.ceil((serviceConfig.starMinIntervalMs - elapsed) / 1000),
        )
        ctx.set('Retry-After', String(waitSec))
        throw new AppError(
          429,
          'STAR_TOO_FAST',
          `点得太快了，先歇 ${waitSec} 秒再点下一个。`,
        )
      }
    }

    const token = getAccessToken(ctx)
    if (!token) {
      throw unauthorized('TOKEN_MISSING', '登录凭证已失效，请重新登录')
    }

    const repo = parseRepoUrl(auth.type, card.title)
    const ok =
      auth.type === 'GitHub'
        ? await starOnGitHub(token, repo.fullName)
        : await starOnGitee(token, repo.fullName)
    if (!ok) {
      throw new AppError(
        502,
        'STAR_FAILED',
        `在 ${auth.type} 上 Star 失败，请确认仓库可访问且授权仍然有效`,
      )
    }

    const updated = await repository.starCard(auth.type, auth.user.id, cardId)
    const [forked, bookmarked] = await Promise.all([
      repository.findUserFork(auth.type, auth.user.id, cardId),
      repository.findUserBookmark(auth.type, auth.user.id, cardId),
    ])
    ctx.body = toPublicCard(updated, true, forked, bookmarked)
  }

  async forkCard(ctx: Context) {
    const auth = requireAuth(ctx)
    const body = getBody(ctx)
    if (body.type !== undefined && body.type !== auth.type) {
      throw forbidden('TYPE_MISMATCH', '请求的账号类型与当前登录不一致')
    }
    const cardId = parsePositiveBigInt(body.cardId, 'cardId', 9_007_199_254_740_991n)

    const card = await repository.getCardById(auth.type, cardId)
    if (!card) throw notFound('CARD_NOT_FOUND', '卡片不存在')
    if (card.userId === auth.user.id) {
      throw badRequest('CANNOT_FORK_OWN_CARD', '不能 Fork 自己发布的仓库')
    }
    if (await repository.findUserFork(auth.type, auth.user.id, cardId)) {
      throw conflict('ALREADY_FORKED', '你已经 Fork 过这个仓库了')
    }

    const token = getAccessToken(ctx)
    if (!token) {
      throw unauthorized('TOKEN_MISSING', '登录凭证已失效，请重新登录')
    }

    const repo = parseRepoUrl(auth.type, card.title)
    const ok =
      auth.type === 'GitHub'
        ? await forkOnGitHub(token, repo.fullName)
        : await forkOnGitee(token, repo.fullName)
    if (!ok) {
      throw new AppError(
        502,
        'FORK_FAILED',
        `在 ${auth.type} 上 Fork 失败，请确认仓库公开、授权仍然有效，或稍后重试`,
      )
    }

    const updated = await repository.forkCard(auth.type, auth.user.id, cardId)
    const [starred, bookmarked] = await Promise.all([
      repository.findUserStar(auth.type, auth.user.id, cardId),
      repository.findUserBookmark(auth.type, auth.user.id, cardId),
    ])
    ctx.body = toPublicCard(updated, starred, true, bookmarked)
  }
}

export default CardController
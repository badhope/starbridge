import { ofetch } from 'ofetch'
import api_server from '@/config.js'
import { isLogin } from '@/api/login.js'

// 统一请求实例：fetch 原生语义、自动解析 JSON、携带站内 Cookie；关闭自动重试保持接口幂等语义
const http = ofetch.create({
  baseURL: api_server || undefined,
  credentials: 'include',
  retry: 0,
})

function apiErrorMessage(error, fallback) {
  return error?.data?.message || fallback
}

function apiErrorCode(error) {
  return error?.data?.code || ''
}

function postForm(path, fields) {
  const data = new URLSearchParams()
  for (const [key, value] of Object.entries(fields)) {
    data.append(key, value === undefined || value === null ? '' : String(value))
  }
  return http(path, {
    method: 'POST',
    body: data.toString(),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
}

/**
 * 帮对方 Star / 回 Star
 */
export async function starCard(type, id) {
  try {
    const card = await postForm('/api/card/star', { type, cardId: id })
    return { ok: true, card }
  } catch (error) {
    return {
      ok: false,
      code: apiErrorCode(error),
      message: apiErrorMessage(error, 'Star 失败，请稍后再试。'),
    }
  }
}

/**
 * 帮对方 Fork 仓库
 */
export async function forkCard(type, id) {
  try {
    const card = await postForm('/api/card/fork', { type, cardId: id })
    return { ok: true, card }
  } catch (error) {
    return {
      ok: false,
      code: apiErrorCode(error),
      message: apiErrorMessage(error, 'Fork 失败，请稍后再试。'),
    }
  }
}

/**
 * 回赞提醒：谁帮过我、我还可以回谁
 */
export async function getReturnFavorites(type) {
  const empty = {
    count: 0,
    pending: 0,
    unseen: 0,
    unseenData: [],
    quota: { limit: 15, used: 0, remaining: 15, resetAt: '' },
    data: [],
    error: '',
  }
  try {
    const res = await http('/api/card/return-favorites', { query: { type } })
    return { ...res, error: '' }
  } catch (error) {
    return {
      ...empty,
      error: apiErrorMessage(error, '回赞提醒加载失败，请稍后重试。'),
    }
  }
}

/**
 * 标记回赞提醒已看到；之后有人新帮点，再触发提醒
 */
export async function markReturnFavoritesSeen(type) {
  try {
    const res = await http('/api/card/return-favorites/seen', {
      method: 'POST',
      query: { type },
    })
    return { ok: true, seenAt: res?.seenAt || '' }
  } catch (error) {
    return { ok: false }
  }
}

/**
 * 删除自己发布的卡片
 */
export async function deleteCard(type, id) {
  try {
    await http('/api/card', {
      method: 'DELETE',
      query: { type, cardId: id },
    })
    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      message: apiErrorMessage(error, '删除失败，请稍后再试。'),
    }
  }
}

/**
 * 发布仓库：完全免费，只需要仓库地址与简介
 */
export async function publicCard(type, title, context) {
  try {
    await postForm('/api/card', { type, title, context })
    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      message: apiErrorMessage(error, '发布失败，请稍后再试。'),
    }
  }
}

/**
 * 修改仓库简介
 */
export async function editCard(type, cardId, title, context) {
  try {
    await postForm('/api/card', { type, cardId, title, context })
    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      message: apiErrorMessage(error, '保存失败，请稍后再试。'),
    }
  }
}

/**
 * 发现页按作者分组的卡片列表（同一作者的仓库始终在同一组）
 */
export async function getGroupedCard(type, page = 1, filters = {}) {
  const empty = {
    count: 0,
    ownerCount: 0,
    page: 1,
    pageSize: 4,
    pageCount: 0,
    data: [],
    error: '',
  }
  try {
    const query = { type, page }
    const q = String(filters.q || '').trim()
    const sort = filters.sort || 'active'
    if (q) query.q = q
    if (sort && sort !== 'active') query.sort = sort
    const res = await http('/api/card/grouped', { query })
    return { ...res, error: '' }
  } catch (error) {
    return {
      ...empty,
      error: apiErrorMessage(error, '仓库列表加载失败，请稍后重试。'),
    }
  }
}

/**
 * 我的仓库：平铺列表 + 互助总览
 */
export async function getMyCards(type, start = 0) {
  try {
    const res = await http('/api/card/@me', { query: { type, start } })
    return { ...res, error: '' }
  } catch (error) {
    return {
      count: 0,
      data: [],
      summary: null,
      bookmarkCount: 0,
      followingCount: 0,
      followerCount: 0,
      error: apiErrorMessage(error, '仓库列表加载失败，请稍后重试。'),
    }
  }
}

/**
 * 我的互助记录：我帮点过的 Star 与我 Fork 过的仓库
 */
export async function getMyActivity(type) {
  try {
    const res = await http('/api/card/activity', { query: { type } })
    return {
      stars: Array.isArray(res?.stars) ? res.stars : [],
      forks: Array.isArray(res?.forks) ? res.forks : [],
      error: '',
    }
  } catch (error) {
    return {
      stars: [],
      forks: [],
      error: apiErrorMessage(error, '互助记录加载失败，请稍后重试。'),
    }
  }
}

/**
 * 我收到的帮助：谁帮点 / Fork 了我的哪些仓库
 */
export async function getMyReceived(type) {
  try {
    const res = await http('/api/card/received', { query: { type } })
    return {
      stars: Array.isArray(res?.stars) ? res.stars : [],
      forks: Array.isArray(res?.forks) ? res.forks : [],
      error: '',
    }
  } catch (error) {
    return {
      stars: [],
      forks: [],
      error: apiErrorMessage(error, '收到的帮助加载失败，请稍后重试。'),
    }
  }
}

/**
 * 我的收藏（稍后再看）：按收藏时间倒序分页
 */
export async function getBookmarks(type, page = 1) {
  try {
    const res = await http('/api/card/bookmarks', { query: { type, page } })
    return {
      count: 0,
      page: 1,
      pageSize: 10,
      pageCount: 0,
      data: [],
      ...res,
      error: '',
    }
  } catch (error) {
    return {
      count: 0,
      page: 1,
      pageSize: 10,
      pageCount: 0,
      data: [],
      error: apiErrorMessage(error, '收藏列表加载失败，请稍后重试。'),
    }
  }
}

/**
 * 收藏 / 取消收藏项目（幂等）
 */
export async function bookmarkCard(type, cardId) {
  try {
    const res = await postForm('/api/card/bookmark', { type, cardId })
    return { ok: true, bookmarked: true, count: Number(res?.count) || 0 }
  } catch (error) {
    return {
      ok: false,
      bookmarked: false,
      count: 0,
      message: apiErrorMessage(error, '收藏失败，请稍后再试。'),
    }
  }
}

export async function unbookmarkCard(type, cardId) {
  try {
    const res = await http('/api/card/bookmark', {
      method: 'DELETE',
      query: { type, cardId },
    })
    return { ok: true, bookmarked: false, count: Number(res?.count) || 0 }
  } catch (error) {
    return {
      ok: false,
      bookmarked: true,
      count: 0,
      message: apiErrorMessage(error, '取消收藏失败，请稍后再试。'),
    }
  }
}

/**
 * 通知中心：收到的 Star / Fork 事件，支持类型筛选与分页
 */
export async function getNotifications(
  type,
  { filter = 'all', page = 1, group = 'event' } = {},
) {
  const empty = {
    count: 0,
    unreadCount: 0,
    counts: { all: 0, star: 0, fork: 0, project: 0, unread: 0 },
    page: 1,
    pageSize: 20,
    pageCount: 0,
    data: [],
    groups: [],
    grouped: false,
    error: '',
  }
  try {
    const res = await http('/api/card/notifications', {
      query: { type, filter, page, ...(group === 'card' ? { group } : {}) },
    })
    return {
      ...empty,
      ...res,
      counts: { ...empty.counts, ...(res?.counts || {}) },
      data: Array.isArray(res?.data) ? res.data : [],
      groups: Array.isArray(res?.groups) ? res.groups : [],
      grouped: Boolean(res?.grouped),
      error: '',
    }
  } catch (error) {
    return {
      ...empty,
      error: apiErrorMessage(error, '通知加载失败，请稍后重试。'),
    }
  }
}

/**
 * 单条通知标为已读
 */
export async function markNotificationRead(type, eventKey) {
  try {
    await postForm('/api/card/notifications/read', { type, eventKey })
    return { ok: true }
  } catch (error) {
    return { ok: false, message: apiErrorMessage(error, '标记已读失败，请稍后再试。') }
  }
}

/**
 * 按项目把该项目的全部通知标为已读
 */
export async function markNotificationCardRead(type, cardId) {
  try {
    await postForm('/api/card/notifications/read', { type, cardId })
    return { ok: true }
  } catch (error) {
    return { ok: false, message: apiErrorMessage(error, '标记已读失败，请稍后再试。') }
  }
}

/**
 * 全部通知标为已读
 */
export async function markAllNotificationsRead(type) {
  try {
    await postForm('/api/card/notifications/read', { type, all: '1' })
    return { ok: true }
  } catch (error) {
    return { ok: false, message: apiErrorMessage(error, '全部标为已读失败，请稍后再试。') }
  }
}

/**
 * 轻量账号角色：用于决定是否展示治理台入口
 */
export async function getAccountRole(type) {
  try {
    const res = await http('/api/card/account', { query: { type } })
    return { ok: true, isAdmin: Boolean(res?.isAdmin), name: res?.name || '' }
  } catch {
    return { ok: false, isAdmin: false, name: '' }
  }
}

/**
 * 举报项目：只提交给管理员核实，不自动下架任何项目
 */
export async function reportCard(type, cardId, reason, details = '') {
  try {
    const res = await postForm('/api/card/report', { type, cardId, reason, details })
    return {
      ok: true,
      reportId: res?.reportId || '',
      message: res?.message || '举报已提交，管理员会尽快核实。',
    }
  } catch (error) {
    return {
      ok: false,
      code: apiErrorCode(error),
      message: apiErrorMessage(error, '举报提交失败，请稍后再试。'),
    }
  }
}

/**
 * 管理员：举报队列
 */
export async function getAdminReports(type, { status = 'open', page = 1 } = {}) {
  const empty = {
    count: 0,
    counts: { open: 0, resolved: 0, dismissed: 0, all: 0 },
    page: 1,
    pageSize: 20,
    pageCount: 0,
    data: [],
    error: '',
  }
  try {
    const res = await http('/api/card/admin/reports', {
      query: { type, status, page },
    })
    return {
      ...empty,
      ...res,
      counts: { ...empty.counts, ...(res?.counts || {}) },
      data: Array.isArray(res?.data) ? res.data : [],
      error: '',
    }
  } catch (error) {
    return {
      ...empty,
      error: apiErrorMessage(error, '举报队列加载失败，请稍后再试。'),
    }
  }
}

/**
 * 管理员：驳回举报（dismiss）或下架项目（remove_card）
 */
export async function resolveAdminReport(type, reportId, action, note = '') {
  try {
    const res = await postForm(`/api/card/admin/reports/${reportId}/resolve`, {
      type,
      action,
      note,
    })
    return {
      ok: true,
      status: res?.status || '',
      cardRemoved: Boolean(res?.cardRemoved),
    }
  } catch (error) {
    return {
      ok: false,
      code: apiErrorCode(error),
      message: apiErrorMessage(error, '处理失败，请稍后再试。'),
    }
  }
}

/**
 * 关注作者状态与公开关注数（未登录时 following=false）
 */
export async function getFollowState(type, name) {
  try {
    const res = await http('/api/card/follow-state', { query: { type, name } })
    return {
      ok: true,
      following: Boolean(res?.following),
      followerCount: Number(res?.followerCount) || 0,
      followingCount: Number(res?.followingCount) || 0,
    }
  } catch (error) {
    return {
      ok: false,
      following: false,
      followerCount: 0,
      followingCount: 0,
      message: apiErrorMessage(error, '关注状态加载失败，请稍后再试。'),
    }
  }
}

/**
 * 关注作者（幂等）
 */
export async function followAuthor(type, name) {
  try {
    const res = await postForm('/api/card/follow', { type, name })
    return {
      ok: true,
      following: Boolean(res?.following),
      followerCount: Number(res?.followerCount) || 0,
      followingCount: Number(res?.followingCount) || 0,
    }
  } catch (error) {
    return {
      ok: false,
      code: apiErrorCode(error),
      following: false,
      followerCount: 0,
      followingCount: 0,
      message: apiErrorMessage(error, '关注失败，请稍后再试。'),
    }
  }
}

/**
 * 取消关注作者（幂等）
 */
export async function unfollowAuthor(type, name) {
  try {
    const res = await http('/api/card/follow', {
      method: 'DELETE',
      query: { type, name },
    })
    return {
      ok: true,
      following: Boolean(res?.following),
      followerCount: Number(res?.followerCount) || 0,
      followingCount: Number(res?.followingCount) || 0,
    }
  } catch (error) {
    return {
      ok: false,
      code: apiErrorCode(error),
      following: true,
      followerCount: 0,
      followingCount: 0,
      message: apiErrorMessage(error, '取消关注失败，请稍后再试。'),
    }
  }
}

/**
 * 我关注的作者（分页，只包含仍有公开项目的作者）
 */
export async function getFollowingAuthors(type, page = 1) {
  const empty = {
    count: 0,
    page: 1,
    pageSize: 10,
    pageCount: 0,
    data: [],
    error: '',
  }
  try {
    const res = await http('/api/card/following', { query: { type, page } })
    return {
      ...empty,
      ...res,
      data: Array.isArray(res?.data) ? res.data : [],
      error: '',
    }
  } catch (error) {
    return {
      ...empty,
      error: apiErrorMessage(error, '关注的作者加载失败，请稍后再试。'),
    }
  }
}

/**
 * 广场最近互助动态（公开真实 Star / Fork 事件，不要求登录）
 */
export async function getRecentActivity(type, limit = 12) {
  try {
    const res = await http('/api/card/activity/recent', {
      query: { type, limit },
    })
    return {
      count: Number(res?.count) || 0,
      data: Array.isArray(res?.data) ? res.data : [],
      error: '',
    }
  } catch (error) {
    return {
      count: 0,
      data: [],
      error: apiErrorMessage(error, '最近互助动态加载失败，请稍后再试。'),
    }
  }
}

/**
 * 分享链接落地：读取单个仓库与当前用户的帮点状态
 */
export async function getSharedCard(type, cardId) {
  try {
    const card = await http('/api/card/detail', { query: { type, cardId } })
    return { card, error: '' }
  } catch (error) {
    return {
      card: null,
      error: apiErrorMessage(error, '这个分享链接暂时打不开，请稍后再试。'),
    }
  }
}

/**
 * 退出登录
 */
export async function userLogout(type) {
  if (!isLogin(type)) return { ok: true }
  try {
    await http('/oauth/' + type.toLowerCase() + '/logout', { method: 'POST' })
    location.reload()
    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      message: apiErrorMessage(error, '退出登录失败，请检查网络后再试。'),
    }
  }
}

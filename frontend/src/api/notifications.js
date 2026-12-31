import { http, postForm, apiErrorMessage } from './http.js'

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

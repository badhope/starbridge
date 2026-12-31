import { http, postForm, apiErrorMessage, apiErrorCode } from './http.js'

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

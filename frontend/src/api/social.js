import { http, postForm, apiErrorMessage, apiErrorCode } from './http.js'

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

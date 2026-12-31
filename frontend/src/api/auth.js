import { http, apiErrorMessage } from './http.js'
import { isLogin } from '@/api/login.js'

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

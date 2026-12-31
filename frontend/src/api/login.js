import api_server, { siteConfig } from '@/config'
import Cookies from 'js-cookie'

function setCookie(name, value) {
  Cookies.set(name, value, {
    path: '/',
    sameSite: 'Lax',
    secure: typeof location !== 'undefined' && location.protocol === 'https:',
  })
}

function getCookie(name) {
  return Cookies.get(name) || ''
}

function setUserType(type) {
  setCookie('usingType', type)
}

// 登录页先记住所选平台，OAuth 回跳后仍停留在对应频道与当前分享页
export function goLogin(type, next) {
  setUserType(type)
  let target = next
  if (!target && typeof window !== 'undefined') {
    target =
      window.location.pathname +
      window.location.search +
      window.location.hash
  }
  let url = `${api_server}/oauth/${type.toLowerCase()}/login`
  if (target && target !== '/') {
    url += `?next=${encodeURIComponent(target)}`
  }
  window.location.href = url
}

// 获取当前选择的登录平台；未设置或已关闭的平台回退到 GitHub
export function getUserType() {
  const type = getCookie('usingType')
  if (type !== 'GitHub' && !(siteConfig.giteeEnabled && type === 'Gitee')) {
    setCookie('usingType', 'GitHub')
    return 'GitHub'
  }
  return type
}

// 是否已具备前端可见的登录态（最终鉴权仍以服务端签名 Cookie 为准）
export function isLogin(ctype = getUserType()) {
  const type = ctype.toLowerCase()
  return getCookie(`${type}Id`) !== ''
}

// 读取公开展示用的昵称与头像，不用于鉴权
export function getUser(ctype = getUserType()) {
  const type = ctype.toLowerCase()
  return {
    name: getCookie(`${type}Name`),
    avatar: getCookie(`${type}Avatar`),
  }
}

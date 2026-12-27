// 前端展示用的轻量 Cookie 工具（登录鉴权使用服务端签名的 httpOnly Cookie）
export function setCookie(cname, cvalue) {
  const secure =
    typeof location !== 'undefined' && location.protocol === 'https:'
      ? '; Secure'
      : ''
  document.cookie = `${cname}=${encodeURIComponent(cvalue)}; path=/; SameSite=Lax${secure}`
}

export function getCookie(cname) {
  const prefix = `${cname}=`
  for (const item of document.cookie.split(';')) {
    const part = item.trim()
    if (!part.startsWith(prefix)) continue
    const value = part.slice(prefix.length)
    try {
      return decodeURIComponent(value)
    } catch {
      return value
    }
  }
  return ''
}

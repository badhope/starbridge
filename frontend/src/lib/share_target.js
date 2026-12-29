// PWA Share Target：系统分享面板把仓库链接分享给星桥时，
// manifest 会以 GET 参数打开首页；这里提取 GitHub / Gitee 仓库地址并清理地址栏参数。
const PENDING_KEY = 'starbridge_pending_publish_title'
const REPO_URL_RE = /https:\/\/(?:github|gitee)\.com\/[\w.-]+\/[\w.-]+/i
const SHARE_KEYS = ['url', 'text', 'title']

export function consumeShareTarget() {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  if (!SHARE_KEYS.some((key) => params.has(key))) return null

  const combined = SHARE_KEYS.map((key) => params.get(key) || '').join('\n')
  for (const key of SHARE_KEYS) params.delete(key)
  const rest = params.toString()
  window.history.replaceState(
    null,
    '',
    window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash,
  )

  const matched = combined.match(REPO_URL_RE)
  return matched ? matched[0].replace(/\/$/, '') : null
}

export function readPendingPublish() {
  try {
    return sessionStorage.getItem(PENDING_KEY) || ''
  } catch {
    return ''
  }
}

export function savePendingPublish(url) {
  try {
    sessionStorage.setItem(PENDING_KEY, url)
  } catch {
    // 隐私模式禁用 sessionStorage 时忽略，登录后不会自动弹发布框
  }
}

export function clearPendingPublish() {
  try {
    sessionStorage.removeItem(PENDING_KEY)
  } catch {
    // ignore
  }
}

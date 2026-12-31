/**
 * 校验发布链接是否是当前平台（GitHub / Gitee）的公开仓库地址。
 * 用浏览器原生 URL 解析替代自写正则，并与后端 parseRepoParam / REPO_PATTERNS 保持同一口径：
 * 只允许 https、目标域名、无凭据/端口/查询串/锚点，路径正好 owner/repo，两段均不超过 100 字符且不含 "." / ".."。
 */
const SEGMENT_PATTERN = /^[A-Za-z0-9_.-]+$/

function validSegment(value) {
  return (
    Boolean(value) &&
    value.length <= 100 &&
    value !== '.' &&
    value !== '..' &&
    SEGMENT_PATTERN.test(value)
  )
}

export function validateUrl(value, type = 'GitHub') {
  const text = String(value || '').trim()
  if (!text || text.length > 400) return false
  const host = type === 'Gitee' ? 'gitee.com' : 'github.com'
  // 原生 URL 会把显式 :443 折叠成空端口，这里先核对原始 authority，和后端只接受裸域名的口径一致。
  const authority = text.match(/^https:\/\/([^/?#]+)/)
  if (!authority || authority[1] !== host) return false
  let url
  try {
    url = new URL(text)
  } catch {
    return false
  }
  if (url.protocol !== 'https:') return false
  if (url.hostname !== host || url.port || url.username || url.password) return false
  if (url.search || url.hash) return false
  let pathname = url.pathname
  if (pathname.endsWith('/')) pathname = pathname.slice(0, -1)
  const parts = pathname.split('/')
  if (parts.length !== 3 || parts[0] !== '') return false
  const owner = parts[1]
  let repo = parts[2]
  if (repo.toLowerCase().endsWith('.git')) repo = repo.slice(0, -4)
  return validSegment(owner) && validSegment(repo)
}

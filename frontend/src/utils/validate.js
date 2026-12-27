/**
 * 校验发布链接是否是当前平台（GitHub / Gitee）的仓库地址。
 */
export function validateUrl(value, type = 'GitHub') {
  const text = String(value || '').trim()
  const host = type === 'Gitee' ? 'gitee\\.com' : 'github\\.com'
  const reg = new RegExp(
    `^https://${host}/[a-zA-Z0-9-_]{1,39}/[a-zA-Z0-9-_.]{1,100}/?$`,
  )
  return reg.test(text)
}

import type { Context } from 'koa'
import serviceConfig from '../config'
import type { AuthType, Card, CardOwner } from '../types'

export function truncateText(value: unknown, max = 120): string {
  const chars = Array.from(String(value ?? '').replace(/\s+/g, ' ').trim())
  if (chars.length <= max) return chars.join('')
  return chars.slice(0, max).join('') + '…'
}

export function repoFullName(title: string): string {
  const raw = String(title || '').trim()
  const matched = /(?:github\.com|gitee\.com)\/([^/]+\/[^/?#]+?)(?:\.git)?\/?$/i.exec(raw)
  return matched ? matched[1] : raw.replace(/^https?:\/\//i, '')
}

export function repoOwnerName(title: string): string {
  const fullName = repoFullName(title)
  return fullName.includes('/') ? fullName.split('/')[0] : ''
}

export function siteBase(ctx: Context): string {
  if (serviceConfig.publicSiteUrl) return serviceConfig.publicSiteUrl
  const forwardedProto = String(ctx.get('x-forwarded-proto') || '').split(',')[0].trim()
  const forwardedHost = String(ctx.get('x-forwarded-host') || '').split(',')[0].trim()
  const rawProto = forwardedProto || ctx.protocol || 'https'
  const proto = rawProto === 'http' ? 'http' : 'https'
  const host = (forwardedHost || ctx.host || String(ctx.get('host') || '')).trim()
  // 只接受正常域名 / IPv6 / 端口格式，避免 Host 头注入影响 canonical 与分享链接
  if (!/^[a-z0-9.\-:[\]]+$/i.test(host)) return ''
  return `${proto}://${host}`.replace(/\/+$/, '')
}

export function parsePublicType(raw: unknown): AuthType {
  return raw === 'Gitee' ? 'Gitee' : 'GitHub'
}

/** 项目的可读公开页路径：/p/:owner/:repo（Gitee 带 ?type=Gitee）。 */
export function projectPath(card: Pick<Card, 'title' | 'type'>): string {
  const fullName = repoFullName(card.title)
  const [owner, repo] = fullName.split('/')
  if (!owner || !repo) return '/'
  const path = `/p/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
  return card.type === 'Gitee' ? `${path}?type=Gitee` : path
}

/** 公开作者主页路径：/u/:name（Gitee 带 ?type=Gitee）。 */
export function authorPath(type: AuthType, name: string): string {
  const path = `/u/${encodeURIComponent(name)}`
  return type === 'Gitee' ? `${path}?type=Gitee` : path
}

/** 动态 OG 分享图地址（1200×630 PNG，支持 ?theme=light|dark）。 */
export function projectOgImageUrl(base: string, card: Pick<Card, 'id' | 'type'>): string {
  const typeSuffix = card.type === 'Gitee' ? '?type=Gitee' : ''
  return `${base}/card/${encodeURIComponent(card.id.toString())}/og.png${typeSuffix}`
}

/** 站内项目详情落地地址（hash 路由，保留现有入口）。 */
export function shareTarget(card: Pick<Card, 'id' | 'type'>): string {
  const typeParam = card.type === 'Gitee' ? '&type=Gitee' : ''
  return `/#/?card=${encodeURIComponent(card.id.toString())}${typeParam}`
}

/** 解析 1..9_007_199_254_740_991 的卡片 ID；非法返回 null。 */
export function parseCardId(raw: unknown): bigint | null {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (!/^\d{1,19}$/.test(text)) return null
  try {
    const id = BigInt(text)
    if (id <= 0n || id > 9_007_199_254_740_991n) return null
    return id
  } catch {
    return null
  }
}

/** 解析 GitHub / Gitee 用户名或仓库名参数；只允许单段合法字符。 */
export function parseRepoParam(raw: unknown): string | null {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (!text || text.length > 100 || text === '.' || text === '..') return null
  return /^[\w.-]+$/.test(text) ? text : null
}

/** 卡片作者的公开展示信息：缺失时回退到仓库 owner 或匿名作者。 */
export function ownerOf(card: Card): CardOwner {
  return {
    name: (card.owner?.name || '').trim() || repoOwnerName(card.title) || '匿名作者',
    avatar: (card.owner?.avatar || '').trim(),
  }
}

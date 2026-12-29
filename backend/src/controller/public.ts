import type { Context } from 'koa'
import serializeJavascript from 'serialize-javascript'
import { repository } from '../stores'
import type { AuthType, Card, CardOwner } from '../types'
import {
  parsePublicType,
  projectPath,
  repoFullName,
  repoOwnerName,
  shareTarget,
  siteBase,
  truncateText,
} from '../utils/public'
import { readTemplateStyle, renderTemplate } from '../utils/templates'

const PUBLIC_STYLE = () => readTemplateStyle('public.css')

function parseCardId(raw: unknown): bigint | null {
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

function parseRepoParam(raw: unknown): string | null {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (!text || text.length > 100 || text === '.' || text === '..') return null
  return /^[\w.-]+$/.test(text) ? text : null
}

function ownerOf(card: Card): CardOwner {
  return {
    name: (card.owner?.name || '').trim() || repoOwnerName(card.title) || '匿名作者',
    avatar: (card.owner?.avatar || '').trim(),
  }
}

function badgeUrl(base: string, card: Pick<Card, 'id' | 'type'>): string {
  const typeSuffix = card.type === 'Gitee' ? '?type=Gitee' : ''
  return `${base}/badge/${encodeURIComponent(card.id.toString())}.svg${typeSuffix}`
}

function safeJsonLd(value: unknown): string {
  // serialize-javascript 会转义 <、/、U+2028/U+2029，避免内联 JSON-LD 被脚本标签截断
  return serializeJavascript(value, { isJSON: true })
}

function renderProjectPage(
  card: Card,
  ownerCards: Card[],
  base: string,
): string {
  const fullName = repoFullName(card.title)
  const owner = ownerOf(card)
  const context = String(card.context || '').trim()
  const repoDesc = String(card.repo?.description || '').trim()
  const primaryText =
    context || repoDesc || '来星桥看看这个开源项目，顺手帮它点一颗星。'
  const description = truncateText(primaryText, 150)
  const canonical = `${base}${projectPath(card)}`
  const typeLabel = card.type === 'Gitee' ? 'Gitee' : 'GitHub'
  const mark = (fullName.split('/')[1] || fullName || 'S').trim().charAt(0).toUpperCase() || 'S'
  const topics = Array.isArray(card.repo?.topics)
    ? card.repo?.topics.filter((topic) => typeof topic === 'string' && topic.trim()).slice(0, 8) || []
    : []
  const chips = [
    card.repo?.language ? { className: 'chip', text: card.repo.language } : null,
    card.repo
      ? {
          className: 'chip',
          text: `${typeLabel} ${Number(card.repo.stars) || 0} Star · ${Number(card.repo.forks) || 0} Fork`,
        }
      : null,
    {
      className: 'chip soft',
      text: `本站帮点 ${card.starCount} · Fork ${card.forkCount}`,
    },
    card.repo?.archived ? { className: 'chip soft', text: '已归档' } : null,
  ].filter((chip): chip is { className: string; text: string } => chip !== null)

  const otherItems = ownerCards.map((item) => ({
    path: projectPath(item),
    name: repoFullName(item.title),
    desc: truncateText(item.context || item.repo?.description || '来看看这个仓库', 54),
  }))

  const jsonLd = safeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: fullName,
    description,
    codeRepository: card.title,
    url: canonical,
    ...(card.repo?.language ? { programmingLanguage: card.repo.language } : {}),
    ...(card.repo?.pushedAt ? { dateModified: card.repo.pushedAt } : {}),
    author: { '@type': 'Person', name: owner.name },
    isPartOf: { '@type': 'WebSite', name: 'StarBridge 星桥', url: `${base}/` },
  })

  return renderTemplate('project_page', {
    title: `${fullName} · StarBridge 星桥`,
    description,
    canonical,
    image: `${base}/og-cover.png`,
    ogType: 'website',
    jsonLd,
    style: PUBLIC_STYLE(),
    fullName,
    ownerName: owner.name,
    typeLabel,
    mark,
    primaryContext:
      context || repoDesc || '作者还没写下推荐语，先去仓库看看它在做什么。',
    officialDescription: repoDesc && repoDesc !== context ? repoDesc : '',
    chips,
    topics,
    target: shareTarget(card),
    repoUrl: card.title,
    badgeUrl: badgeUrl(base, card),
    otherItems,
    base,
  })
}

function renderPublicNotFoundPage(): string {
  return renderTemplate('public_not_found', {
    title: '这个项目不在星桥广场 · StarBridge 星桥',
    description: '这个仓库还没有被发布到星桥，或者已经由作者删除。去项目广场看看其他开源项目吧。',
    ogType: 'website',
    style: PUBLIC_STYLE(),
  })
}

function renderBadge(options: { text: string; title: string }): string {
  return renderTemplate('badge', options)
}

export class PublicController {
  async getRobots(ctx: Context) {
    const base = siteBase(ctx)
    ctx.type = 'text/plain; charset=utf-8'
    ctx.set('Cache-Control', 'public, max-age=3600')
    ctx.body = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /oauth/
Sitemap: ${base}/sitemap.xml
`
  }

  async getSitemap(ctx: Context) {
    const base = siteBase(ctx)
    const cards = await repository.getPublicCardIndex()
    const urls = [
      {
        loc: `${base}/`,
        lastmod: '',
        changefreq: 'hourly',
        priority: '1.0',
      },
      ...cards.map((card) => ({
        loc: `${base}${projectPath(card)}`,
        lastmod: card.updatedAt.toISOString().slice(0, 10),
        changefreq: 'daily',
        priority: '0.8',
      })),
    ]
    ctx.type = 'application/xml; charset=utf-8'
    ctx.set('Cache-Control', 'public, max-age=300')
    ctx.body = renderTemplate('sitemap', { urls })
  }

  async getProjectPage(ctx: Context) {
    const owner = parseRepoParam(ctx.params.owner)
    const repo = parseRepoParam(ctx.params.repo)
    const type: AuthType = parsePublicType(ctx.query.type)
    ctx.type = 'text/html; charset=utf-8'
    ctx.set('X-Content-Type-Options', 'nosniff')
    if (!owner || !repo) {
      ctx.status = 404
      ctx.set('Cache-Control', 'no-store')
      ctx.body = renderPublicNotFoundPage()
      return
    }
    const fullName = `${owner}/${repo}`
    const card = await repository.getCardByRepoFullName(type, fullName)
    if (!card) {
      ctx.status = 404
      ctx.set('Cache-Control', 'no-store')
      ctx.set('X-Robots-Tag', 'noindex, follow')
      ctx.body = renderPublicNotFoundPage()
      return
    }
    const ownerCards = await repository.getOwnerOtherCards(type, card.userId, card.id, 6)
    ctx.status = 200
    ctx.set('Cache-Control', 'public, max-age=300')
    ctx.set('X-Robots-Tag', 'index, follow')
    ctx.body = renderProjectPage(card, ownerCards, siteBase(ctx))
  }

  async getBadge(ctx: Context) {
    const raw = typeof ctx.params.id === 'string' ? ctx.params.id.trim() : ''
    const idText = raw.toLowerCase().endsWith('.svg') ? raw.slice(0, -4) : raw
    const cardId = parseCardId(idText)
    const type = parsePublicType(ctx.query.type)
    const card = cardId ? await repository.getCardById(type, cardId) : undefined
    ctx.type = 'image/svg+xml; charset=utf-8'
    ctx.set('X-Content-Type-Options', 'nosniff')
    ctx.set('X-Robots-Tag', 'noindex, nofollow')
    if (!card) {
      ctx.status = 404
      ctx.set('Cache-Control', 'public, max-age=60')
      ctx.body = renderBadge({
        text: '项目不在广场',
        title: `StarBridge 星桥 · ${idText || '项目'} 不在广场`,
      })
      return
    }
    ctx.status = 200
    ctx.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=60')
    const fullName = repoFullName(card.title)
    ctx.body = renderBadge({
      text: `本站帮点 ${card.starCount} · 来递项目`,
      title: `StarBridge 星桥 · ${fullName} · 本站帮点 ${card.starCount}`,
    })
  }
}

export default PublicController

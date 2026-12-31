import type { Context } from 'koa'
import serializeJavascript from 'serialize-javascript'
import { safeErrorSummary } from '../services/platform_http'
import { repository } from '../stores'
import type { AuthType, Card, CardOwner, CardTrend } from '../types'
import {
  authorPath,
  ownerOf,
  parseCardId,
  parsePublicType,
  parseRepoParam,
  projectOgImageUrl,
  projectPath,
  repoFullName,
  shareTarget,
  siteBase,
  truncateText,
} from '../utils/public'
import {
  LANGUAGE_COLORS,
  formatCardNumber,
  parseCardTheme,
  renderProjectCard,
  renderProjectCardNotFound,
  renderProjectOgNotFound,
  renderProjectOgSvg,
  renderSvgPng,
} from '../services/project_art'
import { readTemplateStyle, renderTemplate } from '../utils/templates'
import { createCspNonce } from '../utils/csp'

const PUBLIC_STYLE = () => readTemplateStyle('public.css')

function badgeUrl(base: string, card: Pick<Card, 'id' | 'type'>): string {
  const typeSuffix = card.type === 'Gitee' ? '?type=Gitee' : ''
  return `${base}/badge/${encodeURIComponent(card.id.toString())}.svg${typeSuffix}`
}

function dataCardUrl(base: string, card: Pick<Card, 'id' | 'type'>): string {
  const typeSuffix = card.type === 'Gitee' ? '?type=Gitee' : ''
  return `${base}/card/${encodeURIComponent(card.id.toString())}.svg${typeSuffix}`
}

function contributionLinks(card: Card, fullName: string) {
  const [owner, repo] = fullName.split('/')
  if (!owner || !repo) return null
  const isGitee = card.type === 'Gitee'
  const host = isGitee ? 'https://gitee.com' : 'https://github.com'
  const base = `${host}/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
  const issues = `${base}/issues`
  return {
    goodFirstLabel: isGitee ? '看看 issues' : '找 good first issue',
    goodFirstUrl: isGitee
      ? issues
      : `${issues}?q=${encodeURIComponent('is:issue is:open label:"good first issue"')}`,
    newIssueUrl: `${issues}/new`,
    pullsUrl: `${base}/pulls`,
  }
}

function safeJsonLd(value: unknown): string {
  // serialize-javascript 会转义 <、/、U+2028/U+2029，避免内联 JSON-LD 被脚本标签截断
  return serializeJavascript(value, { isJSON: true })
}

function renderProjectPage(
  card: Card,
  ownerCards: Card[],
  base: string,
  trend: CardTrend | undefined,
  cspNonce: string,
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
    trend
      ? {
          className: 'chip soft',
          text: `近 ${trend.days} 天 +${trend.stars} 帮点 · +${trend.forks} Fork`,
        }
      : null,
    card.repo?.archived ? { className: 'chip soft', text: '已归档' } : null,
  ].filter((chip): chip is { className: string; text: string } => chip !== null)

  const otherItems = ownerCards.map((item) => ({
    path: projectPath(item),
    name: repoFullName(item.title),
    desc: truncateText(item.context || item.repo?.description || '来看看这个仓库', 54),
  }))

  const contrib = contributionLinks(card, fullName)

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
    image: projectOgImageUrl(base, card),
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
    cardUrl: dataCardUrl(base, card),
    contrib,
    otherItems,
    base,
    authorUrl: `${base}${authorPath(card.type, owner.name)}`,
    cspNonce,
  })
}

/** 作者头像走站内白名单代理，避免公网页面直连 GitHub 头像被浏览器策略拦截。 */
function avatarProxySrc(raw: string): string {
  const value = String(raw || '').trim()
  if (!value || value.length > 600) return ''
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return ''
    if (url.port && url.port !== '443') return ''
    if (
      url.hostname !== 'avatars.githubusercontent.com' &&
      url.hostname !== 'portrait.gitee.com'
    ) {
      return ''
    }
    return `/api/avatar?src=${encodeURIComponent(value)}`
  } catch {
    return ''
  }
}

function renderAuthorPage(
  profile: {
    owner: CardOwner
    cards: Card[]
    totalCards: number
    starTotal: number
    forkTotal: number
    platformStarTotal: number
    platformForkTotal: number
    followerCount: number
    followingCount: number
  },
  type: AuthType,
  base: string,
  cspNonce: string,
): string {
  const authorName = profile.owner.name
  const authorInitial =
    Array.from(authorName.trim())[0]?.toUpperCase() || 'S'
  const canonical = `${base}${authorPath(type, authorName)}`
  const typeLabel = type === 'Gitee' ? 'Gitee' : 'GitHub'
  const intro = `${authorName} 在星桥递出的公开项目。点进任意一个，能看到推荐语、贡献入口与最近帮点伙伴；如果刚好对你有用，欢迎顺手点一颗 Star，或去仓库提个小 issue / PR。`
  const description = `${authorName} 在星桥发布 ${profile.totalCards} 个开源项目，共收到 ${profile.starTotal} 次站内帮点。来看看这些认真做的项目。`
  const items = profile.cards.map((card) => {
    const fullName = repoFullName(card.title)
    const leaf = (fullName.includes('/') ? fullName.split('/').pop() : fullName) || '#'
    const context = String(card.context || '').trim()
    const repoDesc = String(card.repo?.description || '').trim()
    const language = String(card.repo?.language || '').trim()
    const updated = card.updatedAt instanceof Date ? card.updatedAt : new Date(card.updatedAt)
    return {
      path: projectPath(card),
      title: fullName,
      repoName: truncateText(fullName, 42),
      initial: leaf.trim().charAt(0).toUpperCase() || '#',
      description: truncateText(
        context || repoDesc || '作者还没有补充推荐语，点进去看看吧。',
        110,
      ),
      language: language ? truncateText(language, 14) : '',
      languageColor: LANGUAGE_COLORS[language] || '#b98a3d',
      platformStars: formatCardNumber(card.repo?.stars),
      platformForks: formatCardNumber(card.repo?.forks),
      starCount: formatCardNumber(card.starCount),
      forkCount: formatCardNumber(card.forkCount),
      updatedLabel: `更新于 ${updated.toISOString().slice(0, 10)}`,
    }
  })
  const jsonLd = safeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: canonical,
    name: `${authorName} · StarBridge 星桥`,
    description,
    mainEntity: {
      '@type': 'Person',
      name: authorName,
      ...(profile.owner.avatar ? { image: profile.owner.avatar } : {}),
      url: canonical,
    },
    itemListElement: profile.cards.map((card, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: `${base}${projectPath(card)}`,
      name: repoFullName(card.title),
    })),
  })
  return renderTemplate('author_page', {
    title: `${authorName} 的项目档案 · StarBridge 星桥`,
    description,
    canonical,
    image: `${base}/og-cover.png`,
    ogType: 'website',
    jsonLd,
    style: PUBLIC_STYLE(),
    authorName,
    authorInitial,
    authorAvatar: avatarProxySrc(profile.owner.avatar),
    typeLabel,
    itemCount: profile.totalCards,
    starTotal: profile.starTotal,
    forkTotal: profile.forkTotal,
    platformStarTotal: profile.platformStarTotal,
    platformForkTotal: profile.platformForkTotal,
    followerCount: profile.followerCount,
    followingCount: profile.followingCount,
    followType: type,
    followName: authorName,
    intro,
    feedUrl: `${base}/feed.xml`,
    items,
    base,
    cspNonce,
  })
}

function renderPublicNotFoundPage(options: {
  title?: string
  description?: string
  heading?: string
  message?: string
  cspNonce?: string
} = {}): string {
  return renderTemplate('public_not_found', {
    title: options.title || '这个项目不在星桥广场 · StarBridge 星桥',
    description:
      options.description ||
      '这个仓库还没有被发布到星桥，或者已经由作者删除。去项目广场看看其他开源项目吧。',
    heading: options.heading,
    message: options.message,
    ogType: 'website',
    style: PUBLIC_STYLE(),
    cspNonce: options.cspNonce,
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
    const [cards, authors] = await Promise.all([
      repository.getPublicCardIndex(),
      repository.getPublicAuthorIndex(),
    ])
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
      ...authors.map((author) => ({
        loc: `${base}${authorPath(author.type, author.name)}`,
        lastmod: '',
        changefreq: 'weekly',
        priority: '0.6',
      })),
    ]
    ctx.type = 'application/xml; charset=utf-8'
    ctx.set('Cache-Control', 'public, max-age=300')
    ctx.body = renderTemplate('sitemap', { urls })
  }

  /** 公开作者主页：/u/:name，服务端直出作者公开项目与统计（不返回 userId）。 */
  async getAuthorPage(ctx: Context) {
    const cspNonce = createCspNonce(ctx)
    const name = parseRepoParam(ctx.params.name)
    const type = parsePublicType(ctx.query.type)
    const base = siteBase(ctx)
    ctx.type = 'text/html; charset=utf-8'
    ctx.set('X-Content-Type-Options', 'nosniff')
    if (!name) {
      ctx.status = 404
      ctx.set('Cache-Control', 'no-store')
      ctx.set('X-Robots-Tag', 'noindex, follow')
      ctx.body = renderPublicNotFoundPage({
        title: '这个作者不在星桥广场 · StarBridge 星桥',
        description: '作者昵称格式不正确，去星桥看看其他开源项目吧。',
        heading: '这个作者不在星桥广场',
        message: '作者昵称格式不正确，或者还没有在星桥发布公开项目。去广场看看别的仓库吧。',
        cspNonce,
      })
      return
    }
    const profile = await repository.getPublicAuthorProfile(type, name)
    if (!profile) {
      ctx.status = 404
      ctx.set('Cache-Control', 'no-store')
      ctx.set('X-Robots-Tag', 'noindex, follow')
      ctx.body = renderPublicNotFoundPage({
        title: '这个作者不在星桥广场 · StarBridge 星桥',
        description: '这个作者还没有在星桥发布公开项目，或者项目已经全部下线。',
        heading: '这个作者还没有公开项目',
        message: '这个作者还没有在星桥递出公开仓库，或者项目已经全部下线。去广场看看其他项目吧。',
        cspNonce,
      })
      return
    }
    ctx.status = 200
    ctx.set('Cache-Control', 'public, max-age=300')
    ctx.set('X-Robots-Tag', 'index, follow')
    ctx.body = renderAuthorPage(profile, type, base, cspNonce)
  }

  /** 公开 Atom 订阅源：最新 30 个公开项目。 */
  async getFeed(ctx: Context) {
    const base = siteBase(ctx)
    const cards = await repository.getPublicFeedCards(30)
    const entries = cards.map((card) => {
      const fullName = repoFullName(card.title)
      const owner = ownerOf(card)
      const context = String(card.context || '').trim()
      const repoDesc = String(card.repo?.description || '').trim()
      const url = `${base}${projectPath(card)}`
      const created = card.createdAt instanceof Date ? card.createdAt : new Date(card.createdAt)
      const updated = card.updatedAt instanceof Date ? card.updatedAt : new Date(card.updatedAt)
      return {
        title: fullName,
        url,
        id: url,
        published: created.toISOString(),
        updated: updated.toISOString(),
        author: owner.name,
        language: String(card.repo?.language || '').trim(),
        summary: truncateText(
          context || repoDesc || '来星桥看看这个开源项目，顺手帮它点一颗星。',
          180,
        ),
      }
    })
    const latest = cards[0]
    const updated =
      latest && latest.updatedAt
        ? (latest.updatedAt instanceof Date ? latest.updatedAt : new Date(latest.updatedAt)).toISOString()
        : new Date().toISOString()
    ctx.type = 'application/atom+xml; charset=utf-8'
    ctx.set('X-Content-Type-Options', 'nosniff')
    ctx.set('Cache-Control', 'public, max-age=300')
    ctx.body = renderTemplate('feed', {
      title: 'StarBridge 星桥 · 最新项目',
      subtitle: '星点成桥，发现认真做的开源项目',
      siteUrl: `${base}/`,
      feedUrl: `${base}/feed.xml`,
      icon: `${base}/icons/icon-192.png`,
      updated,
      entries,
    })
  }

  async getProjectPage(ctx: Context) {
    const cspNonce = createCspNonce(ctx)
    const owner = parseRepoParam(ctx.params.owner)
    const repo = parseRepoParam(ctx.params.repo)
    const type: AuthType = parsePublicType(ctx.query.type)
    ctx.type = 'text/html; charset=utf-8'
    ctx.set('X-Content-Type-Options', 'nosniff')
    if (!owner || !repo) {
      ctx.status = 404
      ctx.set('Cache-Control', 'no-store')
      ctx.body = renderPublicNotFoundPage({ cspNonce })
      return
    }
    const fullName = `${owner}/${repo}`
    const card = await repository.getCardByRepoFullName(type, fullName)
    if (!card) {
      ctx.status = 404
      ctx.set('Cache-Control', 'no-store')
      ctx.set('X-Robots-Tag', 'noindex, follow')
      ctx.body = renderPublicNotFoundPage({ cspNonce })
      return
    }
    const [ownerCards, trend] = await Promise.all([
      repository.getOwnerOtherCards(type, card.userId, card.id, 6),
      repository.getCardTrend(type, card.id, 14),
    ])
    ctx.status = 200
    ctx.set('Cache-Control', 'public, max-age=300')
    ctx.set('X-Robots-Tag', 'index, follow')
    ctx.body = renderProjectPage(card, ownerCards, siteBase(ctx), trend, cspNonce)
  }

  async getProjectCard(ctx: Context) {
    const raw = typeof ctx.params.id === 'string' ? ctx.params.id.trim() : ''
    const idText = raw.toLowerCase().endsWith('.svg') ? raw.slice(0, -4) : raw
    const cardId = parseCardId(idText)
    const type = parsePublicType(ctx.query.type)
    const theme = parseCardTheme(ctx.query.theme)
    const card = cardId ? await repository.getCardById(type, cardId) : undefined
    ctx.type = 'image/svg+xml; charset=utf-8'
    ctx.set('X-Content-Type-Options', 'nosniff')
    ctx.set('X-Robots-Tag', 'noindex, nofollow')
    if (!card) {
      ctx.status = 404
      ctx.set('Cache-Control', 'public, max-age=60')
      ctx.body = renderProjectCardNotFound(theme)
      return
    }
    const trend = await repository.getCardTrend(type, card.id, 14)
    ctx.status = 200
    ctx.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=60')
    ctx.body = renderProjectCard(card, theme, siteBase(ctx), trend)
  }

  /** 1200×630 动态 OG 分享图：把项目名、简介、四项统计与近 14 天趋势渲染成 PNG。 */
  async getProjectOgImage(ctx: Context) {
    let cardId: bigint | null = null
    let card: Card | undefined
    const type = parsePublicType(ctx.query.type)
    const theme = parseCardTheme(ctx.query.theme)
    const base = siteBase(ctx)
    try {
      cardId = parseCardId(ctx.params.id)
      card = cardId ? await repository.getCardById(type, cardId) : undefined
      const svg = card
        ? renderProjectOgSvg(
            card,
            theme,
            base,
            await repository.getCardTrend(type, card.id, 14),
          )
        : renderProjectOgNotFound(theme, base)
      const png = renderSvgPng(svg)
      ctx.set('X-Content-Type-Options', 'nosniff')
      ctx.set('X-Robots-Tag', 'noindex, nofollow')
      ctx.type = 'image/png'
      if (!card) {
        ctx.status = 404
        ctx.set('Cache-Control', 'public, max-age=60')
      } else {
        ctx.status = 200
        ctx.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=300')
      }
      ctx.body = png
    } catch (err) {
      console.error('[og] dynamic image render failed:', safeErrorSummary(err))
      ctx.status = 302
      ctx.set('Cache-Control', 'public, max-age=60')
      ctx.redirect('/og-cover.png')
    }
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

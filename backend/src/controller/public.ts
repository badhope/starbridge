import type { Context } from 'koa'
import serializeJavascript from 'serialize-javascript'
import { Resvg } from '@resvg/resvg-js'
import { safeErrorSummary } from '../services/platform_http'
import { repository } from '../stores'
import type { AuthType, Card, CardOwner, CardTrend } from '../types'
import {
  authorPath,
  parsePublicType,
  projectOgImageUrl,
  projectPath,
  repoFullName,
  repoOwnerName,
  shareTarget,
  siteBase,
  truncateText,
} from '../utils/public'
import { readTemplateStyle, renderTemplate } from '../utils/templates'
import { createCspNonce } from '../utils/csp'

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

type CardTheme = 'dark' | 'light'

const CARD_THEMES: Record<
  CardTheme,
  {
    bg1: string
    bg2: string
    stroke: string
    strokeOpacity: string
    title: string
    body: string
    muted: string
    accent: string
    panel: string
    panelOpacity: string
    divider: string
    starLine: string
    forkLine: string
  }
> = {
  dark: {
    bg1: '#0d2139',
    bg2: '#061320',
    stroke: '#b98a3d',
    strokeOpacity: '.58',
    title: '#fff4d7',
    body: '#f1dfbf',
    muted: '#9fb3c8',
    accent: '#f3b54a',
    panel: '#ffffff',
    panelOpacity: '.07',
    divider: '#f3b54a',
    starLine: '#f3b54a',
    forkLine: '#63d8c8',
  },
  light: {
    bg1: '#fffaf0',
    bg2: '#f3e8d3',
    stroke: '#b98a3d',
    strokeOpacity: '.72',
    title: '#172235',
    body: '#2d3b4f',
    muted: '#6c7686',
    accent: '#9a6a1f',
    panel: '#ffffff',
    panelOpacity: '.74',
    divider: '#9a6a1f',
    starLine: '#b9791e',
    forkLine: '#257a70',
  },
}

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572a5',
  Vue: '#41b883',
  Go: '#00add8',
  Rust: '#dea584',
  Java: '#b07219',
  'C++': '#f34b7d',
  C: '#8b949e',
  'C#': '#178600',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Shell: '#89e051',
  PHP: '#4f5d95',
  Ruby: '#701516',
  Swift: '#f05138',
  Kotlin: '#a97bff',
  Dart: '#00b4ab',
  Svelte: '#ff3e00',
}

function parseCardTheme(raw: unknown): CardTheme {
  return raw === 'light' ? 'light' : 'dark'
}

function formatCardNumber(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  return Math.max(0, Math.trunc(number)).toLocaleString('en-US')
}

function svgTextWidth(char: string): number {
  const codePoint = char.codePointAt(0) || 0
  if (
    (codePoint >= 0x2e80 && codePoint <= 0x9fff) ||
    (codePoint >= 0xf900 && codePoint <= 0xfaff) ||
    (codePoint >= 0xff00 && codePoint <= 0xffef)
  ) {
    return 2
  }
  return 1
}

function truncateSvgUnits(value: string, maxUnits: number): string {
  let output = ''
  let units = 0
  for (const char of Array.from(value)) {
    const width = svgTextWidth(char)
    if (units + width > maxUnits) break
    output += char
    units += width
  }
  return output
}

function svgTextUnits(value: string): number {
  let total = 0
  for (const char of Array.from(value)) total += svgTextWidth(char)
  return total
}

/**
 * 按「中文逐字 + 英文/数字/URL 整词」换行，避免把 Star、1:1 等英文词从中间截断；
 * 超过 maxLines 时在最后一行末尾加省略号。
 */
function wrapSvgLines(value: unknown, maxUnits = 56, maxLines = 2): string[] {
  const text = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return []
  const tokens: string[] = text.match(/[\x21-\x7e]+|\s|[^\x21-\x7e\s]/g) || []
  const lines: string[] = []
  let current = ''
  let units = 0
  let truncated = false
  for (const token of tokens) {
    if (token === ' ') {
      if (!current) continue
      if (units + 1 > maxUnits) {
        lines.push(current.trimEnd())
        current = ''
        units = 0
        if (lines.length >= maxLines) {
          truncated = true
          break
        }
        continue
      }
      current += ' '
      units += 1
      continue
    }
    const width = svgTextUnits(token)
    if (units + width > maxUnits && current.trim()) {
      lines.push(current.trimEnd())
      current = ''
      units = 0
      if (lines.length >= maxLines) {
        truncated = true
        break
      }
    }
    if (width > maxUnits) {
      // 单个超长英文串（如长 URL）退化为按字符切分
      for (const char of Array.from(token)) {
        const charWidth = svgTextWidth(char)
        if (units + charWidth > maxUnits && current) {
          lines.push(current)
          current = ''
          units = 0
          if (lines.length >= maxLines) {
            truncated = true
            break
          }
        }
        current += char
        units += charWidth
      }
      if (truncated) break
      continue
    }
    current += token
    units += width
  }
  if (!truncated && current.trim()) {
    if (lines.length < maxLines) {
      lines.push(current.trimEnd())
    } else {
      truncated = true
    }
  }
  if (truncated && lines.length > 0) {
    const lastIndex = lines.length - 1
    lines[lastIndex] = `${truncateSvgUnits(lines[lastIndex], Math.max(1, maxUnits - 2)).trimEnd()}…`
  }
  return lines
}

function renderProjectCardNotFound(theme: CardTheme): string {
  return renderTemplate('project_card', {
    notFound: true,
    colors: CARD_THEMES[theme],
    title: 'StarBridge 星桥 · 项目不在广场',
    description: '这个项目不存在或已被删除，去星桥看看其他开源项目吧。',
  })
}

function buildTrendChart(trend: CardTrend | undefined, colors: (typeof CARD_THEMES)[CardTheme]) {
  const points = trend?.points || []
  const days = trend?.days || 14
  const stars = trend?.stars || 0
  const forks = trend?.forks || 0
  const maxDaily = Math.max(
    1,
    ...points.map((point) => Math.max(point.stars, point.forks)),
  )
  const chartPoints = points.map((point, index) => {
    const x = points.length <= 1 ? 22 : 22 + (index * 376) / (points.length - 1)
    const starY = 214 - (Math.max(0, point.stars) / maxDaily) * 22
    const forkY = 214 - (Math.max(0, point.forks) / maxDaily) * 22
    return {
      x: x.toFixed(1),
      starY: starY.toFixed(1),
      forkY: forkY.toFixed(1),
    }
  })
  return {
    days,
    stars,
    forks,
    hasData: stars + forks > 0,
    summary:
      stars + forks > 0
        ? `+${stars} 帮点 · +${forks} Fork`
        : '近 14 天暂无新增',
    starLine: chartPoints.map((point) => `${point.x},${point.starY}`).join(' '),
    forkLine: chartPoints.map((point) => `${point.x},${point.forkY}`).join(' '),
    last: chartPoints[chartPoints.length - 1] || null,
    starColor: colors.starLine,
    forkColor: colors.forkLine,
  }
}

function renderProjectCard(
  card: Card,
  theme: CardTheme,
  base: string,
  trend?: CardTrend,
): string {
  const fullName = repoFullName(card.title)
  const context = String(card.context || '').trim()
  const repoDesc = String(card.repo?.description || '').trim()
  const primaryText =
    context || repoDesc || '来星桥看看这个开源项目，顺手帮它点一颗星。'
  const language = String(card.repo?.language || '').trim()
  const colors = CARD_THEMES[theme]
  const siteLabel =
    base.replace(/^https?:\/\//i, '').replace(/\/+$/, '') ||
    'starbridge.badhope.top'
  return renderTemplate('project_card', {
    notFound: false,
    colors,
    title: `StarBridge 星桥 · ${fullName} · 本站帮点 ${card.starCount}`,
    description: truncateText(primaryText, 140),
    typeLabel: card.type === 'Gitee' ? 'Gitee' : 'GitHub',
    repoName: truncateText(fullName, 34),
    descLines: wrapSvgLines(primaryText, 56, 2),
    stats: [
      { value: formatCardNumber(card.starCount), label: '本站帮点' },
      { value: formatCardNumber(card.forkCount), label: '本站 Fork' },
      { value: formatCardNumber(card.repo?.stars), label: '平台 Star' },
      { value: formatCardNumber(card.repo?.forks), label: '平台 Fork' },
    ],
    language: language ? truncateText(language, 14) : '',
    languageColor: LANGUAGE_COLORS[language] || colors.accent,
    siteLabel: truncateText(siteLabel, 34),
    trend: buildTrendChart(trend, colors),
  })
}

function buildOgTrendChart(
  trend: CardTrend | undefined,
  colors: (typeof CARD_THEMES)[CardTheme],
) {
  const points = trend?.points || []
  const days = trend?.days || 14
  const stars = trend?.stars || 0
  const forks = trend?.forks || 0
  const maxDaily = Math.max(
    1,
    ...points.map((point) => Math.max(point.stars, point.forks)),
  )
  const x0 = 72
  const x1 = 1128
  const yBottom = 552
  const height = 28
  const chartPoints = points.map((point, index) => {
    const x = points.length <= 1 ? x0 : x0 + (index * (x1 - x0)) / (points.length - 1)
    const starY = yBottom - (Math.max(0, point.stars) / maxDaily) * height
    const forkY = yBottom - (Math.max(0, point.forks) / maxDaily) * height
    return {
      x: x.toFixed(1),
      starY: starY.toFixed(1),
      forkY: forkY.toFixed(1),
    }
  })
  return {
    days,
    stars,
    forks,
    hasData: stars + forks > 0,
    summary:
      stars + forks > 0
        ? `近 ${days} 天 +${stars} 帮点 · +${forks} Fork`
        : `近 ${days} 天暂无新增`,
    starLine: chartPoints.map((point) => `${point.x},${point.starY}`).join(' '),
    forkLine: chartPoints.map((point) => `${point.x},${point.forkY}`).join(' '),
    last: chartPoints[chartPoints.length - 1] || null,
    starColor: colors.starLine,
    forkColor: colors.forkLine,
  }
}

function renderOgSiteLabel(base: string): string {
  return (
    base.replace(/^https?:\/\//i, '').replace(/\/+$/, '') ||
    'starbridge.badhope.top'
  )
}

function renderProjectOgNotFound(theme: CardTheme, base: string): string {
  return renderTemplate('og_card', {
    notFound: true,
    colors: CARD_THEMES[theme],
    title: 'StarBridge 星桥 · 项目不在广场',
    description: '这个项目不在星桥广场，去星桥看看其他开源项目吧。',
    siteLabel: truncateText(renderOgSiteLabel(base), 34),
  })
}

function renderProjectOgSvg(
  card: Card,
  theme: CardTheme,
  base: string,
  trend?: CardTrend,
): string {
  const fullName = repoFullName(card.title)
  const owner = ownerOf(card)
  const context = String(card.context || '').trim()
  const repoDesc = String(card.repo?.description || '').trim()
  const primaryText =
    context || repoDesc || '来星桥看看这个开源项目，顺手帮它点一颗星。'
  const language = String(card.repo?.language || '').trim()
  const colors = CARD_THEMES[theme]
  return renderTemplate('og_card', {
    notFound: false,
    colors,
    title: `StarBridge 星桥 · ${fullName} · 本站帮点 ${card.starCount}`,
    description: truncateText(primaryText, 120),
    typeLabel: card.type === 'Gitee' ? 'Gitee' : 'GitHub',
    repoName: truncateText(fullName, 30),
    byline: `${truncateText(owner.name, 24)} 的作品 · 开源项目档案`,
    descLines: wrapSvgLines(primaryText, 64, 2),
    stats: [
      { value: formatCardNumber(card.starCount), label: '本站帮点' },
      { value: formatCardNumber(card.forkCount), label: '本站 Fork' },
      { value: formatCardNumber(card.repo?.stars), label: '平台 Star' },
      { value: formatCardNumber(card.repo?.forks), label: '平台 Fork' },
    ],
    language: language ? truncateText(language, 16) : '',
    languageColor: LANGUAGE_COLORS[language] || colors.accent,
    siteLabel: truncateText(renderOgSiteLabel(base), 36),
    trend: buildOgTrendChart(trend, colors),
  })
}

function renderSvgPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
    font: { loadSystemFonts: true },
  })
  return Buffer.from(resvg.render().asPng())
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

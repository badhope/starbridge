import { Resvg } from '@resvg/resvg-js'
import type { Card, CardTrend } from '../types'
import {
  ownerOf,
  repoFullName,
  truncateText,
} from '../utils/public'
import { renderTemplate } from '../utils/templates'

export type CardTheme = 'dark' | 'light'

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

export const LANGUAGE_COLORS: Record<string, string> = {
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

export function parseCardTheme(raw: unknown): CardTheme {
  return raw === 'light' ? 'light' : 'dark'
}

export function formatCardNumber(value: unknown): string {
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

export function renderProjectCardNotFound(theme: CardTheme): string {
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

export function renderProjectCard(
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

export function renderProjectOgNotFound(theme: CardTheme, base: string): string {
  return renderTemplate('og_card', {
    notFound: true,
    colors: CARD_THEMES[theme],
    title: 'StarBridge 星桥 · 项目不在广场',
    description: '这个项目不在星桥广场，去星桥看看其他开源项目吧。',
    siteLabel: truncateText(renderOgSiteLabel(base), 34),
  })
}

export function renderProjectOgSvg(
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

export function renderSvgPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
    font: { loadSystemFonts: true },
  })
  return Buffer.from(resvg.render().asPng())
}


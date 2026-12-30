import type { Context } from 'koa'
import type { Card } from '../types'
import { repository } from '../stores'
import {
  parsePublicType,
  projectOgImageUrl,
  repoFullName,
  shareTarget,
  siteBase,
  truncateText,
} from '../utils/public'
import { readTemplateStyle, renderTemplate } from '../utils/templates'
import { createCspNonce } from '../utils/csp'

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

function renderSharePage(ctx: Context, card: Card, cspNonce: string): string {
  const base = siteBase(ctx)
  const fullName = repoFullName(card.title)
  const repoDesc = String(card.repo?.description || '').trim()
  const context = String(card.context || '').trim()
  const description = truncateText(
    context || repoDesc || '来星桥看看这个开源项目，顺手帮它点一颗星。',
    120,
  )
  const canonical = `${base}/s/${encodeURIComponent(card.id.toString())}${card.type === 'Gitee' ? '?type=Gitee' : ''}`
  const target = shareTarget(card)
  return renderTemplate('share_page', {
    title: `${fullName} · StarBridge 星桥`,
    description,
    canonical,
    image: projectOgImageUrl(base, card),
    fullName,
    target,
    redirectScript: JSON.stringify(target).replace(/</g, '\\u003c'),
    style: readTemplateStyle('share.css'),
    cspNonce,
  })
}

function renderNotFoundPage(cspNonce: string): string {
  return renderTemplate('share_not_found', {
    title: '项目走丢了 · StarBridge 星桥',
    description: '这个分享链接里的仓库不存在或已被删除，去星桥看看其他开源项目吧。',
    style: readTemplateStyle('share.css'),
    cspNonce,
  })
}

export class ShareController {
  async getSharePage(ctx: Context) {
    const cspNonce = createCspNonce(ctx)
    const cardId = parseCardId(ctx.params.id)
    const type = parsePublicType(ctx.query.type)
    const card = cardId ? await repository.getCardById(type, cardId) : undefined
    ctx.type = 'text/html; charset=utf-8'
    ctx.set('X-Content-Type-Options', 'nosniff')
    if (!card) {
      ctx.status = 404
      ctx.set('Cache-Control', 'no-store')
      ctx.body = renderNotFoundPage(cspNonce)
      return
    }
    ctx.status = 200
    ctx.set('Cache-Control', 'public, max-age=300')
    ctx.set('X-Robots-Tag', 'index, follow')
    ctx.body = renderSharePage(ctx, card, cspNonce)
  }
}

export default ShareController

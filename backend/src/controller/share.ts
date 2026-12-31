import type { Context } from 'koa'
import serializeJavascript from 'serialize-javascript'
import type { Card } from '../types'
import { repository } from '../stores'
import {
  parseCardId,
  parsePublicType,
  projectOgImageUrl,
  repoFullName,
  shareTarget,
  siteBase,
  truncateText,
} from '../utils/public'
import { readTemplateStyle, renderTemplate } from '../utils/templates'
import { createCspNonce } from '../utils/csp'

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
    // 复用现有 serialize-javascript 依赖，统一转义 </script>、/、U+2028/U+2029，避免手写替换遗漏
    redirectScript: serializeJavascript(target, { isJSON: true }),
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

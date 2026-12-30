import { randomBytes } from 'node:crypto'
import type { Context } from 'koa'

const IMG_SOURCES =
  "'self' data: blob: https://avatars.githubusercontent.com https://portrait.gitee.com"

/**
 * 全站内容安全策略：默认只允许同源资源；脚本必须同源或带本次页面 nonce，
 * 样式保留 'unsafe-inline' 以兼容 Element Plus 的运行时样式注入。
 */
export function buildCsp(scriptNonce?: string): string {
  const scriptSrc = scriptNonce
    ? `'self' 'nonce-${scriptNonce}'`
    : "'self'"
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${IMG_SOURCES}`,
    "font-src 'self' data:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
  ].join('; ')
}

/** 为本次服务端渲染生成一次性脚本 nonce，并交给响应头中间件写入 CSP。 */
export function createCspNonce(ctx: Context): string {
  const nonce = randomBytes(16).toString('base64')
  ctx.state.cspNonce = nonce
  return nonce
}

import type { Context, Next } from 'koa'
import { RateLimiterMemory } from 'rate-limiter-flexible'

interface RateLimitOptions {
  /** 桶名前缀，不同接口分开计数 */
  name: string
  /** 统计窗口（毫秒） */
  windowMs: number
  /** 窗口内允许的最大次数 */
  max: number
}

function clientKey(ctx: Context): string {
  const auth = ctx.state.auth as
    | { type?: string; user?: { id?: bigint | string | number } }
    | undefined
  if (auth?.user?.id !== undefined && auth.type) {
    return `user:${auth.type}:${String(auth.user.id)}`
  }
  return `ip:${ctx.ip || 'unknown'}`
}

/**
 * 进程内限流。单实例用户态部署足够轻量；
 * 登录用户按平台 + 用户 ID 计数，未登录请求按 IP 计数。
 * 底层使用 rate-limiter-flexible 的 RateLimiterMemory（窗口到期自动回收，避免 Map 常驻膨胀）。
 */
export function rateLimit(options: RateLimitOptions) {
  const { name, windowMs, max } = options
  const limiter = new RateLimiterMemory({
    keyPrefix: name,
    points: max,
    duration: Math.max(1, Math.ceil(windowMs / 1000)),
  })

  return async (ctx: Context, next: Next) => {
    try {
      const res = await limiter.consume(clientKey(ctx))
      ctx.set('X-RateLimit-Limit', String(max))
      ctx.set(
        'X-RateLimit-Remaining',
        String(Math.max(0, Math.floor(res.remainingPoints))),
      )
    } catch (rejected) {
      const res = rejected as { msBeforeNext?: number } | undefined
      if (typeof res?.msBeforeNext !== 'number') throw rejected
      // 限流命中时补记一笔响应头，方便客户端和排障脚本看到剩余等待时间。
      ctx.set('X-RateLimit-Limit', String(max))
      ctx.set('X-RateLimit-Remaining', '0')
      const retryAfter = Math.max(1, Math.ceil(res.msBeforeNext / 1000))
      ctx.set('Retry-After', String(retryAfter))
      ctx.status = 429
      ctx.body = {
        code: 'RATE_LIMITED',
        message: '操作有点频繁，歇一会儿再试。',
      }
      return
    }
    await next()
  }
}

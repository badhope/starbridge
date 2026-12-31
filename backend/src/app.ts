import cors from '@koa/cors'
import Koa from 'koa'
import koaBody from 'koa-body'
import http from 'http'
import serviceConfig from './config'
import { buildCsp } from './utils/csp'
import { AppError } from './errors'
import { authorization } from './middleware/authorization'
import { getAvatarMiddleware } from './routers/avatar'
import { getCardMiddleware } from './routers/card'
import { getOAuthMiddleware } from './routers/oauth'
import { getPublicMiddleware } from './routers/public'
import { getShareMiddleware } from './routers/share'
import { repository } from './stores'

declare global {
  interface BigInt {
    toJSON(): string
  }
}

// 让接口里的 bigint 字段在 JSON 中序列化为字符串（与原接口保持一致，避免精度丢失）
BigInt.prototype.toJSON = function (this: bigint) {
  return this.toString()
}

const app = new Koa()
app.proxy = true
app.keys = [serviceConfig.cookieSecret]

const HTTP_ERROR_RESPONSES: Record<number, { code: string; message: string }> = {
  400: { code: 'BAD_REQUEST', message: '请求格式不正确' },
  401: { code: 'UNAUTHORIZED', message: '请先登录' },
  403: { code: 'FORBIDDEN', message: '没有权限执行此操作' },
  404: { code: 'NOT_FOUND', message: '接口不存在' },
  405: { code: 'METHOD_NOT_ALLOWED', message: '请求方法不支持' },
  413: { code: 'PAYLOAD_TOO_LARGE', message: '请求内容过大' },
  415: { code: 'UNSUPPORTED_MEDIA_TYPE', message: '请求格式不支持' },
  429: { code: 'RATE_LIMITED', message: '请求过于频繁，请稍后再试' },
  502: { code: 'BAD_GATEWAY', message: '上游服务暂时不可用' },
  503: { code: 'SERVICE_UNAVAILABLE', message: '服务暂时不可用，请稍后再试' },
}
const CLIENT_ERROR_CODES = new Set(Object.values(HTTP_ERROR_RESPONSES).map((item) => item.code))

// 统一错误处理：业务错误返回 { code, message }，框架 HTTP 错误保留真实语义，未知错误不泄漏堆栈
app.use(async (ctx, next) => {
  try {
    await next()
  } catch (err) {
    if (err instanceof AppError) {
      ctx.status = err.status
      ctx.body = { code: err.code, message: err.message }
      return
    }
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? ((err as { status: number }).status >= 400
            ? (err as { status: number }).status
            : 500)
        : 500
    if (status >= 500) console.error('[error]', err)
    const known = HTTP_ERROR_RESPONSES[status]
    const clientError = known ?? { code: 'INTERNAL_ERROR', message: '服务器内部错误' }
    ctx.status = status
    ctx.body = {
      code: clientError.code,
      message:
        CLIENT_ERROR_CODES.has(clientError.code) || serviceConfig.isProduction
          ? clientError.message
          : String((err as Error)?.message ?? err),
    }
  }
})

// 仅在显式配置了跨域来源时启用 CORS；同域反代部署无需跨域
if (serviceConfig.corsOrigins.length > 0) {
  const allowedOrigins = new Set(serviceConfig.corsOrigins)
  app.use(
    cors({
      origin: (ctx) => {
        const origin = ctx.get('Origin')
        return allowedOrigins.has(origin) ? origin : ''
      },
      credentials: true,
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'Accept'],
      maxAge: 600,
    }),
  )
}

// 基础安全响应头（各公开页模板另有更细的缓存 / noindex 控制）
app.use(async (ctx, next) => {
  ctx.set('X-Content-Type-Options', 'nosniff')
  ctx.set('X-Frame-Options', 'DENY')
  ctx.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  ctx.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  )
  ctx.set('Content-Security-Policy', buildCsp())
  try {
    await next()
  } finally {
    const nonce =
      typeof ctx.state.cspNonce === 'string' ? ctx.state.cspNonce : ''
    if (nonce) ctx.set('Content-Security-Policy', buildCsp(nonce))
    if (ctx.secure) ctx.set('Strict-Transport-Security', 'max-age=31536000')
    // 接口与 OAuth 默认禁止共享缓存；显式设置过 Cache-Control 的公开路由保持原值
    if (
      !ctx.response.get('Cache-Control') &&
      (ctx.path.startsWith('/api/') || ctx.path.startsWith('/oauth/'))
    ) {
      ctx.set('Cache-Control', 'private, no-store')
    }
  }
})

const processStartedAt = Date.now()

// 健康检查：供 Docker / 负载均衡探活；HEALTH_DETAILS=1 时追加只读聚合信息（绝不返回内部错误）
app.use(async (ctx, next) => {
  if ((ctx.method === 'GET' || ctx.method === 'HEAD') && ctx.path === '/api/health') {
    ctx.set('Cache-Control', 'no-store')
    const pingStarted = Date.now()
    try {
      await repository.ping()
      const body: Record<string, unknown> = {
        status: 'ok',
        service: 'starbridge-backend',
      }
      if (serviceConfig.healthDetailsEnabled) {
        body.version = serviceConfig.buildVersion
        if (serviceConfig.buildCommit) body.commit = serviceConfig.buildCommit
        body.startedAt = new Date(processStartedAt).toISOString()
        body.uptimeSeconds = Math.floor((Date.now() - processStartedAt) / 1000)
        body.database = { ok: true, latencyMs: Date.now() - pingStarted }
      }
      ctx.body = body
    } catch (err) {
      console.error('[health] database ping failed', err)
      ctx.status = 503
      ctx.body = { status: 'degraded', service: 'starbridge-backend' }
    }
    return
  }
  await next()
})

app.use(authorization)
app.use(
  koaBody({
    jsonLimit: '1mb',
    formLimit: '1mb',
    textLimit: '1mb',
  }),
)
app.use(getOAuthMiddleware())
app.use(getShareMiddleware())
app.use(getPublicMiddleware())
app.use(getAvatarMiddleware())
app.use(getCardMiddleware())

// 未匹配到任何路由时统一返回 JSON 404
app.use(async (ctx) => {
  ctx.status = 404
  ctx.body = { code: 'NOT_FOUND', message: '接口不存在' }
})

const server = http.createServer(app.callback())

async function bootstrap() {
  try {
    await repository.ensureSchema()
  } catch (err) {
    console.error('[schema] ensure schema failed', err)
    process.exit(1)
  }
  server.listen(serviceConfig.apiPort, () => {
    console.log(
      `StarBridge backend listening on http://0.0.0.0:${serviceConfig.apiPort} (${serviceConfig.nodeEnv})`,
    )
  })
}

void bootstrap()

const shutdown = (signal: string) => {
  console.log(`[server] received ${signal}, shutting down...`)
  server.close(() => {
    repository
      .close()
      .catch((err) => console.error('[server] error closing db pool', err))
      .finally(() => process.exit(0))
  })
  // 兜底：10 秒内无法优雅退出就强制结束
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
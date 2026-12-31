import axios from 'axios'
import type { Context } from 'koa'
import { LRUCache } from 'lru-cache'
import { requestGithub } from '../services/platform_http'

const ALLOWED_AVATAR_HOSTS = new Set([
  'avatars.githubusercontent.com',
  'portrait.gitee.com',
])
const ALLOWED_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
])
const TTL_MS = 12 * 60 * 60 * 1000
const NEGATIVE_TTL_MS = 5 * 60 * 1000
const MAX_BYTES = 1_000_000
const MAX_CACHE_ENTRIES = 300

interface FetchedAvatar {
  body: Buffer
  contentType: string
}

// 有界 LRU + TTL：热门头像留在内存里，冷门头像自动淘汰，过期自动失效。
const cache = new LRUCache<string, FetchedAvatar>({
  max: MAX_CACHE_ENTRIES,
  ttl: TTL_MS,
})
// 上游 404/超时/非图片等失败结果短暂记住，避免坏头像把每次页面渲染都变回源请求。
const negativeCache = new LRUCache<string, true>({
  max: MAX_CACHE_ENTRIES * 2,
  ttl: NEGATIVE_TTL_MS,
})
const inflight = new Map<string, Promise<FetchedAvatar | null>>()

function parseAllowedAvatarUrl(raw: unknown): URL | null {
  if (typeof raw !== 'string') return null
  const value = raw.trim()
  if (!value || value.length > 600) return null
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null
  if (url.username || url.password) return null
  if (!ALLOWED_AVATAR_HOSTS.has(url.hostname)) return null
  if (url.port && url.port !== '443') return null
  return url
}

const AVATAR_HEADERS = {
  Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
  'User-Agent': 'StarBridge-Avatar-Proxy',
}

async function fetchAvatar(url: URL): Promise<FetchedAvatar | null> {
  try {
    const isGithub = url.hostname === 'avatars.githubusercontent.com'
    // GitHub 头像优先走现有香港中转（直连偶发超时），gitee 头像直连；不跟随重定向，限制单响应 1MB。
    const res = isGithub
      ? await requestGithub((client) =>
          client.get<ArrayBuffer>(url.toString(), {
            responseType: 'arraybuffer',
            headers: AVATAR_HEADERS,
            timeout: 6000,
            maxRedirects: 0,
            maxContentLength: MAX_BYTES,
            maxBodyLength: MAX_BYTES,
            validateStatus: (status) => status === 200,
          }),
        )
      : await axios.get<ArrayBuffer>(url.toString(), {
          responseType: 'arraybuffer',
          headers: AVATAR_HEADERS,
          proxy: false,
          timeout: 6000,
          maxRedirects: 0,
          maxContentLength: MAX_BYTES,
          maxBodyLength: MAX_BYTES,
          validateStatus: (status) => status === 200,
        })
    const rawType = String(res.headers['content-type'] || '')
      .split(';')[0]
      .trim()
      .toLowerCase()
    if (!ALLOWED_CONTENT_TYPES.has(rawType)) return null
    const buffer = Buffer.isBuffer(res.data) ? res.data : Buffer.from(res.data)
    if (!buffer.length || buffer.length > MAX_BYTES) return null
    return { body: buffer, contentType: rawType === 'image/jpg' ? 'image/jpeg' : rawType }
  } catch {
    return null
  }
}

async function getAvatarFromUpstream(url: URL, key: string): Promise<FetchedAvatar | null> {
  const existing = inflight.get(key)
  if (existing) return existing
  const task = fetchAvatar(url)
    .then((result) => {
      if (result) {
        cache.set(key, result)
        negativeCache.delete(key)
      } else {
        negativeCache.set(key, true)
      }
      return result
    })
    .finally(() => {
      inflight.delete(key)
    })
  inflight.set(key, task)
  return task
}

/**
 * 国内访问 GitHub 头像经常超时。这里只代理官方头像域名的 HTTPS 图片，
 * 不接收任意 URL，不跟随重定向，并做内存缓存与大小/类型校验。
 */
export class AvatarController {
  async getAvatar(ctx: Context) {
    const raw = ctx.query.src
    const url = parseAllowedAvatarUrl(raw)
    if (!url) {
      ctx.status = 400
      ctx.body = { code: 'INVALID_AVATAR_URL', message: '头像地址不在允许范围内。' }
      return
    }
    const key = url.toString()
    if (negativeCache.has(key)) {
      ctx.status = 404
      ctx.set('Cache-Control', 'no-store')
      ctx.body = { code: 'AVATAR_UNAVAILABLE', message: '头像暂时没能加载。' }
      return
    }
    const avatar = cache.get(key) || (await getAvatarFromUpstream(url, key))
    if (!avatar) {
      ctx.status = 404
      ctx.set('Cache-Control', 'no-store')
      ctx.body = { code: 'AVATAR_UNAVAILABLE', message: '头像暂时没能加载。' }
      return
    }
    ctx.status = 200
    ctx.type = avatar.contentType
    ctx.set('Cache-Control', 'public, max-age=86400, immutable')
    ctx.set('X-Content-Type-Options', 'nosniff')
    ctx.set('Cross-Origin-Resource-Policy', 'same-origin')
    ctx.body = avatar.body
  }
}

export default AvatarController

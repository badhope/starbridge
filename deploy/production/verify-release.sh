#!/usr/bin/env bash
# 发布后校验：
# 1) /api/health 基础状态与（启用 HEALTH_DETAILS=1 时的）版本；
# 2) 入口首页 / 首页 HTML / 带哈希静态资源的安全响应头与缓存策略；
# 3) 可选把完整校验结果追加到部署日志。不会输出任何密钥或内部错误。
set -euo pipefail

BASE_URL="${1:-https://starbridge.badhope.top}"
EXPECTED_VERSION="${2:-}"
RELEASE_LOG="${RELEASE_LOG:-}"

LINE="$(node --input-type=module - "$BASE_URL" "$EXPECTED_VERSION" <<'NODE'
const base = (process.argv[2] || 'https://starbridge.badhope.top').replace(/\/+$/, '')
const expected = process.argv[3] || ''

async function request(path, init = {}) {
  try {
    return await fetch(base + path, { signal: AbortSignal.timeout(15000), ...init })
  } catch (err) {
    throw new Error(`请求 ${path} 失败: ${err.message}`)
  }
}

function assertHeader(res, name, pattern, label) {
  const value = res.headers.get(name) || ''
  if (!pattern.test(value)) {
    throw new Error(`${label}响应头 ${name} 不符合预期: ${value || '(缺失)'}`)
  }
}

const healthRes = await request('/api/health')
if (!healthRes.ok) throw new Error(`/api/health 返回 HTTP ${healthRes.status}`)
let data
try {
  data = await healthRes.json()
} catch {
  throw new Error('health 响应不是合法 JSON')
}
if (data.status !== 'ok' || data.service !== 'starbridge-backend') {
  throw new Error(`health 状态异常: ${data.status || 'unknown'}`)
}
if (expected) {
  if (!data.version) throw new Error('服务未开启 HEALTH_DETAILS，无法核对版本')
  if (data.version !== expected) {
    throw new Error(`版本不一致: 期望 ${expected}, 实际 ${data.version}`)
  }
}

const rootRes = await request('/')
if (!rootRes.ok) throw new Error(`首页返回 HTTP ${rootRes.status}`)
assertHeader(rootRes, 'content-security-policy', /default-src 'self'/, '首页')
assertHeader(rootRes, 'x-content-type-options', /nosniff/i, '首页')
assertHeader(rootRes, 'x-frame-options', /^deny$/i, '首页')
assertHeader(rootRes, 'permissions-policy', /camera=\(\)/, '首页')
assertHeader(rootRes, 'cache-control', /no-cache/i, '首页')
const html = await rootRes.text()

const indexRes = await request('/index.html')
if (!indexRes.ok) throw new Error(`/index.html 返回 HTTP ${indexRes.status}`)
assertHeader(indexRes, 'cache-control', /no-cache/i, '/index.html')
assertHeader(indexRes, 'x-frame-options', /^deny$/i, '/index.html')

const assetMatch = html.match(/\/assets\/[A-Za-z0-9._-]+\.(?:js|css)/)
if (!assetMatch) throw new Error('首页 HTML 中未找到 /assets/ 构建资源')
const assetRes = await request(assetMatch[0], { method: 'HEAD' })
if (!assetRes.ok) throw new Error(`${assetMatch[0]} 返回 HTTP ${assetRes.status}`)
assertHeader(assetRes, 'cache-control', /public.*max-age=31536000.*immutable/i, '静态资源')
assertHeader(assetRes, 'x-content-type-options', /nosniff/i, '静态资源')

const info = [
  new Date().toISOString(),
  'release verified',
  `base=${base}`,
  `status=${data.status}`,
  data.version ? `version=${data.version}` : 'version=unreported',
  data.commit ? `commit=${data.commit}` : '',
  typeof data.uptimeSeconds === 'number' ? `uptime=${data.uptimeSeconds}s` : '',
  data.database && typeof data.database.latencyMs === 'number' ? `db=${data.database.latencyMs}ms` : '',
  'static=ok',
  'asset=immutable',
].filter(Boolean).join(' ')
console.log(info)
NODE
)"

if [[ -n "$RELEASE_LOG" ]]; then
  printf '%s\n' "$LINE" >> "$RELEASE_LOG"
fi
printf '%s\n' "$LINE"

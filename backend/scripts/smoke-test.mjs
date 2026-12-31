/**
 * StarBridge 后端冒烟测试（会清空数据库里的业务表，仅用于本地/测试库！）
 *
 * 用法：
 *   npm run build
 *   BASE_URL=http://127.0.0.1:3050 \
 *   POSTGRES_DATABASE_URL=postgresql://starbridge:starbridge@127.0.0.1:5432/starbridge \
 *   COOKIE_SECRET=test-secret-for-local-run \
 *   npm run test:smoke
 *
 * 测试覆盖：健康与安全响应头、纯互 Star / Fork、签名会话与越权防护、分组聚合与分页、收藏、通知聚合与已读、关注作者、回 Star 对等、举报治理、公开项目页 / 作者页 / 分享页 CSP nonce、搜索 / 徽章 / 数据卡 / OG 图、CORS 与限流。
 */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import pg from 'pg'

const require = createRequire(import.meta.url)
const Cookies = require('cookies')

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3050'
const DATABASE_URL = process.env.POSTGRES_DATABASE_URL
const SECRET = process.env.COOKIE_SECRET
if (!DATABASE_URL || !SECRET) {
  console.error('请设置 POSTGRES_DATABASE_URL 和 COOKIE_SECRET（与后端进程一致）')
  process.exit(1)
}

const pool = new pg.Pool({ connectionString: DATABASE_URL })
const repository = require('../dist/stores/index.js').repository

let passed = 0
function ok(name, extra = '') {
  passed += 1
  console.log(`  ✓ ${name}${extra ? ` (${extra})` : ''}`)
}

async function starCountOf(cardId) {
  const res = await pool.query(
    'SELECT COUNT(*)::int AS c FROM user_star WHERE card_id = $1',
    [String(cardId)],
  )
  return res.rows[0].c
}

function groupedCards(json) {
  return (json?.data || []).flatMap((group) => group.cards || [])
}

async function tableColumns(table) {
  const res = await pool.query(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = current_schema() AND table_name = $1`,
    [table],
  )
  return res.rows.map((row) => row.column_name)
}

function signedCookieHeader(cookiePairs) {
  let headers = []
  const res = {
    getHeader: () => headers,
    setHeader: (_name, value) => {
      headers = value
    },
  }
  const jar = new Cookies({ headers: {} }, res, {
    keys: [SECRET],
    secure: false,
  })
  for (const [name, value] of Object.entries(cookiePairs)) {
    jar.set(name, value, {
      signed: true,
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    })
  }
  return headers.map((item) => item.split(';')[0]).join('; ')
}

function sessionCookie(type, id, name, token) {
  const payload = JSON.stringify({
    t: type,
    id: String(id),
    n: name,
    a: `https://example.com/${name}.png`,
  })
  return signedCookieHeader({
    sb_session: encodeURIComponent(payload),
    sb_token: token ?? 'fake-token',
  })
}

async function api(method, path, options = {}) {
  const headers = { ...(options.headers || {}) }
  if (options.cookie) headers.Cookie = options.cookie
  let body
  if (options.body) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded'
    body = new URLSearchParams(options.body).toString()
  }
  const res = await fetch(`${BASE_URL}${path}`, { method, headers, body })
  const text = await res.text()
  let json
  try {
    json = text ? JSON.parse(text) : undefined
  } catch {
    json = undefined
  }
  return { status: res.status, json, text, headers: res.headers }
}

async function binary(path) {
  const res = await fetch(`${BASE_URL}${path}`)
  const buffer = Buffer.from(await res.arrayBuffer())
  return { status: res.status, headers: res.headers, buffer }
}

async function main() {
  console.log(`StarBridge smoke test -> ${BASE_URL}`)

  await pool.query('TRUNCATE card_report, user_notification_read, user_bookmark, user_follow, user_fork, user_star, cards, users RESTART IDENTITY')

  // ---------- 数据库结构 ----------
  const userColumns = await tableColumns('users')
  const cardColumns = await tableColumns('cards')
  assert.equal(userColumns.includes('price'), false)
  for (const field of ['star_price', 'star_num', 'expire_time']) {
    assert.equal(cardColumns.includes(field), false)
  }
  ok('数据库已移除星币、悬赏价格/次数与过期时间字段')
  assert.equal(cardColumns.includes('repo_meta'), true)
  const forkColumns = await tableColumns('user_fork')
  for (const field of ['type', 'user_id', 'card_id', 'author_id']) {
    assert.equal(forkColumns.includes(field), true)
  }
  const uniqueIndex = await pool.query(
    `SELECT 1 FROM pg_indexes
     WHERE schemaname = current_schema() AND indexname = 'uniq_cards_type_user_title_lower'`,
  )
  assert.equal(uniqueIndex.rowCount, 1)
  const followColumns = await tableColumns('user_follow')
  for (const field of ['type', 'follower_id', 'followee_id', 'created_at']) {
    assert.equal(followColumns.includes(field), true)
  }
  for (const indexName of [
    'idx_user_follow_followee',
    'idx_user_follow_follower_created',
    'idx_user_star_author_created',
    'idx_user_fork_author_created',
    'idx_user_star_type_card',
    'idx_user_fork_type_card',
    'idx_cards_type_created_at',
    'idx_cards_type_user_updated_at',
  ]) {
    const indexRes = await pool.query(
      `SELECT 1 FROM pg_indexes WHERE schemaname = current_schema() AND indexname = $1`,
      [indexName],
    )
    assert.equal(indexRes.rowCount, 1, `missing index ${indexName}`)
  }
  ok('数据库具备仓库元数据列、user_fork/user_follow 表、公开页/关注查询索引与重复仓库唯一索引')

  await pool.query(
    `INSERT INTO users (id, type, name, avatar, created_at, updated_at) VALUES
      (1001, 'GitHub', 'alice', 'https://example.com/alice.png', NOW(), NOW()),
      (1002, 'GitHub', 'bob', 'https://example.com/bob.png', NOW(), NOW()),
      (1003, 'GitHub', 'carol', 'https://example.com/carol.png', NOW(), NOW()),
      (1006, 'GitHub', 'eve', 'https://example.com/eve.png', NOW(), NOW()),
      (2001, 'Gitee', 'dave', 'https://example.com/dave.png', NOW(), NOW())`,
  )

  const alice = sessionCookie('GitHub', 1001, 'alice', 'alice-fake-token')
  const bob = sessionCookie('GitHub', 1002, 'bob', 'bob-fake-token')
  const carol = sessionCookie('GitHub', 1003, 'carol', 'carol-fake-token')
  const dave = sessionCookie('Gitee', 2001, 'dave', 'dave-fake-token')

  // ---------- 基础接口 ----------
  let res = await api('GET', '/api/health')
  assert.equal(res.status, 200)
  assert.equal(res.json.status, 'ok')
  assert.equal(res.json.service, 'starbridge-backend')
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(res.headers.get('x-frame-options'), 'DENY')
  assert.match(res.headers.get('permissions-policy') || '', /camera=\(\)/)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  if (process.env.HEALTH_DETAILS === '1') {
    assert.equal(res.json.version, process.env.APP_VERSION || '1.0.0')
    if (process.env.APP_COMMIT) assert.equal(res.json.commit, process.env.APP_COMMIT)
    assert.equal(typeof res.json.uptimeSeconds, 'number')
    assert.equal(typeof res.json.startedAt, 'string')
    assert.equal(res.json.database.ok, true)
    assert.equal(typeof res.json.database.latencyMs, 'number')
  }
  res = await api('HEAD', '/api/health')
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  ok('健康检查（含可配置只读聚合信息与安全响应头，GET/HEAD 均可探活）')

  res = await api('GET', '/api/card/grouped?type=GitHub')
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'private, no-store')
  assert.match(res.headers.get('permissions-policy') || '', /geolocation=\(\)/)
  assert.deepEqual(res.json, {
    count: 0,
    ownerCount: 0,
    page: 1,
    pageSize: 4,
    pageCount: 0,
    data: [],
  })
  ok('按作者分组的空列表（私有接口默认 no-store 安全响应头）')

  res = await api('GET', '/api/card/grouped?type=Invalid')
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'INVALID_TYPE')
  ok('type 参数校验')

  res = await api('GET', '/api/not-exist')
  assert.equal(res.status, 404)
  assert.equal(res.json.code, 'NOT_FOUND')
  ok('统一 JSON 404')

  {
    const badJson = await fetch(`${BASE_URL}/api/card/bookmark`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    })
    assert.equal(badJson.status, 400)
    const badJsonBody = await badJson.json()
    assert.equal(badJsonBody.code, 'BAD_REQUEST')
    assert.equal(badJsonBody.message, '请求格式不正确')
    assert.equal(badJson.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(badJson.headers.get('cache-control'), 'private, no-store')
    const tooLarge = await fetch(`${BASE_URL}/api/card`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: 'x'.repeat(1_100_000) }),
    })
    assert.equal(tooLarge.status, 413)
    const tooLargeBody = await tooLarge.json()
    assert.equal(tooLargeBody.code, 'PAYLOAD_TOO_LARGE')
    assert.equal(tooLargeBody.message, '请求内容过大')
    assert.equal(tooLarge.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(tooLarge.headers.get('cache-control'), 'private, no-store')
  }
  ok('非法 JSON 返回 400 BAD_REQUEST，超过 1mb 请求体返回 413 PAYLOAD_TOO_LARGE，且错误响应带安全头')

  // ---------- 鉴权与防伪造 ----------
  res = await api('GET', '/api/card/return-favorites')
  assert.equal(res.status, 401)
  assert.equal(res.json.code, 'UNAUTHENTICATED')
  ok('未登录访问 @me 返回 401')

  res = await api('GET', '/api/card/return-favorites', {
    cookie: 'githubId=1001; githubName=alice; githubAvatar=x',
  })
  assert.equal(res.status, 401)
  ok('明文 githubId Cookie 无法冒充登录')

  const rawSession = JSON.stringify({ t: 'GitHub', id: '1001', n: 'alice', a: '' })
  res = await api('GET', '/api/card/return-favorites', {
    cookie: `sb_session=${encodeURIComponent(rawSession)}`,
  })
  assert.equal(res.status, 401)
  ok('缺少签名的 sb_session 被拒绝')

  const forgedSession = encodeURIComponent(
    JSON.stringify({ t: 'GitHub', id: '1002', n: 'bob', a: '' }),
  )
  const tamperedCookie = alice.replace(
    /sb_session=[^;]+/,
    `sb_session=${forgedSession}`,
  )
  assert.notEqual(tamperedCookie, alice)
  res = await api('GET', '/api/card/return-favorites', {
    cookie: tamperedCookie,
  })
  assert.equal(res.status, 401)
  ok('用 alice 的合法签名搭配 bob 的会话内容会被拒绝')

  res = await api('GET', '/api/card/return-favorites', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(Array.isArray(res.json.data), true)
  ok('签名 Cookie 登录态有效')

  res = await api('GET', '/api/card/return-favorites?type=Gitee', { cookie: alice })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'TYPE_MISMATCH')
  ok('账号类型不一致被拒绝')

  res = await api('GET', '/api/card/return-favorites?type=Gitee', { cookie: dave })
  assert.equal(res.status, 200)
  assert.equal(Array.isArray(res.json.data), true)
  ok('Gitee 账号会话正常')

  for (const [platform, cookie] of [['github', alice], ['gitee', dave]]) {
    res = await api('POST', `/oauth/${platform}/logout`, { cookie })
    assert.equal(res.status, 200)
    assert.equal(res.json.ok, true)
    assert.match(res.headers.get('set-cookie') || '', /sb_session=;/)
  }
  ok('GitHub / Gitee 退出登录共用处理器并清空签名会话')

  // ---------- 免费发布卡片 ----------
  res = await api('POST', '/api/card', {
    cookie: alice,
    body: {
      type: 'GitHub',
      title: 'https://gitlab.com/foo/bar',
      context: 'x',
    },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'INVALID_REPO_URL')
  ok('拒绝非 GitHub 仓库链接')

  res = await api('POST', '/api/card', {
    cookie: alice,
    body: {
      type: 'GitHub',
      title: 'https://github.com/octocat/Hello-World',
      context: '想发布别人的仓库',
    },
  })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'REPO_NOT_OWNED')
  ok('不能发布他人名下的仓库')

  res = await api('POST', '/api/card', {
    cookie: alice,
    body: {
      type: 'GitHub',
      title: 'https://github.com/alice/Hello-World',
      context: '一起点亮这个项目',
    },
  })
  assert.equal(res.status, 201)
  const cardId = res.json.id
  assert.equal(res.json.starCount, 0)
  assert.equal(res.json.starred, false)
  assert.equal('userId' in res.json, false)
  for (const field of ['starPrice', 'starNum', 'expireTime']) {
    assert.equal(field in res.json, false)
  }
  ok('发布仓库成功：免费发布、无悬赏字段、响应不泄漏 userId', `cardId=${cardId}`)

  res = await api('POST', '/api/card', {
    cookie: alice,
    body: {
      type: 'GitHub',
      title: 'https://github.com/alice/Hello-World/',
      context: '重复发布同一个仓库',
    },
  })
  assert.equal(res.status, 409)
  assert.equal(res.json.code, 'REPO_ALREADY_PUBLISHED')
  ok('同一用户不能重复发布同一个仓库')

  res = await api('POST', '/api/card', {
    cookie: alice,
    body: {
      type: 'GitHub',
      title: 'https://github.com/Alice/hello-world',
      context: '大小写不同也算同一个仓库',
    },
  })
  assert.equal(res.status, 409)
  assert.equal(res.json.code, 'REPO_ALREADY_PUBLISHED')
  ok('同一用户不能重复发布同一个仓库（仓库名大小写不敏感）')

  res = await api('POST', '/api/card', {
    cookie: bob,
    body: {
      type: 'GitHub',
      title: 'https://github.com/bob/demo',
      context: '',
    },
  })
  assert.equal(res.status, 201)
  const bobCardId = res.json.id
  ok('任何登录用户都可免费发布第二个仓库', `cardId=${bobCardId}`)

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1', { cookie: bob })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 2)
  const aliceCardForBob = groupedCards(res.json).find((item) => item.id === cardId)
  assert.equal(aliceCardForBob.starred, false)
  assert.equal(aliceCardForBob.starCount, 0)
  assert.equal('userId' in aliceCardForBob, false)
  ok('列表返回全部仓库，bob 未帮点时 starred=false、starCount=0')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1', { cookie: bob })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 2)
  assert.equal(res.json.ownerCount, 2)
  assert.equal(res.json.page, 1)
  assert.equal(res.json.pageSize, 4)
  assert.equal(res.json.pageCount, 1)
  assert.equal(res.json.data.length, 2)
  const aliceGroupForBob = res.json.data.find((group) => group.owner.name === 'alice')
  const bobGroupForBob = res.json.data.find((group) => group.owner.name === 'bob')
  assert.ok(aliceGroupForBob && bobGroupForBob)
  assert.equal(aliceGroupForBob.owner.avatar, 'https://example.com/alice.png')
  assert.equal('userId' in aliceGroupForBob, false)
  assert.equal('userId' in aliceGroupForBob.owner, false)
  assert.equal('userId' in aliceGroupForBob.cards[0], false)
  assert.equal(aliceGroupForBob.isOwner, false)
  assert.equal(aliceGroupForBob.cards.length, 1)
  assert.equal(aliceGroupForBob.cards[0].starred, false)
  assert.equal(bobGroupForBob.isOwner, true)
  ok('按作者分组列表：不泄漏 userId，组内卡片带作者信息与 isOwner 标记')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1&q=ALICE', { cookie: bob })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 1)
  assert.equal(res.json.ownerCount, 1)
  assert.equal(res.json.data.length, 1)
  assert.equal(res.json.data[0].owner.name, 'alice')
  assert.equal(res.json.data[0].cards.length, 1)
  ok('按作者分组搜索：大小写不敏感匹配作者名，结果保持分组')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1&q=not-exists-keyword', { cookie: bob })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 0)
  assert.equal(res.json.ownerCount, 0)
  assert.equal(res.json.pageCount, 0)
  assert.deepEqual(res.json.data, [])
  ok('按作者分组搜索：无匹配时返回空分组列表')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1&sort=stars', { cookie: bob })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 2)
  assert.equal(res.json.ownerCount, 2)
  ok('按作者分组排序：sort=stars 正常返回')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1&sort=newest', { cookie: bob })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 2)
  assert.equal(res.json.ownerCount, 2)
  assert.equal(res.json.data[0].owner.name, 'bob')
  ok('按作者分组排序：sort=newest 把最新发布排在最前')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(
    res.json.data.find((group) => group.owner.name === 'alice').isOwner,
    true,
  )
  assert.equal(
    res.json.data.find((group) => group.owner.name === 'bob').isOwner,
    false,
  )
  ok('按作者分组列表：作者本人看到 isOwner=true')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1')
  assert.equal(res.status, 200)
  assert.equal(res.json.data.every((group) => group.isOwner === false), true)
  assert.equal(res.json.data.every((group) => group.cards.every((card) => card.starred === false)), true)
  ok('按作者分组列表：未登录访客可浏览且无帮点状态')

  res = await api('GET', '/api/card/@me?type=GitHub&start=0', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 1)
  assert.equal(res.json.data[0].id, cardId)
  ok('我的仓库只返回自己的卡片')

  // ---------- 越权与校验 ----------
  res = await api('POST', '/api/card', {
    cookie: bob,
    body: {
      cardId,
      type: 'GitHub',
      title: 'https://github.com/alice/Hello-World',
      context: 'hacked',
    },
  })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'NOT_CARD_OWNER')
  const hackedRow = (
    await pool.query('SELECT context FROM cards WHERE id = $1', [cardId])
  ).rows[0]
  assert.equal(hackedRow.context, '一起点亮这个项目')
  ok('bob 不能修改 alice 的卡片')

  res = await api('DELETE', `/api/card?type=GitHub&cardId=${cardId}`, {
    cookie: bob,
  })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'NOT_CARD_OWNER')
  ok('bob 不能删除 alice 的卡片')

  res = await api('POST', '/api/card/star', {
    cookie: alice,
    body: { type: 'GitHub', cardId },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'CANNOT_STAR_OWN_CARD')
  ok('不能给自己发布的仓库点 Star')

  res = await api('POST', '/api/card/fork', {
    cookie: alice,
    body: { type: 'GitHub', cardId },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'CANNOT_FORK_OWN_CARD')
  ok('不能 Fork 自己发布的仓库')

  // 假 token 请求 GitHub 失败，且失败前不能改动数据库
  res = await api('POST', '/api/card/star', {
    cookie: bob,
    body: { type: 'GitHub', cardId },
  })
  assert.equal(res.status, 502)
  assert.equal(res.json.code, 'STAR_FAILED')
  assert.equal(await starCountOf(cardId), 0)
  ok('外部 Star 失败时返回 502 且不记录帮点')

  // ---------- 帮点 Star 记录与人数（绕过外部 API，直接验证数据库层） ----------
  const updated = await repository.starCard('GitHub', 1002n, BigInt(cardId))
  assert.equal(updated.starCount, 1)
  assert.equal(await starCountOf(cardId), 1)
  ok('帮点成功：starCount 0 -> 1')

  await assert.rejects(
    () => repository.starCard('GitHub', 1002n, BigInt(cardId)),
    (err) => err.code === 'ALREADY_STARRED',
  )
  ok('同一用户重复帮点被拦截')

  await assert.rejects(
    () => repository.starCard('GitHub', 1001n, BigInt(cardId)),
    (err) => err.code === 'CANNOT_STAR_OWN_CARD',
  )
  ok('仓库层同样拒绝给自己点 Star')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1', { cookie: bob })
  const bobView = groupedCards(res.json).find((item) => item.id === cardId)
  assert.equal(bobView.starred, true)
  assert.equal(bobView.starCount, 1)
  ok('bob 的列表显示 starred=true、starCount=1')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1', { cookie: carol })
  const carolView = groupedCards(res.json).find((item) => item.id === cardId)
  assert.equal(carolView.starred, false)
  assert.equal(carolView.starCount, 1)
  ok('其他用户看到同一个 starCount，但 starred=false')

  const carolUpdated = await repository.starCard('GitHub', 1003n, BigInt(cardId))
  assert.equal(carolUpdated.starCount, 2)
  ok('多人可以帮点同一个仓库，不设悬赏次数上限')

  const race = await Promise.allSettled([
    repository.starCard('GitHub', 1006n, BigInt(cardId)),
    repository.starCard('GitHub', 1006n, BigInt(cardId)),
  ])
  assert.equal(race.filter((r) => r.status === 'fulfilled').length, 1)
  assert.equal(race.filter((r) => r.status === 'rejected').length, 1)
  assert.equal(await starCountOf(cardId), 3)
  ok('同一用户并发帮点同一仓库：只记录 1 次')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1', { cookie: bob })
  const aliceGroupAfterStar = res.json.data.find((group) => group.owner.name === 'alice')
  assert.equal(aliceGroupAfterStar.cards[0].starred, true)
  assert.equal(aliceGroupAfterStar.cards[0].starCount, 3)
  ok('按作者分组列表：组内卡片同步 starred 与 starCount')

  res = await api('GET', '/api/card/@me?type=GitHub&start=0', { cookie: alice })
  assert.equal(res.json.data[0].starCount, 3)
  ok('作者在「我的仓库」看到已收到 3 次帮点')

  // ---------- 仓库简介元数据与 Fork 状态 ----------
  await repository.saveRepoMeta(BigInt(cardId), 'GitHub', {
    description: '自动获取的仓库简介',
    language: 'TypeScript',
    stars: 21,
    forks: 1,
    topics: ['vue', 'koa'],
    homepage: 'https://example.com/demo',
    pushedAt: '2026-12-24T00:00:00.000Z',
    archived: false,
  })
  await pool.query(
    `INSERT INTO user_fork (type, user_id, card_id, card_title, author_id, created_at)
     VALUES ('GitHub', 1002, $1, 'alice/Hello-World', 1001, NOW())`,
    [String(cardId)],
  )
  res = await api('GET', '/api/card/grouped?type=GitHub&page=1', { cookie: bob })
  assert.equal(res.status, 200)
  const metaCard = res.json.data
    .find((group) => group.owner.name === 'alice')
    .cards.find((item) => item.id === cardId)
  assert.equal(metaCard.repo.description, '自动获取的仓库简介')
  assert.equal(metaCard.repo.language, 'TypeScript')
  assert.equal(metaCard.repo.stars, 21)
  assert.equal(metaCard.repo.forks, 1)
  assert.equal(metaCard.forkCount, 1)
  assert.equal(metaCard.forked, true)
  assert.equal('repoMetaAt' in metaCard, false)
  assert.equal('repoMetaFailed' in metaCard, false)
  assert.equal('userId' in metaCard, false)
  ok('列表返回自动获取的仓库简介、语言、Star/Fork 数据与个人 Fork 状态')

  await repository.saveRepoMeta(BigInt(cardId), 'GitHub', null)
  const failedMetaCard = await repository.getCardById('GitHub', BigInt(cardId))
  assert.equal(failedMetaCard.repo.description, '自动获取的仓库简介')
  assert.equal(failedMetaCard.repoMetaFailed, true)
  ok('元数据刷新失败时保留旧快照并标记 10 分钟后重试')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1', { cookie: carol })
  const carolMetaCard = res.json.data
    .find((group) => group.owner.name === 'alice')
    .cards.find((item) => item.id === cardId)
  assert.equal(carolMetaCard.forkCount, 1)
  assert.equal(carolMetaCard.forked, false)
  ok('其他用户看到相同的 Fork 计数，但 forked=false')

  res = await api('POST', '/api/card/fork', {
    cookie: bob,
    body: { type: 'GitHub', cardId },
  })
  assert.equal(res.status, 409)
  assert.equal(res.json.code, 'ALREADY_FORKED')
  ok('已经 Fork 过的仓库不能重复记录')

  // ---------- Fork 每日 / 间隔风控护栏 ----------
  {
    const recentFork = await repository.getForkQuota('GitHub', 1002n)
    assert.equal(recentFork.quota.limit, 10)
    assert.equal(recentFork.quota.used, 1)
    assert.equal(recentFork.quota.remaining, 9)
    assert.ok(recentFork.lastForkAt instanceof Date)

    const extra = await pool.query(
      `INSERT INTO cards (type, user_id, title, context, created_at, updated_at)
       VALUES
         ('GitHub', 1001, 'https://github.com/alice/Fork-Guard-Recent', '', NOW(), NOW()),
         ('GitHub', 1001, 'https://github.com/alice/Fork-Guard-Target', '', NOW(), NOW())
       RETURNING id`,
    )
    const recentCardId = extra.rows[0].id
    const targetCardId = extra.rows[1].id
    await pool.query(
      `INSERT INTO user_fork (type, user_id, card_id, card_title, author_id, created_at)
       VALUES ('GitHub', 1003, $1, 'alice/Fork-Guard-Recent', 1001, NOW())`,
      [String(recentCardId)],
    )
    res = await api('POST', '/api/card/fork', {
      cookie: carol,
      body: { type: 'GitHub', cardId: targetCardId },
    })
    assert.equal(res.status, 429)
    assert.equal(res.json.code, 'FORK_TOO_FAST')
    assert.ok(Number(res.headers.get('retry-after')) >= 1)

    await pool.query(
      `UPDATE user_fork SET created_at = NOW() - interval '1 hour'
       WHERE type = 'GitHub' AND user_id = 1003 AND card_id = $1`,
      [String(recentCardId)],
    )
    for (let i = 0; i < 9; i += 1) {
      await pool.query(
        `INSERT INTO user_fork (type, user_id, card_id, card_title, author_id, created_at)
         VALUES ('GitHub', 1003, $1, 'alice/fake-fork', 1001, NOW() - interval '2 hours')`,
        [String(9100 + i)],
      )
    }
    const quotaFull = await repository.getForkQuota('GitHub', 1003n)
    assert.equal(quotaFull.quota.used, 10)
    assert.equal(quotaFull.quota.remaining, 0)
    res = await api('POST', '/api/card/fork', {
      cookie: carol,
      body: { type: 'GitHub', cardId: targetCardId },
    })
    assert.equal(res.status, 429)
    assert.equal(res.json.code, 'FORK_DAILY_LIMIT')
    assert.ok(Number(res.headers.get('retry-after')) >= 1)

    await pool.query(
      `DELETE FROM user_fork WHERE type = 'GitHub' AND user_id = 1003 AND (card_id = $1 OR card_id >= 9100 AND card_id < 9110)`,
      [String(recentCardId)],
    )
    await pool.query(
      `DELETE FROM cards WHERE type = 'GitHub' AND id = ANY($1::bigint[])`,
      [[String(recentCardId), String(targetCardId)]],
    )
  }
  ok('Fork 具备每日 10 次与 3 秒间隔护栏，超限返回 FORK_DAILY_LIMIT / FORK_TOO_FAST 与 Retry-After')

  // ---------- 我的互助总览与记录 ----------
  res = await api('GET', '/api/card/@me?type=GitHub&start=0', { cookie: alice })
  assert.equal(res.status, 200)
  assert.deepEqual(res.json.summary, {
    cardCount: 1,
    receivedStars: 3,
    receivedForks: 1,
    givenStars: 0,
    givenForks: 0,
    platformStars: 21,
    platformForks: 1,
  })
  ok('我的仓库返回互助总览：发布数、收到帮点/Fork、平台星/Fork 与已帮记录')

  res = await api('GET', '/api/card/@me?type=GitHub&start=0', { cookie: bob })
  assert.equal(res.status, 200)
  assert.equal(res.json.summary.cardCount, 1)
  assert.equal(res.json.summary.givenStars, 1)
  assert.equal(res.json.summary.givenForks, 1)
  ok('已发布仓库的用户也能同时看到自己的仓库数与帮过的数量')

  res = await api('GET', '/api/card/activity?type=GitHub')
  assert.equal(res.status, 401)
  ok('未登录无法读取我的互助记录')

  res = await api('GET', '/api/card/activity?type=GitHub', { cookie: dave })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'TYPE_MISMATCH')
  ok('互助记录拒绝跨账号类型读取')

  res = await api('GET', '/api/card/activity?type=GitHub', { cookie: bob })
  assert.equal(res.status, 200)
  assert.equal(res.json.stars.length, 1)
  assert.equal(res.json.forks.length, 1)
  assert.equal(res.json.stars[0].cardId, cardId)
  assert.equal(res.json.stars[0].owner.name, 'alice')
  assert.equal(res.json.stars[0].starCount, 3)
  assert.equal(res.json.forks[0].cardId, cardId)
  assert.ok(res.json.stars[0].createdAt)
  assert.equal('userId' in res.json.stars[0], false)
  ok('我的互助记录返回帮过的 Star 与 Fork 的项目、作者、时间与当前计数')

  res = await api('GET', '/api/card/activity?type=GitHub', { cookie: alice })
  assert.equal(res.status, 200)
  assert.deepEqual(res.json, { stars: [], forks: [] })
  ok('还没帮过任何人时互助记录返回空列表')

  res = await api('GET', '/api/card/received?type=GitHub')
  assert.equal(res.status, 401)
  ok('未登录无法读取收到的帮助')

  res = await api('GET', '/api/card/received?type=GitHub', { cookie: dave })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'TYPE_MISMATCH')
  ok('收到的帮助拒绝跨账号类型读取')

  res = await api('GET', '/api/card/received?type=GitHub', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.stars.length, 3)
  assert.equal(res.json.forks.length, 1)
  assert.equal(res.json.stars.every((item) => item.cardId === cardId), true)
  assert.equal(res.json.stars.some((item) => item.actor.name === 'bob'), true)
  assert.equal(res.json.forks[0].actor.name, 'bob')
  assert.equal('userId' in res.json.stars[0], false)
  assert.equal('userId' in res.json.stars[0].actor, false)
  assert.ok(res.json.stars[0].createdAt)
  ok('收到的帮助返回谁帮点/Fork 了我的哪个仓库与时间，且不泄漏 userId')

  res = await api('GET', '/api/card/received?type=GitHub', { cookie: bob })
  assert.equal(res.status, 200)
  assert.deepEqual(res.json, { stars: [], forks: [] })
  ok('还没收到帮助时返回空列表')

  // ---------- 通知中心：类型筛选、未读计数、单条/全部已读 ----------
  res = await api('GET', '/api/card/notifications?type=GitHub')
  assert.equal(res.status, 401)
  ok('未登录无法读取通知中心')

  res = await api('GET', '/api/card/notifications?type=Gitee', { cookie: alice })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'TYPE_MISMATCH')
  ok('通知中心拒绝跨平台读取')

  res = await api('GET', '/api/card/notifications?type=GitHub', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.counts.all, 4)
  assert.equal(res.json.counts.star, 3)
  assert.equal(res.json.counts.fork, 1)
  assert.equal(res.json.counts.unread, 4)
  assert.equal(res.json.unreadCount, 4)
  assert.equal(res.json.data.length, 4)
  assert.equal(res.json.data.every((item) => /^(star|fork):\d+$/.test(item.eventKey)), true)
  assert.equal(res.json.data.some((item) => item.eventType === 'star'), true)
  assert.equal(res.json.data.some((item) => item.eventType === 'fork'), true)
  assert.equal(res.json.data.every((item) => item.read === false), true)
  assert.equal('userId' in res.json.data[0], false)
  assert.equal('userId' in res.json.data[0].actor, false)
  const firstStarNotice = res.json.data.find((item) => item.eventType === 'star')
  assert.ok(firstStarNotice.actor.name)
  ok('通知中心按 Star/Fork 汇总收到的帮助，返回未读计数且不泄漏 userId')

  res = await api('GET', '/api/card/notifications?type=GitHub&filter=star', {
    cookie: alice,
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 3)
  assert.equal(res.json.data.length, 3)
  assert.equal(res.json.data.every((item) => item.eventType === 'star'), true)
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=fork', {
    cookie: alice,
  })
  assert.equal(res.json.count, 1)
  assert.equal(res.json.data[0].eventType, 'fork')
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=unread', {
    cookie: alice,
  })
  assert.equal(res.json.count, 4)
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=bogus', {
    cookie: alice,
  })
  assert.equal(res.json.count, 4)
  ok('通知中心支持全部/未读/Star/Fork 筛选，非法筛选回退全部')

  // 按项目聚合视图：只读校验结构与计数守恒，不改变单条视图的返回结构。
  res = await api('GET', '/api/card/notifications?type=GitHub&group=card', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.grouped, true)
  assert.deepEqual(res.json.data, [])
  assert.equal(Array.isArray(res.json.groups), true)
  assert.ok(res.json.groups.length >= 1)
  assert.equal(res.json.count, res.json.groups.length)
  assert.equal(res.json.counts.all, 4)
  assert.equal(res.json.unreadCount, 4)
  assert.equal(
    res.json.groups.reduce((sum, group) => sum + group.totalCount, 0),
    4,
  )
  assert.equal(
    res.json.groups.reduce((sum, group) => sum + group.unreadCount, 0),
    4,
  )
  const groupedCardIds = new Set()
  for (const group of res.json.groups) {
    assert.equal(typeof group.cardId, 'string')
    assert.match(group.cardId, /^\d+$/)
    assert.equal(group.type, 'GitHub')
    assert.ok(group.title)
    assert.equal(typeof group.totalCount, 'number')
    assert.equal(typeof group.unreadCount, 'number')
    assert.equal(typeof group.actorCount, 'number')
    assert.ok(group.actorCount >= 1)
    assert.equal(Array.isArray(group.actors), true)
    assert.ok(group.actors.length >= 1 && group.actors.length <= 5)
    assert.equal('userId' in group.actors[0], false)
    assert.match(group.latestEventKey, /^(star|fork):\d+$/)
    assert.equal(group.latestEventType === 'star' || group.latestEventType === 'fork', true)
    assert.equal(group.read, false)
    assert.ok(!Number.isNaN(Date.parse(group.latestAt)))
    groupedCardIds.add(group.cardId)
  }
  assert.equal(groupedCardIds.size, res.json.groups.length)
  const firstGroupSnapshot = res.json.groups.find((group) => group.cardId === firstStarNotice.cardId)
  assert.ok(firstGroupSnapshot)
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=star&group=card', {
    cookie: alice,
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.grouped, true)
  assert.equal(res.json.groups.reduce((sum, group) => sum + group.totalCount, 0), 3)
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=unread&group=card', {
    cookie: alice,
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.groups.reduce((sum, group) => sum + group.totalCount, 0), 4)
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=bogus&group=card', {
    cookie: alice,
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.grouped, true)
  res = await api('GET', '/api/card/notifications?type=GitHub&group=bogus', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.grouped, undefined)
  assert.equal(res.json.data.length, 4)
  ok('通知中心按项目聚合只读返回卡片分组、去重参与人与最新动态，筛选与非法参数回退正常')

  res = await api('POST', '/api/card/notifications/read', {
    cookie: alice,
    body: { type: 'GitHub', eventKey: firstStarNotice.eventKey },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.ok, true)
  res = await api('GET', '/api/card/notifications?type=GitHub', { cookie: alice })
  assert.equal(res.json.counts.unread, 3)
  assert.equal(
    res.json.data.find((item) => item.eventKey === firstStarNotice.eventKey).read,
    true,
  )
  res = await api('GET', '/api/card/notifications?type=GitHub&group=card', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.unreadCount, 3)
  assert.equal(res.json.groups.reduce((sum, group) => sum + group.unreadCount, 0), 3)
  const afterSingleGroup = res.json.groups.find((group) => group.cardId === firstStarNotice.cardId)
  assert.ok(afterSingleGroup)
  assert.equal(afterSingleGroup.unreadCount, firstGroupSnapshot.totalCount - 1)
  ok('单条通知标为已读后未读数减少、已读状态持久，按项目聚合同步扣减未读')

  res = await api('POST', '/api/card/notifications/read', {
    cookie: alice,
    body: { type: 'GitHub', eventKey: 'star:99999999' },
  })
  assert.equal(res.status, 404)
  assert.equal(res.json.code, 'NOTIFICATION_NOT_FOUND')
  res = await api('POST', '/api/card/notifications/read', {
    cookie: alice,
    body: { type: 'GitHub', eventKey: 'bad' },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'INVALID_PARAM')
  res = await api('POST', '/api/card/notifications/read', {
    cookie: alice,
    body: { type: 'Gitee', eventKey: firstStarNotice.eventKey },
  })
  assert.equal(res.status, 403)
  res = await api('POST', '/api/card/notifications/read', {
    body: { type: 'GitHub', all: true },
  })
  assert.equal(res.status, 401)
  ok('通知已读校验归属、eventKey 格式与登录/平台权限')

  res = await api('POST', '/api/card/notifications/read', {
    cookie: alice,
    body: { type: 'GitHub', cardId: 'bad' },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'INVALID_PARAM')
  res = await api('POST', '/api/card/notifications/read', {
    cookie: alice,
    body: { type: 'GitHub', cardId: 99999999 },
  })
  assert.equal(res.status, 404)
  assert.equal(res.json.code, 'NOTIFICATION_NOT_FOUND')
  res = await api('POST', '/api/card/notifications/read', {
    cookie: alice,
    body: { type: 'Gitee', cardId: firstStarNotice.cardId },
  })
  assert.equal(res.status, 403)
  res = await api('POST', '/api/card/notifications/read', {
    cookie: alice,
    body: { type: 'GitHub', cardId: firstStarNotice.cardId },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.ok, true)
  assert.equal(res.json.cardId, String(firstStarNotice.cardId))
  const unreadAfterCard = 3 - (firstGroupSnapshot.totalCount - 1)
  res = await api('GET', '/api/card/notifications?type=GitHub&group=card', { cookie: alice })
  assert.equal(res.json.unreadCount, unreadAfterCard)
  const readGroup = res.json.groups.find((group) => group.cardId === firstStarNotice.cardId)
  assert.ok(readGroup)
  assert.equal(readGroup.unreadCount, 0)
  assert.equal(readGroup.read, true)
  assert.equal(
    res.json.groups.reduce((sum, group) => sum + group.unreadCount, 0),
    unreadAfterCard,
  )
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=unread&group=card', {
    cookie: alice,
  })
  assert.equal(res.json.groups.some((group) => group.cardId === firstStarNotice.cardId), false)
  ok('按项目标为已读校验 cardId、归属与登录权限，目标项目未读清零且不影响其他项目')

  res = await api('POST', '/api/card/notifications/read', {
    cookie: alice,
    body: { type: 'GitHub', all: true },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.all, true)
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=unread', {
    cookie: alice,
  })
  assert.equal(res.json.count, 0)
  assert.equal(res.json.unreadCount, 0)
  assert.deepEqual(res.json.data, [])
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=star', {
    cookie: alice,
  })
  assert.equal(res.json.data.every((item) => item.read === true), true)
  ok('全部标为已读后未读列表清空、各类型通知仍保留并标记已读')


  // ---------- 关注作者：幂等、自关注/跨平台拒绝、关注列表与作者统计 ----------
  res = await api('POST', '/api/card/follow', { body: { type: 'GitHub', name: 'bob' } })
  assert.equal(res.status, 401)
  res = await api('POST', '/api/card/follow', {
    cookie: alice,
    body: { type: 'Gitee', name: 'bob' },
  })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'TYPE_MISMATCH')
  res = await api('POST', '/api/card/follow', {
    cookie: alice,
    body: { type: 'GitHub', name: 'alice' },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'CANNOT_FOLLOW_SELF')
  res = await api('POST', '/api/card/follow', {
    cookie: alice,
    body: { type: 'GitHub', name: 'not-exist-author' },
  })
  assert.equal(res.status, 404)
  assert.equal(res.json.code, 'AUTHOR_NOT_FOUND')
  res = await api('POST', '/api/card/follow', {
    cookie: alice,
    body: { type: 'GitHub', name: 'bad name!' },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'INVALID_AUTHOR_NAME')
  res = await api('POST', '/api/card/follow', {
    cookie: alice,
    body: { type: 'GitHub', name: 'bob' },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.following, true)
  assert.equal(res.json.followerCount, 1)
  assert.equal(res.json.followingCount, 0)
  res = await api('POST', '/api/card/follow', {
    cookie: alice,
    body: { type: 'GitHub', name: 'bob' },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.following, true)
  assert.equal(res.json.followerCount, 1)
  ok('关注作者幂等，拒绝未登录、跨平台、自关注、不存在作者与非法昵称')

  res = await api('GET', '/api/card/follow-state?type=GitHub&name=bob')
  assert.equal(res.status, 200)
  assert.equal(res.json.following, false)
  assert.equal(res.json.followerCount, 1)
  assert.equal(res.json.followingCount, 0)
  assert.equal('id' in res.json, false)
  res = await api('GET', '/api/card/follow-state?type=GitHub&name=bob', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.following, true)
  assert.equal(res.json.followerCount, 1)
  assert.equal('userId' in res.json, false)
  res = await api('GET', '/api/card/follow-state?type=Gitee&name=bob')
  assert.equal(res.status, 404)
  ok('关注状态接口公开返回关注数、登录后返回 following，不泄漏用户 ID，跨平台查不到作者')

  res = await api('GET', '/api/card/following?type=GitHub')
  assert.equal(res.status, 401)
  res = await api('GET', '/api/card/following?type=GitHub', { cookie: dave })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'TYPE_MISMATCH')
  res = await api('GET', '/api/card/following?type=GitHub', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 1)
  assert.equal(res.json.data.length, 1)
  assert.equal(res.json.data[0].name, 'bob')
  assert.equal(res.json.data[0].cardCount, 1)
  assert.equal(res.json.data[0].followerCount, 1)
  assert.equal('id' in res.json.data[0], false)
  assert.equal('userId' in res.json.data[0], false)
  // 直接插入一条指向不存在用户的关注记录，列表应 join 现存作者后过滤掉。
  await pool.query(
    `INSERT INTO user_follow (type, follower_id, followee_id) VALUES ('GitHub', 1001, 9999)
     ON CONFLICT DO NOTHING`,
  )
  res = await api('GET', '/api/card/following?type=GitHub', { cookie: alice })
  assert.equal(res.json.count, 1)
  assert.equal(res.json.data.length, 1)
  ok('关注列表分页只返回仍有公开项目的作者，跨平台 403，不泄漏用户 ID')

  res = await api('GET', `/api/card/detail?type=GitHub&cardId=${bobCardId}`, { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.authorFollow.following, true)
  assert.equal(res.json.authorFollow.followerCount, 1)
  assert.equal('userId' in res.json.authorFollow, false)
  res = await api('GET', `/api/card/detail?type=GitHub&cardId=${bobCardId}`)
  assert.equal(res.status, 200)
  assert.equal(res.json.authorFollow.following, false)
  assert.equal(res.json.authorFollow.followerCount, 1)
  res = await api('GET', `/api/card/detail?type=GitHub&cardId=${bobCardId}`, { cookie: bob })
  assert.equal(res.status, 200)
  assert.equal(res.json.isOwner, true)
  assert.equal(res.json.authorFollow.following, false)
  ok('项目详情返回作者关注数、登录者 following 状态，作者本人不会被标成关注自己')

  res = await api('GET', '/api/card/@me?type=GitHub&start=0', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.followingCount, 1)
  assert.equal(res.json.followerCount, 0)
  ok('我的仓库总览返回关注数与粉丝数聚合')

  // ---------- 关注作者新项目通知（Batch 3） ----------
  await new Promise((resolve) => setTimeout(resolve, 20))
  res = await api('POST', '/api/card', {
    cookie: bob,
    body: {
      type: 'GitHub',
      title: 'https://github.com/bob/follow-project',
      context: '关注后发布的新项目',
    },
  })
  assert.equal(res.status, 201)
  const followCardId = res.json.id
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=project', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.counts.project, 1)
  assert.equal(res.json.count, 1)
  assert.equal(res.json.data.length, 1)
  assert.equal(res.json.data[0].eventKey, `project:${followCardId}`)
  assert.equal(res.json.data[0].eventType, 'project')
  assert.equal(res.json.data[0].actor.name, 'bob')
  assert.equal(res.json.data[0].read, false)
  assert.equal('userId' in res.json.data[0], false)
  assert.equal('userId' in res.json.data[0].actor, false)
  ok('关注作者后发布新项目会生成关注动态通知，不复制 Star/Fork 数据、不泄漏用户 ID')

  res = await api('POST', '/api/card/notifications/read', {
    cookie: alice,
    body: { type: 'GitHub', eventKey: `project:${followCardId}` },
  })
  assert.equal(res.status, 200)
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=unread', { cookie: alice })
  assert.equal(res.json.count, 0)
  res = await api('POST', '/api/card/notifications/read', {
    cookie: bob,
    body: { type: 'GitHub', eventKey: `project:${followCardId}` },
  })
  assert.equal(res.status, 404)
  ok('关注动态通知支持单条标为已读，非接收人无法操作')

  // ---------- 广场最近互助动态（Batch 3） ----------
  res = await api('GET', '/api/card/activity/recent?type=GitHub&limit=5')
  assert.equal(res.status, 200)
  assert.equal(Array.isArray(res.json.data), true)
  assert.equal(res.json.count, res.json.data.length)
  assert.ok(res.json.count > 0 && res.json.count <= 5)
  assert.match(res.headers.get('cache-control') || '', /max-age=30/)
  for (const item of res.json.data) {
    assert.ok(item.eventType === 'star' || item.eventType === 'fork')
    assert.equal(typeof item.title, 'string')
    assert.equal('userId' in item, false)
    assert.equal('userId' in item.actor, false)
  }
  res = await api('GET', '/api/card/activity/recent?type=Invalid')
  assert.equal(res.status, 400)
  ok('最近互助动态公开返回真实 Star/Fork 事件、限制条数、缓存 30 秒且不泄漏用户 ID')

  // 取消关注：幂等，关注动态与列表同步收起。
  res = await api('DELETE', '/api/card/follow?type=Gitee&name=bob', { cookie: alice })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'TYPE_MISMATCH')
  res = await api('DELETE', '/api/card/follow?type=GitHub&name=bob', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.following, false)
  assert.equal(res.json.followerCount, 0)
  res = await api('DELETE', '/api/card/follow?type=GitHub&name=bob', { cookie: alice })
  assert.equal(res.status, 200)
  res = await api('GET', '/api/card/following?type=GitHub', { cookie: alice })
  assert.equal(res.json.count, 0)
  res = await api('GET', '/api/card/notifications?type=GitHub&filter=project', { cookie: alice })
  assert.equal(res.json.count, 0)
  ok('取消关注幂等，关注列表与关注动态同步清理')

  res = await api('GET', '/api/card/@me?type=GitHub&start=0', { cookie: dave })
  assert.equal(res.status, 403)
  ok('Gitee 会话访问 GitHub 我的仓库被拒绝')

  // ---------- 修改仓库简介 ----------
  res = await api('POST', '/api/card', {
    cookie: alice,
    body: {
      cardId,
      type: 'GitHub',
      title: 'https://github.com/octocat/Another-Repo',
      context: '试图更换仓库地址',
    },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'REPO_URL_IMMUTABLE')
  const unchangedRow = (
    await pool.query('SELECT title, context FROM cards WHERE id = $1', [cardId])
  ).rows[0]
  assert.equal(unchangedRow.title, 'https://github.com/alice/Hello-World')
  assert.equal(unchangedRow.context, '一起点亮这个项目')
  ok('仓库地址发布后不可修改，已有帮点记录不受影响')

  res = await api('POST', '/api/card', {
    cookie: alice,
    body: {
      cardId,
      type: 'GitHub',
      title: 'https://github.com/alice/Hello-World',
      context: '更新后的描述',
    },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.context, '更新后的描述')
  assert.equal(res.json.starCount, 3)
  assert.equal('starPrice' in res.json, false)
  ok('修改仓库简介成功，已有帮点人数保留')

  // ---------- 删除仓库 ----------
  res = await api('DELETE', `/api/card?type=GitHub&cardId=${cardId}`, {
    cookie: alice,
  })
  assert.equal(res.status, 204)
  assert.equal(
    (await pool.query('SELECT COUNT(*)::int AS c FROM cards WHERE id = $1', [cardId]))
      .rows[0].c,
    0,
  )
  assert.equal(await starCountOf(cardId), 3)
  ok('删除卡片成功；历史互助记录保留，不因删除卡片丢失')

  res = await api('DELETE', `/api/card?type=GitHub&cardId=${cardId}`, {
    cookie: alice,
  })
  assert.equal(res.status, 404)
  assert.equal(res.json.code, 'CARD_NOT_FOUND')
  ok('删除不存在的卡片返回 404')

  // ---------- CORS ----------
  res = await api('GET', '/api/card/grouped?type=GitHub&page=1', {
    headers: { Origin: 'http://localhost:5173' },
  })
  assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173')
  assert.equal(res.headers.get('access-control-allow-credentials'), 'true')
  ok('允许配置的前端地址跨域并携带凭证')

  res = await api('GET', '/api/card/grouped?type=GitHub&page=1', {
    headers: { Origin: 'https://evil.example' },
  })
  assert.equal(res.headers.get('access-control-allow-origin'), null)
  ok('未配置的来源不返回 CORS 允许头')

  // ---------- 用户同步不再赠送货币 ----------
  const newcomer = await repository.upsertUser(
    'GitHub',
    1005n,
    'newbie',
    'https://example.com/newbie.png',
  )
  assert.equal(newcomer.name, 'newbie')
  assert.equal('price' in newcomer, false)
  const returningUser = await repository.upsertUser(
    'GitHub',
    1005n,
    'newbie-renamed',
    'https://example.com/newbie.png',
  )
  assert.equal(returningUser.name, 'newbie-renamed')
  ok('新用户首次同步与再次登录都正常，且不涉及启动货币')

  // ---------- 回 Star 提醒与次数对等 ----------
  await pool.query('TRUNCATE card_report, user_notification_read, user_bookmark, user_follow, user_fork, user_star, cards, users RESTART IDENTITY')
  await pool.query(
    `INSERT INTO users (id, type, name, avatar, created_at, updated_at) VALUES
      (1001, 'GitHub', 'alice', 'https://example.com/alice.png', NOW(), NOW()),
      (1002, 'GitHub', 'bob', 'https://example.com/bob.png', NOW(), NOW()),
      (1003, 'GitHub', 'carol', 'https://example.com/carol.png', NOW(), NOW())`,
  )
  await pool.query(
    `INSERT INTO cards
       (id, type, user_id, title, context, created_at, updated_at)
     VALUES
       (1, 'GitHub', 1001, 'https://github.com/octocat/alice-demo', '', NOW(), NOW()),
       (2, 'GitHub', 1002, 'https://github.com/octocat/bob-demo', '', NOW(), NOW()),
       (3, 'GitHub', 1003, 'https://github.com/octocat/carol-demo', '', NOW(), NOW()),
       (4, 'GitHub', 1001, 'https://github.com/octocat/alice-second', '', NOW(), NOW()),
       (5, 'GitHub', 1002, 'https://github.com/octocat/bob-second', '', NOW(), NOW())`,
  )
  await pool.query(
    `SELECT setval(pg_get_serial_sequence('cards', 'id'), (SELECT MAX(id) FROM cards))`,
  )
  await pool.query(
    `INSERT INTO user_star (type, user_id, card_id, card_title, author_id, created_at) VALUES
      ('GitHub', 1002, 1, 'alice-demo', 1001, NOW() - INTERVAL '2 minutes'),
      ('GitHub', 1003, 1, 'alice-demo', 1001, NOW() - INTERVAL '1 minute'),
      ('GitHub', 1002, 4, 'bob-second', 1001, NOW())`,
  )

  res = await api('GET', '/api/card/return-favorites?type=GitHub')
  assert.equal(res.status, 401)
  ok('未登录无法读取回 Star 提醒')

  res = await api('GET', '/api/card/return-favorites?type=Gitee', {
    cookie: alice,
  })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'TYPE_MISMATCH')
  ok('回 Star 提醒拒绝跨平台读取')

  res = await api('GET', '/api/card/return-favorites?type=GitHub', {
    cookie: alice,
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 2)
  assert.equal(res.json.pending, 2)
  assert.equal(res.json.data.length, 2)
  const bobReminder = res.json.data.find((item) => item.claimer.id === '1002')
  const carolReminder = res.json.data.find((item) => item.claimer.id === '1003')
  assert.equal(bobReminder.returned, false)
  assert.equal(bobReminder.claimCount, 2)
  assert.equal(bobReminder.returnedCount, 0)
  assert.equal(bobReminder.card.id, '5')
  assert.equal('starPrice' in bobReminder.card, false)
  assert.equal(carolReminder.returned, false)
  assert.equal(carolReminder.claimCount, 1)
  assert.equal(carolReminder.returnedCount, 0)
  assert.equal(carolReminder.card.id, '3')
  ok('回 Star 提醒返回帮过我的人、对方待帮点仓库与各自次数')

  await repository.starCard('GitHub', 1001n, 5n)
  res = await api('GET', '/api/card/return-favorites?type=GitHub', {
    cookie: alice,
  })
  assert.equal(res.json.pending, 2)
  const bobAfterOne = res.json.data.find((item) => item.claimer.id === '1002')
  assert.equal(bobAfterOne.returned, false)
  assert.equal(bobAfterOne.returnedCount, 1)
  assert.equal(bobAfterOne.card.id, '2')
  assert.equal(
    res.json.data.find((item) => item.claimer.id === '1003').returned,
    false,
  )
  ok('bob 帮过 2 次，alice 回 1 次后仍待回且指向 bob 的另一个仓库')

  await repository.starCard('GitHub', 1001n, 2n)
  res = await api('GET', '/api/card/return-favorites?type=GitHub', {
    cookie: alice,
  })
  assert.equal(res.json.pending, 1)
  const bobDone = res.json.data.find((item) => item.claimer.id === '1002')
  assert.equal(bobDone.returned, true)
  assert.equal(bobDone.returnedCount, 2)
  assert.equal(bobDone.card, null)
  ok('帮 2 次回 2 次后标记已回，不再展示可回按钮')

  await pool.query(
    `INSERT INTO users (id, type, name, avatar, created_at, updated_at)
     VALUES (1004, 'GitHub', 'dave', '', NOW(), NOW())`,
  )
  await pool.query(
    `INSERT INTO user_star (type, user_id, card_id, card_title, author_id, created_at)
     VALUES ('GitHub', 1004, 1, 'alice-demo', 1001, NOW())`,
  )
  res = await api('GET', '/api/card/return-favorites?type=GitHub', {
    cookie: alice,
  })
  assert.equal(res.json.count, 3)
  assert.equal(res.json.pending, 1)
  assert.equal(
    res.json.data.find((item) => item.claimer.id === '1004').card,
    null,
  )
  ok('对方还没发布仓库时只计入总数，不算可回 Star')

  await pool.query(
    `INSERT INTO cards (id, type, user_id, title, context, created_at, updated_at)
     VALUES (6, 'GitHub', 1004, 'https://github.com/octocat/dave-demo', '', NOW(), NOW())`,
  )
  res = await api('GET', '/api/card/return-favorites?type=GitHub', {
    cookie: alice,
  })
  assert.equal(res.json.pending, 2)
  const daveReminder = res.json.data.find((item) => item.claimer.id === '1004')
  assert.equal(daveReminder.card.id, '6')
  assert.equal(daveReminder.returned, false)
  ok('对方发布仓库后立刻变成可回 Star')

  await repository.starCard('GitHub', 1001n, 6n)
  res = await api('GET', '/api/card/return-favorites?type=GitHub', {
    cookie: alice,
  })
  assert.equal(res.json.pending, 1)
  assert.equal(
    res.json.data.find((item) => item.claimer.id === '1004').returned,
    true,
  )
  ok('回 Star 给新发布仓库的用户后，待回人数正确减少')

  await repository.starCard('GitHub', 1001n, 3n)
  res = await api('GET', '/api/card/return-favorites?type=GitHub', {
    cookie: alice,
  })
  assert.equal(res.json.pending, 0)
  assert.equal(
    res.json.data.every((item) => item.returned === true),
    true,
  )
  ok('alice 回完所有人后 pending=0，全部标记已回')

  res = await api('GET', '/api/card/detail?type=GitHub&cardId=2')
  assert.equal(res.status, 200)
  assert.equal(res.json.id, '2')
  assert.equal(res.json.title, 'https://github.com/octocat/bob-demo')
  assert.equal(res.json.starred, false)
  assert.equal(res.json.isOwner, false)
  assert.equal(typeof res.json.starCount, 'number')
  assert.equal('userId' in res.json, false)
  assert.equal(res.json.ownerCardCount, 1)
  assert.equal(res.json.ownerCards.length, 1)
  assert.equal(res.json.ownerCards[0].id, '5')
  assert.equal('userId' in res.json.ownerCards[0], false)
  assert.equal(res.json.starHelpers.length, 1)
  assert.equal(res.json.starHelpers[0].name, 'alice')
  assert.equal('userId' in res.json.starHelpers[0], false)
  assert.deepEqual(res.json.forkHelpers, [])
  ok('未登录也能读取分享的单卡详情，含帮点伙伴与同作者其他项目且不暴露 userId')

  res = await api('GET', '/api/card/detail?type=GitHub&cardId=1', {
    cookie: alice,
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.isOwner, true)
  assert.equal(res.json.starred, false)
  assert.equal(res.json.starHelpers.length, 3)
  assert.deepEqual(
    new Set(res.json.starHelpers.map((item) => item.name)),
    new Set(['bob', 'carol', 'dave']),
  )
  assert.equal(res.json.ownerCards.length, 1)
  assert.equal(res.json.ownerCards[0].id, '4')
  assert.equal(res.json.ownerCards[0].starCount, 1)
  ok('项目详情返回最近帮点伙伴和同作者其他项目')

  res = await api('GET', '/api/card/detail?type=GitHub&cardId=2', {
    cookie: alice,
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.isOwner, false)
  assert.equal(res.json.starred, true)
  assert.equal(res.json.bookmarked, false)
  assert.equal(res.json.starHelpers[0].name, 'alice')
  ok('分享详情正确返回登录者的帮点状态、作者身份与伙伴')

  // ---------- 项目收藏 / 稍后再看 ----------
  res = await api('GET', '/api/card/bookmarks?type=GitHub')
  assert.equal(res.status, 401)
  ok('未登录无法读取我的收藏')

  res = await api('POST', '/api/card/bookmark', {
    cookie: alice,
    body: { type: 'GitHub', cardId: 2 },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.bookmarked, true)
  assert.equal(res.json.count, 1)
  res = await api('POST', '/api/card/bookmark', {
    cookie: alice,
    body: { type: 'GitHub', cardId: 2 },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 1)
  ok('收藏项目幂等：重复收藏同一仓库不重复计数')

  res = await api('GET', '/api/card/bookmarks?type=GitHub', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 1)
  assert.equal(res.json.data.length, 1)
  assert.equal(res.json.data[0].id, '2')
  assert.equal(res.json.data[0].owner.name, 'bob')
  assert.equal(res.json.data[0].bookmarked, true)
  assert.equal('userId' in res.json.data[0], false)
  res = await api('GET', '/api/card/detail?type=GitHub&cardId=2', {
    cookie: alice,
  })
  assert.equal(res.json.bookmarked, true)
  res = await api('GET', '/api/card/@me?type=GitHub&start=0', { cookie: alice })
  assert.equal(res.json.bookmarkCount, 1)
  ok('收藏列表只返回现存仓库、带作者与收藏状态，详情与总览数量同步')

  res = await api('DELETE', '/api/card/bookmark?type=GitHub&cardId=2', {
    cookie: alice,
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.bookmarked, false)
  assert.equal(res.json.count, 0)
  res = await api('GET', '/api/card/bookmarks?type=GitHub', { cookie: alice })
  assert.equal(res.json.count, 0)
  res = await api('GET', '/api/card/detail?type=GitHub&cardId=2', {
    cookie: alice,
  })
  assert.equal(res.json.bookmarked, false)
  ok('取消收藏后列表、详情与总览数量同步归零')

  res = await api('POST', '/api/card/bookmark', {
    cookie: alice,
    body: { type: 'GitHub', cardId: 99999 },
  })
  assert.equal(res.status, 404)
  assert.equal(res.json.code, 'CARD_NOT_FOUND')
  res = await api('POST', '/api/card/bookmark', {
    cookie: alice,
    body: { type: 'Gitee', cardId: 2 },
  })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'TYPE_MISMATCH')
  ok('收藏校验卡片存在性与跨平台权限')

  await pool.query(
    `INSERT INTO cards (id, type, user_id, title, context, repo_meta_at, repo_meta_failed, created_at, updated_at)
     SELECT 100 + g, 'GitHub', 1002, 'https://github.com/octocat/bob-extra-' || g, '',
            NOW(), TRUE, NOW(), NOW()
     FROM generate_series(1, 13) AS g`,
  )
  res = await api('GET', '/api/card/detail?type=GitHub&cardId=2')
  assert.equal(res.status, 200)
  assert.equal(res.json.ownerCardCount, 14)
  assert.equal(res.json.ownerCards.length, 12)
  await pool.query(
    `DELETE FROM cards WHERE user_id = 1002 AND title LIKE 'https://github.com/octocat/bob-extra-%'`,
  )
  ok('项目详情返回作者项目真实总数，展示列表仍限制最近 12 个')

  res = await api('GET', '/api/card/detail?type=GitHub&cardId=abc')
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'INVALID_PARAM')
  res = await api('GET', '/api/card/detail?type=GitHub&cardId=99999')
  assert.equal(res.status, 404)
  assert.equal(res.json.code, 'CARD_NOT_FOUND')
  ok('分享详情拒绝非法 cardId 并为失效分享返回明确 404')

  // ---------- 分享预览页 / 头像代理 / 限流 ----------
  res = await api('GET', '/s/2')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type') || '', /text\/html/)
  assert.match(res.text, /<meta property="og:title" content="octocat\/bob-demo · StarBridge 星桥">/)
  assert.match(res.text, /<meta name="description" content="[^"]+">/)
  assert.match(res.text, /<link rel="canonical" href="[^"]+\/s\/2">/)
  assert.match(res.text, /<meta property="og:image" content="[^"]+\/card\/2\/og\.png">/)
  assert.match(res.text, /<meta property="og:image:width" content="1200">/)
  assert.match(res.text, /<meta property="og:image:height" content="630">/)
  {
    const redirectMatch = res.text.match(/window\.location\.replace\(("(?:[^"\\]|\\.)*")\)/)
    assert.ok(redirectMatch, 'share page should contain redirect script')
    assert.equal(JSON.parse(redirectMatch[1]), '/#/?card=2')
  }
  {
    const csp = res.headers.get('content-security-policy') || ''
    assert.match(csp, /default-src 'self'/)
    assert.match(csp, /object-src 'none'/)
    assert.match(csp, /frame-ancestors 'none'/)
    const nonceMatch = res.text.match(/<script nonce="([^"]+)">window\.location\.replace/)
    assert.ok(nonceMatch, 'share page inline redirect script should carry a nonce')
    assert.ok(csp.includes(`'nonce-${nonceMatch[1]}'`), 'CSP nonce should match share script')
  }
  ok('分享页 /s/:id 输出项目级标题、简介、封面与 OG 元信息，并跳回站内项目页，内联跳转脚本带 CSP nonce')

  await pool.query('UPDATE cards SET context = $1 WHERE id = 2', [
    '<script>alert("x")</script> & "quoted"',
  ])
  res = await api('GET', '/s/2')
  assert.equal(res.text.includes('<script>alert("x")</script>'), false)
  assert.match(
    res.text,
    /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt; &amp; &quot;quoted&quot;/,
  )
  await pool.query('UPDATE cards SET context = $1 WHERE id = 2', [''])
  ok('分享页对推荐语做 HTML 转义，避免脚本注入')

  res = await api('GET', '/s/99999')
  assert.equal(res.status, 404)
  assert.match(res.text, /这个项目不在这里了/)
  res = await api('GET', '/s/abc')
  assert.equal(res.status, 404)
  ok('失效或非法分享地址返回 404 预览页而不跳转')

  // ---------- 公开抓取入口：robots / sitemap / 项目页 / 徽章 ----------
  res = await api('GET', '/robots.txt')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type') || '', /text\/plain/)
  assert.match(res.text, /User-agent: \*/)
  assert.match(res.text, /Allow: \//)
  assert.match(res.text, /Disallow: \/api\//)
  assert.match(res.text, /Sitemap: http:\/\/127\.0\.0\.1:3050\/sitemap\.xml/)
  ok('robots.txt 明确允许抓取公开页、屏蔽接口并指向 sitemap')

  res = await api('GET', '/sitemap.xml')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type') || '', /application\/xml/)
  assert.match(res.text, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/)
  assert.match(res.text, /<loc>http:\/\/127\.0\.0\.1:3050\/<\/loc>/)
  assert.match(res.text, /<loc>http:\/\/127\.0\.0\.1:3050\/p\/octocat\/bob-demo<\/loc>/)
  assert.match(res.text, /<loc>http:\/\/127\.0\.0\.1:3050\/u\/bob<\/loc>/)
  assert.match(res.text, /<loc>http:\/\/127\.0\.0\.1:3050\/u\/alice<\/loc>/)
  assert.match(res.text, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/)
  ok('sitemap.xml 动态列出首页、所有项目与作者公开页')

  res = await api('GET', '/p/octocat/bob-demo')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type') || '', /text\/html/)
  assert.match(res.headers.get('x-robots-tag') || '', /index, follow/)
  assert.match(res.text, /<title>octocat\/bob-demo · StarBridge 星桥<\/title>/)
  assert.match(res.text, /<meta property="og:title" content="octocat\/bob-demo · StarBridge 星桥">/)
  assert.match(res.text, /<link rel="canonical" href="http:\/\/127\.0\.0\.1:3050\/p\/octocat\/bob-demo">/)
  {
    const csp = res.headers.get('content-security-policy') || ''
    assert.match(csp, /default-src 'self'/)
    assert.match(csp, /script-src 'self' 'nonce-[^']+'/)
    const ldNonce = res.text.match(/<script type="application\/ld\+json" nonce="([^"]+)">/)
    assert.ok(ldNonce, 'project JSON-LD should carry a nonce')
    assert.ok(csp.includes(`'nonce-${ldNonce[1]}'`), 'CSP nonce should match JSON-LD')
  }
  const ldMatch = res.text.match(
    /<script type="application\/ld\+json" nonce="[^"]+">([\s\S]*?)<\/script>/,
  )
  assert.ok(ldMatch)
  const ld = JSON.parse(ldMatch[1])
  assert.equal(ld['@type'], 'SoftwareSourceCode')
  assert.equal(ld.name, 'octocat/bob-demo')
  assert.equal(ld.codeRepository, 'https://github.com/octocat/bob-demo')
  assert.match(res.text, /href="\/#\/\?card=2"/)
  assert.match(res.text, /bob 的其他项目/)
  assert.match(res.text, /href="\/p\/octocat\/bob-second"/)
  assert.match(res.text, /src="http:\/\/127\.0\.0\.1:3050\/badge\/2\.svg"/)
  assert.match(res.text, /src="http:\/\/127\.0\.0\.1:3050\/card\/2\.svg"/)
  assert.match(res.text, /<meta property="og:image" content="http:\/\/127\.0\.0\.1:3050\/card\/2\/og\.png">/)
  assert.match(res.text, /<link rel="alternate" type="application\/atom\+xml"[^>]*href="\/feed\.xml">/)
  assert.match(res.text, /href="http:\/\/127\.0\.0\.1:3050\/u\/bob"/)
  assert.match(res.text, /找 good first issue/)
  assert.match(res.text, /github\.com\/octocat\/bob-demo\/issues\/new/)
  assert.match(res.text, /github\.com\/octocat\/bob-demo\/pulls/)
  ok('/p/:owner/:repo 服务端直出项目标题、简介、OG、JSON-LD、同作者项目、贡献入口与帮点入口')

  // ---------- 公开作者主页 /u/:name ----------
  res = await api('GET', '/u/bob')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type') || '', /text\/html/)
  assert.match(res.headers.get('x-robots-tag') || '', /index, follow/)
  assert.match(res.text, /<title>bob 的项目档案 · StarBridge 星桥<\/title>/)
  assert.match(res.text, /<link rel="canonical" href="http:\/\/127\.0\.0\.1:3050\/u\/bob">/)
  assert.match(res.text, /<meta property="og:title" content="bob 的项目档案 · StarBridge 星桥">/)
  assert.match(res.text, /bob 的公开项目/)
  assert.match(res.text, /href="\/p\/octocat\/bob-demo"/)
  assert.match(res.text, /href="\/p\/octocat\/bob-second"/)
  assert.match(res.text, /收到本站帮点/)
  assert.match(res.text, /type="application\/atom\+xml"/)
  {
    const csp = res.headers.get('content-security-policy') || ''
    assert.match(csp, /default-src 'self'/)
    const inlineNonce = res.text.match(/<script nonce="([^"]+)">\s*\(function \(\) \{/)
    assert.ok(inlineNonce, 'author follow script should carry a nonce')
    assert.ok(csp.includes(`'nonce-${inlineNonce[1]}'`), 'CSP nonce should match author script')
  }
  const authorLdMatch = res.text.match(
    /<script type="application\/ld\+json" nonce="[^"]+">([\s\S]*?)<\/script>/,
  )
  assert.ok(authorLdMatch)
  const authorLd = JSON.parse(authorLdMatch[1])
  assert.equal(authorLd['@type'], 'ProfilePage')
  assert.equal(authorLd.mainEntity['@type'], 'Person')
  assert.equal(authorLd.mainEntity.name, 'bob')
  assert.equal(authorLd.itemListElement.length, 2)
  res = await api('GET', '/u/BOB')
  assert.equal(res.status, 200)
  assert.match(res.text, /<link rel="canonical" href="http:\/\/127\.0\.0\.1:3050\/u\/bob">/)
  ok('公开作者主页 /u/:name 输出作者项目、统计、canonical、OG 与 JSON-LD')

  res = await api('GET', '/u/not-exist-author')
  assert.equal(res.status, 404)
  assert.match(res.headers.get('x-robots-tag') || '', /noindex, follow/)
  assert.match(res.text, /这个作者还没有公开项目/)
  res = await api('GET', '/u/bad_name!')
  assert.equal(res.status, 404)
  assert.match(res.text, /这个作者不在星桥广场/)
  res = await api('GET', '/u/bob?type=Gitee')
  assert.equal(res.status, 404)
  ok('作者主页对不存在、非法昵称与跨平台查询返回 404 品牌页')

  // ---------- 公开 Atom 订阅源 /feed.xml ----------
  await pool.query('UPDATE cards SET context = $1 WHERE id = 2', ['<feed-test> & "星桥"'])
  res = await api('GET', '/feed.xml')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type') || '', /application\/atom\+xml/)
  assert.match(res.headers.get('cache-control') || '', /max-age=300/)
  assert.match(res.text, /<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom" xml:lang="zh-CN">/)
  assert.match(res.text, /<link href="http:\/\/127\.0\.0\.1:3050\/feed\.xml" rel="self" type="application\/atom\+xml"\/>/)
  assert.match(res.text, /<entry>/)
  assert.match(res.text, /<title>octocat\/bob-demo<\/title>/)
  assert.match(res.text, /<link href="http:\/\/127\.0\.0\.1:3050\/p\/octocat\/bob-demo" rel="alternate" type="text\/html"\/>/)
  assert.match(res.text, /<summary type="text">&lt;feed-test&gt; &amp; &quot;星桥&quot;<\/summary>/)
  assert.equal(res.text.includes('<feed-test>'), false)
  assert.ok((res.text.match(/<entry>/g) || []).length >= 3)
  await pool.query('UPDATE cards SET context = $1 WHERE id = 2', [''])
  ok('公开 Atom 订阅源 /feed.xml 输出最新项目、缓存 300 秒并正确转义摘要')

  res = await api('GET', '/p/octocat/not-in-plaza')
  assert.equal(res.status, 404)
  assert.match(res.headers.get('x-robots-tag') || '', /noindex, follow/)
  assert.match(res.text, /这个项目不在星桥广场/)
  res = await api('GET', '/p/octocat/bad_repo!')
  assert.equal(res.status, 404)
  ok('未收录或非法的项目公开页返回 404 品牌页而不是首页 HTML')

  res = await api('GET', '/badge/2.svg')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type') || '', /image\/svg\+xml/)
  assert.match(res.headers.get('cache-control') || '', /max-age=120/)
  assert.match(res.headers.get('x-robots-tag') || '', /noindex/)
  assert.match(res.text, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  assert.match(res.text, /本站帮点 1 · 来递项目/)
  assert.match(res.text, /octocat\/bob-demo · 本站帮点 1/)
  ok('动态徽章 /badge/:id.svg 输出带本站帮点数的 SVG 且可短时缓存')

  res = await api('GET', '/badge/99999.svg')
  assert.equal(res.status, 404)
  assert.match(res.headers.get('content-type') || '', /image\/svg\+xml/)
  assert.match(res.text, /项目不在广场/)
  ok('不存在的徽章返回 404 占位 SVG')

  res = await api('GET', '/card/2.svg')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type') || '', /image\/svg\+xml/)
  assert.match(res.headers.get('cache-control') || '', /max-age=120/)
  assert.match(res.headers.get('x-robots-tag') || '', /noindex/)
  assert.match(res.text, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="420" height="236"/)
  assert.match(res.text, /octocat\/bob-demo/)
  assert.match(res.text, /本站帮点/)
  assert.match(res.text, /平台 Star/)
  assert.match(res.text, /近 14 天站内新增/)
  assert.match(res.text, /polyline/)
  res = await api('GET', '/card/2.svg?theme=light')
  assert.equal(res.status, 200)
  assert.match(res.text, /#fffaf0/)
  res = await api('GET', '/card/99999.svg')
  assert.equal(res.status, 404)
  assert.match(res.headers.get('content-type') || '', /image\/svg\+xml/)
  assert.match(res.text, /项目不在广场/)
  ok('README 项目数据卡 /card/:id.svg 输出品牌 SVG、支持亮色主题与 404 占位')

  let og = await binary('/card/2/og.png')
  assert.equal(og.status, 200)
  assert.match(og.headers.get('content-type') || '', /image\/png/)
  assert.match(og.headers.get('cache-control') || '', /max-age=300/)
  assert.match(og.headers.get('x-robots-tag') || '', /noindex/)
  assert.equal(og.buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(og.buffer.readUInt32BE(16), 1200)
  assert.equal(og.buffer.readUInt32BE(20), 630)
  assert.ok(og.buffer.length > 20000)
  og = await binary('/card/2/og.png?theme=light')
  assert.equal(og.status, 200)
  assert.equal(og.buffer.readUInt32BE(16), 1200)
  assert.equal(og.buffer.readUInt32BE(20), 630)
  og = await binary('/card/99999/og.png')
  assert.equal(og.status, 404)
  assert.match(og.headers.get('content-type') || '', /image\/png/)
  assert.match(og.headers.get('cache-control') || '', /max-age=60/)
  assert.equal(og.buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(og.buffer.readUInt32BE(16), 1200)
  assert.equal(og.buffer.readUInt32BE(20), 630)
  ok('动态 OG 分享图 /card/:id/og.png 输出 1200×630 PNG，支持亮色主题与 404 占位')

  // ---------- 删除仓库后的历史 Star 不计入回赞次数 ----------
  await repository.deleteCard('GitHub', 1002n, 5n)
  res = await api('GET', '/api/card/return-favorites?type=GitHub', {
    cookie: alice,
  })
  assert.equal(res.status, 200)
  const bobAfterDelete = res.json.data.find((item) => item.claimer.id === '1002')
  assert.equal(bobAfterDelete.returnedCount, 1)
  assert.equal(bobAfterDelete.returned, false)
  assert.equal(bobAfterDelete.card, null)
  assert.equal(res.json.pending, 0)
  ok('已删除仓库上的历史 Star 不再计入回赞次数，也不会误导已回状态')

  res = await api('GET', '/api/avatar?src=' + encodeURIComponent('https://evil.example/a.png'))
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'INVALID_AVATAR_URL')
  res = await api('GET', '/api/avatar?src=' + encodeURIComponent('http://avatars.githubusercontent.com/u/1'))
  assert.equal(res.status, 400)
  ok('头像代理只接受官方域名的 HTTPS 地址')

  for (let i = 0; i < 5; i += 1) {
    res = await api('POST', '/api/card/star', {
      headers: { 'X-Forwarded-For': '203.0.113.77' },
      body: { type: 'GitHub', cardId: '2' },
    })
    assert.equal(res.status, 401)
  }
  res = await api('POST', '/api/card/star', {
    headers: { 'X-Forwarded-For': '203.0.113.77' },
    body: { type: 'GitHub', cardId: '2' },
  })
  assert.equal(res.status, 429)
  assert.equal(res.json.code, 'RATE_LIMITED')
  assert.equal(res.headers.get('retry-after') !== null, true)
  ok('写接口超过频率阈值后返回 429 与 Retry-After')

  // ---------- 数据卡近 14 天真实趋势 + 举报与管理员治理 ----------
  // 前面手工插入了固定 ID 的卡片，这里把 cards 主键序列同步到当前最大值，避免后续发布撞主键。
  await pool.query(
    `SELECT setval(pg_get_serial_sequence('cards', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM cards), 1))`,
  )
  await pool.query(
    `INSERT INTO users (id, type, name, avatar, created_at, updated_at)
     VALUES (1007, 'GitHub', 'badhope', 'https://example.com/admin.png', NOW(), NOW())
     ON CONFLICT (type, id) DO NOTHING`,
  )
  const admin = sessionCookie('GitHub', 1007, 'badhope', 'admin-fake-token')

  res = await api('GET', '/api/card/account')
  assert.equal(res.status, 401)
  res = await api('GET', '/api/card/account', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.isAdmin, false)
  assert.equal(res.json.name, 'alice')
  res = await api('GET', '/api/card/account', { cookie: admin })
  assert.equal(res.status, 200)
  assert.equal(res.json.isAdmin, true)
  assert.equal(res.json.name, 'badhope')
  assert.equal('id' in res.json, false)
  res = await api('GET', '/api/card/@me?type=GitHub&start=0', { cookie: admin })
  assert.equal(res.status, 200)
  assert.equal(res.json.isAdmin, true)
  ok('账号角色接口只返回昵称与管理员标记，不泄漏用户 ID')

  res = await api('POST', '/api/card', {
    cookie: bob,
    body: {
      type: 'GitHub',
      title: 'https://github.com/bob/moderation-demo',
      context: '用于验证趋势统计与举报治理的临时项目。',
    },
  })
  assert.equal(res.status, 201, `创建治理测试项目失败: ${JSON.stringify(res.json)}`)
  const moderationCardId = res.json.id

  // 写入两条真实事件：2 天前 1 次帮点、1 天前 1 次 Fork
  await pool.query(
    `INSERT INTO user_star (type, user_id, card_id, card_title, author_id, created_at)
     VALUES ('GitHub', 1001, $1, 'https://github.com/bob/moderation-demo', 1002, NOW() - INTERVAL '2 days')`,
    [String(moderationCardId)],
  )
  await pool.query(
    `INSERT INTO user_fork (type, user_id, card_id, card_title, author_id, created_at)
     VALUES ('GitHub', 1003, $1, 'https://github.com/bob/moderation-demo', 1002, NOW() - INTERVAL '1 day')`,
    [String(moderationCardId)],
  )
  res = await api('GET', `/api/card/detail?type=GitHub&cardId=${moderationCardId}`, {
    cookie: bob,
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.trend.days, 14)
  assert.equal(res.json.trend.stars, 1)
  assert.equal(res.json.trend.forks, 1)
  assert.equal(res.json.trend.points.length, 14)
  assert.equal(res.json.trend.points.some((point) => point.stars === 1), true)
  assert.equal(res.json.trend.points.some((point) => point.forks === 1), true)
  ok('项目详情返回近 14 天真实帮点/Fork 趋势（无事件日期补 0）')

  res = await api('GET', `/card/${moderationCardId}.svg`)
  assert.equal(res.status, 200)
  assert.match(res.text, /height="236"/)
  assert.match(res.text, /近 14 天站内新增/)
  assert.match(res.text, /\+1 帮点 · \+1 Fork/)
  assert.match(res.text, /<polyline /)
  res = await api('GET', `/card/${moderationCardId}.svg?theme=light`)
  assert.equal(res.status, 200)
  assert.match(res.text, /#b9791e/)
  assert.match(res.text, /#257a70/)
  ok('README 数据卡展示真实 14 天趋势折线、亮暗主题与新增汇总')

  res = await api('POST', '/api/card/report', { body: { type: 'GitHub', cardId: moderationCardId, reason: 'spam' } })
  assert.equal(res.status, 401)
  res = await api('POST', '/api/card/report', {
    cookie: alice,
    body: { type: 'GitHub', cardId: moderationCardId, reason: 'bogus' },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'INVALID_REPORT_REASON')
  res = await api('POST', '/api/card/report', {
    cookie: alice,
    body: { type: 'GitHub', cardId: moderationCardId, reason: 'other' },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'REPORT_DETAIL_REQUIRED')
  res = await api('POST', '/api/card/report', {
    cookie: alice,
    body: { type: 'GitHub', cardId: moderationCardId, reason: 'spam', details: 'x'.repeat(301) },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'REPORT_DETAILS_TOO_LONG')
  res = await api('POST', '/api/card/report', {
    cookie: bob,
    body: { type: 'GitHub', cardId: moderationCardId, reason: 'spam', details: '自己的项目' },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'CANNOT_REPORT_OWN_CARD')
  res = await api('POST', '/api/card/report', {
    cookie: alice,
    body: { type: 'GitHub', cardId: moderationCardId, reason: 'spam', details: '看起来像刷屏推广' },
  })
  assert.equal(res.status, 201)
  const firstReportId = res.json.reportId
  assert.ok(firstReportId)
  res = await api('POST', '/api/card/report', {
    cookie: alice,
    body: { type: 'GitHub', cardId: moderationCardId, reason: 'spam', details: '重复举报' },
  })
  assert.equal(res.status, 409)
  assert.equal(res.json.code, 'ALREADY_REPORTED')
  res = await api('POST', '/api/card/report', {
    cookie: carol,
    body: { type: 'GitHub', cardId: moderationCardId, reason: 'other', details: '疑似重复发布' },
  })
  assert.equal(res.status, 201)
  const secondReportId = res.json.reportId
  ok('举报接口校验原因/说明/自举报/重复举报，并支持多名用户分别提交')

  res = await api('GET', '/api/card/admin/reports?type=GitHub&status=open')
  assert.equal(res.status, 401)
  res = await api('GET', '/api/card/admin/reports?type=GitHub&status=open', { cookie: alice })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'ADMIN_ONLY')
  res = await api('POST', `/api/card/admin/reports/${firstReportId}/resolve`, {
    cookie: alice,
    body: { type: 'GitHub', action: 'dismiss' },
  })
  assert.equal(res.status, 403)
  assert.equal(res.json.code, 'ADMIN_ONLY')
  res = await api('GET', '/api/card/admin/reports?type=GitHub&status=open', { cookie: admin })
  assert.equal(res.status, 200)
  assert.equal(res.json.count, 2)
  assert.deepEqual(res.json.counts, { open: 2, resolved: 0, dismissed: 0, all: 2 })
  assert.equal(res.json.data.length, 2)
  const openReport = res.json.data.find((item) => item.id === firstReportId)
  assert.ok(openReport)
  assert.equal(openReport.reason, 'spam')
  assert.equal(openReport.reporter.name, 'alice')
  assert.equal(openReport.cardOwner.name, 'bob')
  assert.match(openReport.cardTitle, /bob\/moderation-demo/)
  assert.equal('reporterId' in openReport, false)
  assert.equal('userId' in openReport, false)
  assert.equal('resolvedBy' in openReport, false)
  ok('只有管理员能读取举报队列，列表含快照与作者/举报人昵称且不泄漏用户 ID')

  res = await api('POST', `/api/card/admin/reports/${firstReportId}/resolve`, {
    cookie: admin,
    body: { type: 'GitHub', action: 'bogus' },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.code, 'INVALID_ADMIN_ACTION')
  res = await api('POST', `/api/card/admin/reports/${firstReportId}/resolve`, {
    cookie: admin,
    body: { type: 'GitHub', action: 'dismiss', note: '已核实，是正常项目' },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.status, 'dismissed')
  assert.equal(res.json.cardRemoved, false)
  res = await api('POST', `/api/card/admin/reports/${firstReportId}/resolve`, {
    cookie: admin,
    body: { type: 'GitHub', action: 'dismiss' },
  })
  assert.equal(res.status, 409)
  assert.equal(res.json.code, 'REPORT_ALREADY_HANDLED')
  ok('管理员可驳回举报并填写备注，重复处理返回 409')

  res = await api('POST', `/api/card/admin/reports/${secondReportId}/resolve`, {
    cookie: admin,
    body: { type: 'GitHub', action: 'remove_card', note: '测试下架违规项目' },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.status, 'resolved')
  assert.equal(res.json.cardRemoved, true)
  res = await api('GET', `/api/card/detail?type=GitHub&cardId=${moderationCardId}`)
  assert.equal(res.status, 404)
  assert.equal(res.json.code, 'CARD_NOT_FOUND')
  res = await api('GET', '/api/card/admin/reports?type=GitHub&status=all', { cookie: admin })
  assert.equal(res.status, 200)
  assert.deepEqual(res.json.counts, { open: 0, resolved: 1, dismissed: 1, all: 2 })
  const resolvedReport = res.json.data.find((item) => item.id === secondReportId)
  assert.equal(resolvedReport.status, 'resolved')
  assert.equal(resolvedReport.cardExists, false)
  assert.equal(resolvedReport.resolutionNote, '测试下架违规项目')
  res = await api('GET', `/card/${moderationCardId}.svg`)
  assert.equal(res.status, 404)
  ok('管理员下架项目后卡片详情与数据卡下线，举报快照与计数保留')

  // ---------- OAuth 回跳白名单（公开作者页/项目页/分享页 + SPA 哈希路由，拒绝站外） ----------
  const { normalizeOAuthNext } = require('../dist/auth/session.js')
  assert.equal(normalizeOAuthNext('/'), '/')
  assert.equal(normalizeOAuthNext('/#/'), '/#/')
  assert.equal(normalizeOAuthNext('/#/mobile?card=8'), '/#/mobile?card=8')
  assert.equal(normalizeOAuthNext('/u/bob?type=GitHub'), '/u/bob?type=GitHub')
  assert.equal(normalizeOAuthNext('/p/octocat/bob-demo'), '/p/octocat/bob-demo')
  assert.equal(normalizeOAuthNext('/s/8?type=Gitee'), '/s/8?type=Gitee')
  for (const bad of [
    '//evil.example',
    '/\\evil.example',
    'https://evil.example/u/bob',
    '/u/bob#x',
    '/u/../admin',
    '/admin',
    '/u/bob?next=https://evil.example',
    '',
  ]) {
    assert.equal(normalizeOAuthNext(bad), undefined, `next 应被拒绝: ${bad}`)
  }
  ok('OAuth 回跳白名单允许公开作者/项目/分享页与站内哈希路由，拒绝站外与非法路径')

  const oauthRes = await fetch(
    `${BASE_URL}/oauth/github/login?next=%2Fu%2Fbob%3Ftype%3DGitHub`,
    { redirect: 'manual' },
  )
  assert.equal(oauthRes.status, 302)
  assert.match(
    oauthRes.headers.get('location') || '',
    /^https:\/\/github\.com\/login\/oauth\/authorize\?/,
  )
  const loginCookies = oauthRes.headers.getSetCookie
    ? oauthRes.headers.getSetCookie().join('\n')
    : String(oauthRes.headers.get('set-cookie') || '')
  assert.match(loginCookies, /sb_oauth_next=[^;\s]+/)
  assert.equal(/sb_oauth_next=;/.test(loginCookies), false)
  const badOauthRes = await fetch(
    `${BASE_URL}/oauth/github/login?next=%2F%2Fevil.example`,
    { redirect: 'manual' },
  )
  assert.equal(badOauthRes.status, 302)
  const badNextCookies = badOauthRes.headers.getSetCookie
    ? badOauthRes.headers.getSetCookie().join('\n')
    : String(badOauthRes.headers.get('set-cookie') || '')
  assert.match(badNextCookies, /sb_oauth_next=;/)
  ok('OAuth 发起接口为合法公开页回跳写入 next Cookie，对站外 next 清空 Cookie')

  res = await api('POST', '/oauth/github/logout', { cookie: alice })
  assert.equal(res.status, 200)
  assert.equal(res.json.ok, true)
  const logoutCookies = res.headers.getSetCookie
    ? res.headers.getSetCookie().join('; ')
    : String(res.headers.get('set-cookie') || '')
  assert.match(logoutCookies, /githubId=;/)
  res = await api('GET', '/oauth/github/logout', { cookie: alice })
  assert.equal(res.status, 404)
  ok('退出登录使用 POST 并清除会话 Cookie，旧 GET 入口已移除')

  console.log(`\n全部通过：${passed} 项检查 ✅`)
}

main()
  .catch((err) => {
    console.error('\n冒烟测试失败 ❌')
    console.error(err)
    process.exitCode = 1
  })
  .finally(async () => {
    await Promise.allSettled([pool.end(), repository.close()])
  })
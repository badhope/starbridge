import { PromisePool } from '@supercharge/promise-pool'
import axios from 'axios'
import { setTimeout as sleep } from 'node:timers/promises'
import { repository } from '../stores'
import type { AuthType, Card, RepoMeta } from '../types'
import { normalizeRepoMeta } from '../utils/repo_meta'
import { requestGithub } from './platform_http'

const SUCCESS_TTL_MS = 12 * 60 * 60 * 1000
const FAILURE_RETRY_MS = 10 * 60 * 1000
const MAX_HYDRATE_PER_REQUEST = 8
const FETCH_CONCURRENCY = 3
// 列表请求最多等待元数据刷新这么久；超时后请求先返回旧快照，刷新在后台继续
const HYDRATE_WAIT_BUDGET_MS = 2500

const inflight = new Map<string, Promise<RepoMeta | null>>()

function fullNameFromTitle(type: AuthType, title: string): string | null {
  const pattern =
    type === 'GitHub'
      ? /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/?$/
      : /^https:\/\/gitee\.com\/([\w.-]+)\/([\w.-]+)\/?$/
  const matched = pattern.exec(String(title || '').trim())
  if (!matched) return null
  return `${matched[1]}/${matched[2].replace(/\.git$/i, '')}`
}

function logMetaError(platform: string, err: unknown): void {
  if (axios.isAxiosError(err)) {
    console.warn(
      `[repo-meta/${platform}] request failed`,
      err.response?.status ?? err.code ?? 'unknown',
    )
  } else {
    console.warn(`[repo-meta/${platform}] request failed`, err)
  }
}

function isUnauthorized(err: unknown): boolean {
  return axios.isAxiosError(err) && err.response?.status === 401
}

async function requestGitHub(fullName: string, token?: string): Promise<unknown | null> {
  const buildHeaders = (withToken: boolean): Record<string, string> => {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'StarBridge',
    }
    if (withToken && token) headers.Authorization = `Bearer ${token}`
    return headers
  }
  const getRepo = (withToken: boolean) =>
    requestGithub(
      (client) =>
        client.get(`https://api.github.com/repos/${fullName}`, {
          headers: buildHeaders(withToken),
          timeout: 10_000,
        }),
      { prefer: 'direct' },
    )
  // 过期/失效的用户 token 不能让公开仓库的元数据刷新整体失败；401 时匿名重试一次。
  const res = await getRepo(Boolean(token)).catch((err: unknown) => {
    if (token && isUnauthorized(err)) return getRepo(false)
    throw err
  })
  const data = res.data as Record<string, unknown>
  // 私有仓库的简介与统计不属于公开信息，不能因为带了用户 token 就缓存并展示到广场。
  if (data.private === true || data.visibility === 'private') return null
  return {
    description: data.description,
    language: data.language,
    stars: data.stargazers_count,
    forks: data.forks_count,
    topics: data.topics,
    homepage: data.homepage,
    pushedAt: data.pushed_at,
    archived: data.archived,
  }
}

async function requestGitee(fullName: string, token?: string): Promise<unknown | null> {
  const getRepo = (withToken: boolean) => {
    const params: Record<string, string> = {}
    if (withToken && token) params.access_token = token
    return axios.get(`https://gitee.com/api/v5/repos/${fullName}`, {
      params,
      headers: { Accept: 'application/json', 'User-Agent': 'StarBridge' },
      timeout: 8_000,
    })
  }
  const res = await getRepo(Boolean(token)).catch((err: unknown) => {
    if (token && isUnauthorized(err)) return getRepo(false)
    throw err
  })
  const data = res.data as Record<string, unknown>
  if (data.private === true) return null
  return {
    description: data.description,
    language: data.language,
    stars: data.stargazers_count,
    forks: data.forks_count,
    topics: data.topics,
    homepage: data.homepage,
    pushedAt: data.pushed_at,
    archived: data.archived === true,
  }
}

/**
 * 从 GitHub / Gitee 公开接口获取仓库简介与统计数据。
 * 只读取公开信息，失败时返回 null，交给调用方保留旧快照或稍后重试。
 */
async function fetchRepoMeta(
  type: AuthType,
  title: string,
  token?: string,
): Promise<RepoMeta | null> {
  const fullName = fullNameFromTitle(type, title)
  if (!fullName) return null
  const key = `${type}:${fullName}`
  const running = inflight.get(key)
  if (running) return running

  const task = (async () => {
    try {
      const raw =
        type === 'GitHub'
          ? await requestGitHub(fullName, token)
          : await requestGitee(fullName, token)
      if (!raw) return null
      return normalizeRepoMeta(raw)
    } catch (err) {
      logMetaError(type, err)
      return null
    } finally {
      inflight.delete(key)
    }
  })()
  inflight.set(key, task)
  return task
}

function isFresh(card: Card, now: number): boolean {
  if (!card.repoMetaAt) return false
  const attemptedAt = new Date(card.repoMetaAt).getTime()
  if (!Number.isFinite(attemptedAt)) return false
  const age = now - attemptedAt
  if (age < 0) return false
  // 以最近一次刷新是否成功判断 TTL：失败后即使保留着旧快照，也只需等 10 分钟就重试
  const ttl = card.repoMetaFailed ? FAILURE_RETRY_MS : SUCCESS_TTL_MS
  return age < ttl
}

/**
 * 强制刷新一张卡片的仓库信息（发布、修改后调用）。
 */
export async function refreshCardMeta(
  card: Card,
  token?: string,
): Promise<Card> {
  const meta = await fetchRepoMeta(card.type, card.title, token)
  card.repoMetaAt = new Date()
  card.repoMetaFailed = !meta
  if (meta) card.repo = meta
  try {
    await repository.saveRepoMeta(card.id, card.type, meta)
  } catch (err) {
    console.warn('[repo-meta] save failed', err)
  }
  return card
}

/**
 * 为列表/详情补全仓库元数据：只处理缺数据或超过 12 小时的卡片，
 * 每页最多刷新 8 个，避免拖慢接口或消耗过多上游配额。
 */
export async function hydrateCardsMeta(
  cards: Card[],
  token?: string,
): Promise<Card[]> {
  const now = Date.now()
  const stale = cards.filter((card) => !isFresh(card, now)).slice(0, MAX_HYDRATE_PER_REQUEST)
  if (!stale.length) return cards
  const work = PromisePool.for(stale)
    .withConcurrency(FETCH_CONCURRENCY)
    .process(async (card) => {
      await refreshCardMeta(card, token)
    })
  await Promise.race([
    work.then(
      () => undefined,
      (err) => console.warn('[repo-meta] hydrate failed', err),
    ),
    // 超时后先返回旧快照，未完成的后台刷新继续执行；unref 避免计时器拖住进程退出。
    sleep(HYDRATE_WAIT_BUDGET_MS, undefined, { ref: false }),
  ])
  return cards
}
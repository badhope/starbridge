import { ofetch } from 'ofetch'
import api_server from '@/config.js'
import { isLogin } from '@/api/login.js'

// 统一请求实例：fetch 原生语义、自动解析 JSON、携带站内 Cookie；关闭自动重试保持接口幂等语义
export const http = ofetch.create({
  baseURL: api_server || undefined,
  credentials: 'include',
  retry: 0,
})

export function apiErrorMessage(error, fallback) {
  return error?.data?.message || fallback
}

export function apiErrorCode(error) {
  return error?.data?.code || ''
}

export function postForm(path, fields) {
  const data = new URLSearchParams()
  for (const [key, value] of Object.entries(fields)) {
    data.append(key, value === undefined || value === null ? '' : String(value))
  }
  return http(path, {
    method: 'POST',
    body: data.toString(),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
}

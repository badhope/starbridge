import { reactive } from 'vue'

// 全局 PWA 安装状态：beforeinstallprompt 只在页面加载早期触发一次，
// 因此在 main.js 里就注册监听，再由页脚 / 抽屉按需展示安装入口。
export const pwaInstallState = reactive({
  canInstall: false,
  installed: false,
})

let deferredPrompt = null
let initialized = false

function isStandaloneMode() {
  if (typeof window === 'undefined') return false
  return (
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true
  )
}

export function initPwaInstall() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  pwaInstallState.installed = isStandaloneMode()
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event
    pwaInstallState.canInstall = !pwaInstallState.installed
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    pwaInstallState.canInstall = false
    pwaInstallState.installed = true
  })
}

export async function promptPwaInstall() {
  if (!deferredPrompt) return false
  const event = deferredPrompt
  deferredPrompt = null
  pwaInstallState.canInstall = false
  try {
    event.prompt()
    const choice = await event.userChoice
    return choice?.outcome === 'accepted'
  } catch {
    return false
  }
}

/** 同步已安装 PWA 的应用角标（待回 Star 人数）；浏览器不支持时静默跳过。 */
export function syncAppBadge(count) {
  if (typeof navigator === 'undefined') return
  const total = Math.max(0, Math.floor(Number(count) || 0))
  try {
    if (total > 0) {
      if (typeof navigator.setAppBadge === 'function') {
        navigator.setAppBadge(total).catch(() => {})
      }
    } else if (typeof navigator.clearAppBadge === 'function') {
      navigator.clearAppBadge().catch(() => {})
    }
  } catch {
    // 不支持 Badging API 的环境直接忽略
  }
}

/**
 * 一次性清理旧版手写 Service Worker 留下的 starbridge-shell-* 缓存。
 * 新版本由 Workbox 管理离线缓存，不再读写这些旧缓存；留给老客户端升级时兜底。
 */
export function cleanupLegacyCaches() {
  if (!import.meta.env.PROD || typeof window === 'undefined' || !('caches' in window)) return
  caches
    .keys()
    .then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('starbridge-shell-'))
          .map((key) => caches.delete(key)),
      ),
    )
    .catch(() => {})
}

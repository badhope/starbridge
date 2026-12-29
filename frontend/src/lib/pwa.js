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

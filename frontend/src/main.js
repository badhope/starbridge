import { createApp } from 'vue'
import App from './App.vue'
import router from './router'

// Element Plus 按需引入：只打包页面真正用到的组件与样式，避免移动端首屏下载整包 CSS/JS。
import {
  ElDialog,
  ElDrawer,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElInput,
  ElPagination,
} from 'element-plus'
import 'element-plus/es/components/base/style/css'
import 'element-plus/es/components/dialog/style/css'
import 'element-plus/es/components/drawer/style/css'
import 'element-plus/es/components/dropdown/style/css'
import 'element-plus/es/components/dropdown-menu/style/css'
import 'element-plus/es/components/dropdown-item/style/css'
import 'element-plus/es/components/input/style/css'
import 'element-plus/es/components/pagination/style/css'
import 'element-plus/es/components/message/style/css'
import 'element-plus/es/components/message-box/style/css'
import '@/assets/styles/app.scss'

import AppIcon from '@/components/AppIcon.vue'
import { initPwaInstall } from '@/lib/pwa.js'
import { applyStoredDensity } from '@/lib/prefs.js'

initPwaInstall()
applyStoredDensity()

const app = createApp(App)
app.component('AppIcon', AppIcon)
app.use(router)
;[ElDialog, ElDrawer, ElDropdown, ElDropdownMenu, ElDropdownItem, ElInput, ElPagination].forEach(
  (component) => {
    app.use(component)
  },
)
app.mount('#app')

// Service Worker 由 vite-plugin-pwa（Workbox）自动生成并注册；这里只清理旧版手写缓存。
if (import.meta.env.PROD && 'caches' in window) {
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
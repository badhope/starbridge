import bus from '@/lib/bus.js'
import { siteConfig } from '@/config.js'
import { pwaInstallState, promptPwaInstall } from '@/lib/pwa.js'

/**
 * 桌面 / 移动页脚共用的版本、仓库链接、PWA 安装与公约入口逻辑。
 * 两端只保留各自的模板与页面样式，行为统一收口在这里。
 */
export default {
  data() {
    return {
      repoUrl: siteConfig.repoUrl,
      releaseUrl: siteConfig.repoUrl
        ? `${siteConfig.repoUrl.replace(/\/$/, '')}/releases/latest`
        : '',
      version: siteConfig.version,
    }
  },
  computed: {
    canInstallPwa() {
      return pwaInstallState.canInstall
    },
  },
  methods: {
    openPolicy() {
      bus.emit('openPolicy')
    },
    handleInstallPwa() {
      promptPwaInstall()
    },
  },
}

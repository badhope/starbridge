// 生产环境走同域反向代理时留空即可（/api、/oauth 由 Caddy/Nginx 转发到后端）
// 本地前后端分离开发时在 .env.development 里设置 VITE_API_SERVER=http://localhost:3050
const apiServer = import.meta.env.VITE_API_SERVER || ''

// 官方站点默认指向 StarBridge 开源仓库；自托管可在构建时显式设置 VITE_REPO_URL= 为空来隐藏入口
const defaultRepoUrl = 'https://github.com/badhope/starbridge'
const repoUrlFromEnv = import.meta.env.VITE_REPO_URL

export const siteConfig = {
  name: import.meta.env.VITE_SITE_NAME || 'StarBridge',
  repoUrl: repoUrlFromEnv === undefined ? defaultRepoUrl : repoUrlFromEnv,
  giteeEnabled: import.meta.env.VITE_GITEE_ENABLED === 'true',
  version: '1.1.0',
}

export function goStarBridge() {
  if (siteConfig.repoUrl) {
    window.open(siteConfig.repoUrl, '_blank', 'noopener,noreferrer')
  }
}

export default apiServer
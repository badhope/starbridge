import { createRouter, createWebHashHistory } from 'vue-router'
import { isMobile } from '@/lib/client.js'

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'desktop',
      component: () => import('@/views/desktop.vue'),
    },
    {
      path: '/mobile',
      name: 'mobile',
      component: () => import('@/views/mobile.vue'),
    },
    {
      // 未匹配的 hash 路径回到广场，保留分享参数；避免旧链接或手滑地址落在空白页
      path: '/:pathMatch(.*)*',
      redirect: (to) => ({ path: '/', query: to.query, hash: to.hash, replace: true }),
    },
  ],
})

/**
 * 前置守卫：按设备类型自动切换桌面版 / 移动版
 */
router.beforeEach((to) => {
  if (isMobile() && to.path !== '/mobile') {
    return { path: '/mobile', query: to.query, hash: to.hash, replace: true }
  }
  if (!isMobile() && to.path === '/mobile') {
    return { path: '/', query: to.query, hash: to.hash, replace: true }
  }
  return true
})

export default router
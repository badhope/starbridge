import Router from '@koa/router'
import GiteeAuthController from '../controller/gitee_auth'
import GitHubAuthController from '../controller/github_auth'
import { logoutSession } from '../auth/session'

export const getOAuthMiddleware = () => {
  const githubController = new GitHubAuthController()
  const giteeController = new GiteeAuthController()
  const router = new Router({ prefix: '/oauth' })

  router.get('/github/login', githubController.redirectGithubAuth)
  router.get('/github/callback', githubController.githubCallBack)
  router.post('/github/logout', logoutSession)

  router.get('/gitee/login', giteeController.redirectGiteeAuth)
  router.get('/gitee/callback', giteeController.giteeCallBack)
  router.post('/gitee/logout', logoutSession)

  return router.routes()
}
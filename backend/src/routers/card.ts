import Router from '@koa/router'
import CardController from '../controller/card'
import serviceConfig from '../config'
import { rateLimit } from '../middleware/rate_limit'

const controller = new CardController()

export const getCardMiddleware = () => {
  const router = new Router({ prefix: '/api/card' })
  router.get('/grouped', controller.getCardsGrouped)
  router.get('/detail', controller.getCardDetail)
  router.get('/@me', controller.getSelfCards)
  router.get('/account', controller.getAccount)
  router.get('/activity/recent', controller.getRecentActivity)
  router.get('/activity', controller.getActivity)
  router.get('/received', controller.getReceivedActivity)
  router.get('/bookmarks', controller.getBookmarks)
  router.get('/notifications', controller.getNotifications)
  const notificationReadLimit = rateLimit({
    name: 'card-notification-read',
    windowMs: 60_000,
    max: 120,
  })
  router.post('/notifications/read', notificationReadLimit, controller.markNotificationsRead)
  const bookmarkLimit = rateLimit({
    name: 'card-bookmark',
    windowMs: 60_000,
    max: 60,
  })
  router.post('/bookmark', bookmarkLimit, controller.bookmarkCard)
  router.delete('/bookmark', bookmarkLimit, controller.unbookmarkCard)
  router.get('/follow-state', controller.getFollowState)
  router.get('/following', controller.getFollowingAuthors)
  const followLimit = rateLimit({
    name: 'card-follow',
    windowMs: 60_000,
    max: 60,
  })
  router.post('/follow', followLimit, controller.followAuthor)
  router.delete('/follow', followLimit, controller.unfollowAuthor)
  router.get('/return-favorites', controller.getReturnFavorites)
  const reportLimit = rateLimit({
    name: 'card-report',
    windowMs: 10 * 60_000,
    max: 10,
  })
  router.post('/report', reportLimit, controller.reportCard)
  router.get('/admin/reports', controller.getAdminReports)
  router.post(
    '/admin/reports/:id/resolve',
    rateLimit({ name: 'admin-report-resolve', windowMs: 60_000, max: 60 }),
    controller.resolveAdminReport,
  )
  router.post(
    '/return-favorites/seen',
    rateLimit({ name: 'return-reminder-seen', windowMs: 10 * 60_000, max: 60 }),
    controller.markReturnFavoritesSeen,
  )
  const publishLimit = rateLimit({
    name: 'card-publish',
    windowMs: 10 * 60_000,
    max: 20,
  })
  const deleteLimit = rateLimit({
    name: 'card-delete',
    windowMs: 10 * 60_000,
    max: 15,
  })
  const starLimit = rateLimit({
    name: 'card-star',
    windowMs: 60_000,
    max: serviceConfig.starRatePerMinute,
  })
  const forkLimit = rateLimit({
    name: 'card-fork',
    windowMs: 60_000,
    max: serviceConfig.forkRatePerMinute,
  })
  router.post('/', publishLimit, controller.createOrUpdateCard)
  router.delete('/', deleteLimit, controller.deleteCard)
  router.post('/star', starLimit, controller.starCard)
  router.post('/fork', forkLimit, controller.forkCard)
  return router.routes()
}

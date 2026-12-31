// 领域 API 统一出口：各页面仍从 @/api/api.js 引入，内部按卡片 / 通知 / 治理 / 社交 / 登录拆分。
export { http, apiErrorMessage, apiErrorCode, postForm } from './http.js'
export {
  starCard,
  forkCard,
  getReturnFavorites,
  markReturnFavoritesSeen,
  deleteCard,
  publicCard,
  editCard,
  getGroupedCard,
  getMyCards,
  getMyActivity,
  getMyReceived,
  getBookmarks,
  bookmarkCard,
  unbookmarkCard,
  getSharedCard,
} from './cards.js'
export {
  getNotifications,
  markNotificationRead,
  markNotificationCardRead,
  markAllNotificationsRead,
} from './notifications.js'
export {
  getAccountRole,
  reportCard,
  getAdminReports,
  resolveAdminReport,
} from './admin.js'
export {
  followAuthor,
  unfollowAuthor,
  getFollowingAuthors,
  getRecentActivity,
} from './social.js'
export { userLogout } from './auth.js'

import { ElMessage } from 'element-plus'

function show(message, type = 'success') {
  ElMessage({
    showClose: true,
    message,
    type,
  })
}

/**
 * 通用报错
 */
export function errorMessage(message = '出了点问题，请稍后再试。') {
  show(message, 'error')
}

/**
 * 未登录提示
 */
export function nologinMessage() {
  show('请先登录后再继续。', 'warning')
}

/**
 * 发布链接有误
 */
export function urlErrorMessage() {
  show('仓库链接格式不正确，请检查后再试。', 'error')
}

/**
 * 帮对方 Star 成功
 */
export function starMessage() {
  show('Star 成功。回赞提醒会记下这份心意；要是这个项目对你有用，也欢迎去仓库提个 issue 或小 PR。')
}

/**
 * 重复帮点 Star：不是错误，只同步状态
 */
export function alreadyStarredMessage() {
  show('这个仓库你已经帮点过 Star 了，已为你更新为已帮点。', 'info')
}

/**
 * Fork 对方仓库成功
 */
export function forkMessage() {
  show('Fork 成功，仓库副本已创建在你的账号下，作者也会看到这次支持。')
}

/**
 * 重复 Fork：不是错误，只同步状态
 */
export function alreadyForkedMessage() {
  show('这个仓库你已经 Fork 过了，已为你更新为已 Fork。', 'info')
}

/**
 * 一键回 Star 成功
 */
export function returnStarMessage() {
  show('回 Star 成功。有空去仓库读读 README，顺手补条文档或提个 PR，比一颗星走得更远。')
}

/**
 * 收藏 / 取消收藏
 */
export function bookmarkMessage(bookmarked) {
  show(
    bookmarked
      ? '已加入收藏。先存着，之后可以慢慢看、再决定要不要帮点或提个 PR。'
      : '已取消收藏。',
    bookmarked ? 'success' : 'info',
  )
}

/**
 * 删除卡片成功
 */
export function deleteMessage() {
  show('仓库已删除。')
}

/**
 * 修改卡片成功
 */
export function editMessage() {
  show('修改已保存。')
}

/**
 * 发布卡片成功
 */
export function publicMessage() {
  show('仓库已发布，等大家来帮你点 Star。')
}
/**
 * 举报提交成功 / 管理员处理完成
 */
export function reportSubmittedMessage() {
  show('举报已提交，管理员会尽快核实。感谢你一起维护广场质量。')
}

export function adminReportDoneMessage(text = '已处理完成。') {
  show(text)
}

/**
 * 关注 / 取消关注作者
 */
export function followMessage(following) {
  show(
    following
      ? '已关注作者。之后作者在星桥发布新项目，会在通知中心提醒你。'
      : '已取消关注。',
    following ? 'success' : 'info',
  )
}

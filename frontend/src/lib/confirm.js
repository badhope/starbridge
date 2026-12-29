import { ElMessageBox } from 'element-plus'

async function confirmAction(message, title, confirmButtonText, cancelButtonText) {
  try {
    await ElMessageBox.confirm(message, title, {
      confirmButtonText,
      cancelButtonText,
    })
    return true
  } catch {
    return false
  }
}

/** 确认退出登录 */
export function logoutConfirm() {
  return confirmAction(
    '退出后需要重新登录，才能发布仓库或回赞。',
    '退出登录',
    '退出登录',
    '取消',
  )
}

/** 确认删除卡片 */
export function deleteConfirm() {
  return confirmAction(
    '删除后仓库卡片将不再展示在 StarBridge，别人已经帮你点过的 Star 不会在 GitHub 上撤回。',
    '删除仓库',
    '确认删除',
    '再想想',
  )
}

/** 确认发布卡片 */
export function publicConfirm(type = 'GitHub') {
  return confirmAction(
    `请确认 ${type} 仓库链接有效，并且仓库处于公开（public）状态。`,
    '发布仓库',
    '确认发布',
    '再检查一下',
  )
}

/** 管理员确认下架项目 */
export function removeReportedCardConfirm() {
  return confirmAction(
    '下架后该项目会从项目广场、详情与公开页移除，同一项目的其他待处理举报会一并结案；已经点过的 Star 不会在 GitHub 撤回。',
    '下架项目',
    '确认下架',
    '再想想',
  )
}

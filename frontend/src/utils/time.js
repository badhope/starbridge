import { format } from 'timeago.js'

/**
 * 把时间字符串转成「刚刚 / 3 分钟前 / 2 小时前 / 4 天前」这样的相对时间。
 * 无效或缺失时间返回空字符串，未来时间（轻微时钟偏差）按「刚刚」处理。
 */
export function getPastTimeString(timeString) {
  if (!timeString) return ''
  const timestamp = new Date(timeString).getTime()
  if (!Number.isFinite(timestamp)) return ''
  return format(Math.min(timestamp, Date.now()), 'zh_CN')
}

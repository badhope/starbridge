/**
 * 把时间字符串转成「刚刚 / 3 分钟前 / 2 小时前 / 4 天前」这样的相对时间。
 * 无效或缺失时间返回空字符串，未来时间（轻微时钟偏差）按「刚刚」处理。
 */
export function getPastTimeString(timeString) {
  const timestamp = new Date(timeString).getTime()
  if (!Number.isFinite(timestamp)) return ''
  const diff = Math.max(0, Date.now() - timestamp)
  if (diff < 60 * 1000) return '刚刚'
  if (diff < 3600 * 1000) return `${Math.floor(diff / 60000)} 分钟前`
  if (diff < 3600 * 24 * 1000) return `${Math.floor(diff / 3600000)} 小时前`
  return `${Math.floor(diff / 86400000)} 天前`
}

/**
 * 判断是否为手机 / 平板设备。
 * iPadOS 13+ 默认发送桌面 Macintosh UA，用触点数补充识别。
 */
export function isMobile() {
  const ua = navigator.userAgent || ''
  if (
    /(phone|pad|pod|iPhone|iPod|iPad|Tablet|Android|Mobile|BlackBerry|IEMobile|MQQBrowser|JUC|Fennec|wOSBrowser|BrowserNG|WebOS|Symbian|Windows Phone)/i.test(
      ua,
    )
  ) {
    return true
  }
  return /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1
}

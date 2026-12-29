import isMobileDevice from 'is-mobile'

/**
 * 判断是否为手机 / 平板设备。
 * 使用 is-mobile 维护的设备 UA 规则，并开启 iPadOS 13+ 触控特征识别。
 */
export function isMobile() {
  return isMobileDevice({ tablet: true, featureDetect: true })
}

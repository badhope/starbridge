const DENSITY_KEY = 'starbridge-density'

export function normalizeDensity(value) {
  return value === 'compact' ? 'compact' : 'cozy'
}

export function getCardDensity() {
  if (typeof window === 'undefined') return 'cozy'
  try {
    return normalizeDensity(window.localStorage.getItem(DENSITY_KEY))
  } catch {
    return 'cozy'
  }
}

export function saveCardDensity(value) {
  const density = normalizeDensity(value)
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DENSITY_KEY, density)
    } catch {
      // 隐私模式或存储不可用时只影响持久化，不阻断切换
    }
  }
  return density
}

export function applyCardDensity(value) {
  const density = normalizeDensity(value)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.density = density
  }
  return density
}

export function applyStoredDensity() {
  return applyCardDensity(getCardDensity())
}

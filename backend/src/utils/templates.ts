import fs from 'node:fs'
import path from 'node:path'
import { Eta } from 'eta'
import serviceConfig from '../config'

// 开发时 __dirname 为 src/utils，构建后为 dist/utils，上一级始终是 templates 目录
const TEMPLATES_DIR = path.join(__dirname, '..', 'templates')
const eta = new Eta({
  views: TEMPLATES_DIR,
  autoEscape: true,
  cache: serviceConfig.isProduction,
})

const styleCache = new Map<string, string>()

/** 读取模板同目录下的静态 CSS 文本（缓存到进程内，避免每次渲染读盘）。 */
export function readTemplateStyle(name: string): string {
  const cached = styleCache.get(name)
  if (cached !== undefined) return cached
  const content = fs.readFileSync(path.join(TEMPLATES_DIR, 'styles', name), 'utf8')
  styleCache.set(name, content)
  return content
}

/** 用 Eta 渲染模板，默认开启 HTML 自动转义，避免手写拼接遗漏转义。 */
export function renderTemplate(name: string, data: Record<string, unknown>): string {
  return eta.render(name, data)
}

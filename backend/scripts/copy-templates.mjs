#!/usr/bin/env node
// 构建时把 Eta 模板与样式复制到 dist/templates，供生产环境运行时读取。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const from = path.join(root, 'src', 'templates')
const to = path.join(root, 'dist', 'templates')
fs.rmSync(to, { recursive: true, force: true })
fs.cpSync(from, to, { recursive: true })
console.log(`templates copied: ${path.relative(root, to)}`)

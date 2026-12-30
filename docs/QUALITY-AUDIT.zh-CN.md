# StarBridge 全站质量审计记录（2026-12-30，Batch 4 / ST-B6）

> 审计工具：axe-core 4.14.1（WCAG 2 A/AA 规则集）+ Playwright Chromium（无头）。审计脚本与截图存于本机临时目录，不提交仓库；本记录只保存结论、数据与修复项。

## 1. 审计范围与结果

| 目标 | 视口 | 登录态 | axe 违规（WCAG 2 A/AA） | 横向溢出 | pageerror |
| --- | --- | --- | --- | --- | --- |
| 线上公开作者主页 `/u/badhope`（旧版，Batch 1） | 1440×900 | 游客 | 0 | 无 | 无 |
| 线上公开项目页 `/p/badhope/starbridge`（旧版，Batch 1） | 1440×900 | 游客 | 0 | 无 | 无 |
| 本地预览首页（游客） | 1440×900 | 游客 | 0 | 无 | 无 |
| 本地预览首页（游客，移动 UA） | 390×844 | 游客 | 0 | 无 | 无 |
| 本地预览广场 + 最近互助（mock 登录态） | 1440×1000 | 已登录 | 0 | 无 | 无 |
| 本地预览广场 + 最近互助（mock 登录态） | 390×844 | 已登录 | 0 | 无 | 无 |
| 本地预览广场 + 最近互助（mock 登录态） | 320×700 | 已登录 | 0 | 无 | 无 |
| 项目详情弹窗（含关注按钮/关注数） | 1440 / 390 / 320 | 已登录 | 0 | 无（弹窗内部无横向滚动） | 无 |
| 通知中心（全部/未读/Star/Fork/关注动态） | 1440 | 已登录 | 0 | 无 | 无 |
| 「我关注的作者」弹窗（有数据/空态） | 1440 | 已登录 | 0 | 无 | 无 |
| 作者主页 Batch 2 模板（含关注按钮/关注者统计，本地渲染） | 1280 / 320 | 模拟 | 0 | 无 | 无（修正头像代理 mock 后） |

> 说明：公开页的 axe 检查在 Batch 1 线上版本上先跑了一遍（0 违规），Batch 2 的新作者页模板另以 320 / 1280 本地渲染检查关注按钮布局与点击流程；部署后线上版本再做一次接口/截图复验。

## 2. 发现与已做的改进

1. **键盘焦点**：公开作者页/项目页的按钮、项目卡、导航与页脚链接补充 `:focus-visible` 焦点环；新「关注作者」按钮具备 `aria-pressed`、`disabled` 忙态与 `role=status` 操作结果提示（`aria-live=polite`）。
2. **移动端折叠与 ARIA**：新增 `RecentActivity.vue` 在移动端默认折叠，折叠按钮带 `aria-controls` / `aria-expanded`；通知中心新增的「关注动态」页签沿用 `role=tablist` / `role=tab` / `aria-selected`。
3. **图片懒加载与解码**：通知中心、关注作者弹窗、最近互助、收到的帮助弹窗、侧栏/移动端回赞提醒、作者主页头像等列表/非首屏头像统一 `loading="lazy"` 与 `decoding="async"`；二维码等主动点击后才出现的图片保持按需加载，不强行 lazy。
4. **隐私边界**：新增的公开接口与弹窗不返回任何用户内部 ID；最近互助只给卡片 ID、公开昵称、仓库与动作；关注状态接口公开聚合数字，只有 `following` 需要登录态。
5. **320px 复核**：广场、最近互助（展开）、项目详情弹窗、作者主页关注按钮/统计在 320px 无横向溢出；关注按钮在窄屏自动整行，点按区域 ≥ 42px。
6. **缓存与安全头**：
   - `/api/health` 增加 `Cache-Control: no-store`；全局响应增加 `X-Content-Type-Options: nosniff` 与 `Referrer-Policy: strict-origin-when-cross-origin`。
   - 公开作者页/项目页/feed/sitemap：`public, max-age=300`；最近互助：`public, max-age=30, stale-while-revalidate=30`；数据卡/OG/徽章缓存策略保持不变。
7. **查询与索引**：针对新增/易慢查询补齐索引（`createTables.sql` 与 `ensureSchema()` 同步，CI 冒烟断言索引存在）：
   - `idx_user_follow_followee (type, followee_id, created_at DESC)`
   - `idx_user_follow_follower_created (type, follower_id, created_at DESC)`
   - `idx_user_star_author_created (type, author_id, created_at DESC)`
   - `idx_user_fork_author_created (type, author_id, created_at DESC)`
   - `idx_cards_type_created_at (type, created_at DESC)`（公开 Atom 源 / 最新项目）
   - `idx_cards_type_user_updated_at (type, user_id, updated_at DESC)`（作者主页 / 详情同作者项目）
   - 列表接口每条查询均带 `LIMIT`（通知 20、动态 50、关注列表 10、作者项目 100、公共 feed 30），没有在循环内发 SQL 的 N+1；通知与最近动态使用单条 `UNION ALL` 查询。项目分组列表中的计数子查询在规模扩大时可再迁移为聚合 JOIN，本轮保持改动最小并用现有 `idx_user_star_card` / `idx_user_fork_card` 命中。

## 3. 仍保留的取舍

- 不引入粉丝排行榜、信任等级或任何游戏化分数，避免把关注/互助变成攀比。
- 不添加全站 CSP：当前页面含公开作者页的极简关注脚本与 PWA 运行时，直接上严格 CSP 会牵涉构建内联脚本与 Element Plus 样式；已通过输出转义（Eta / serialize-javascript）、白名单头像代理、`X-Content-Type-Options` 与 `Referrer-Policy` 做基础防护，后续如需 CSP 可单独评估 nonce/hash 方案。
- 图片 `loading="lazy"` 对首屏顶部账户头像、登录方式图标不做延迟，避免首屏闪烁；其余列表与弹窗头像均按需加载。


## 4. 部署后线上复验（2026-12-30，版本 `1.0.0` / commit `4ff6b72`）

- `/api/health` 返回 `status=ok`、`version=1.0.0`、`commit=4ff6b72`、`database.ok=true`，GET 与 HEAD 均 200，`Cache-Control: no-store`；`verify-release.sh` 版本核对通过并把构建信息写入线上部署日志。
- 线上 `/u/badhope` 1440 / 390 / 320：关注按钮初始「关注作者」、`aria-pressed=false`，`/api/card/follow-state` 返回 200，无横向溢出、无 pageerror；axe 1440 / 390 均为 0 违规。
- 线上首页游客 1440 / 390：`最近互助` 读取真实 `/api/card/activity/recent`（6 条），桌面侧栏卡片与移动默认折叠区正常展开，无横向溢出、无 pageerror；axe 均为 0 违规；320 首页与作者页无横向溢出。
- 线上 `/p/badhope/starbridge` 200；首页资源 `index-DrUlTXiK.js`；公开接口 `/api/card/activity/recent` 缓存头 `public, max-age=30, stale-while-revalidate=30`，不含任何用户 ID；未登录关注/关注列表均 401。

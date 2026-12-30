# StarBridge 全站质量审计记录（2026-12-30，Batch 4 / ST-B6）

> 审计工具：axe-core 4.14.1（WCAG 2 A/AA 规则集）+ Playwright Chromium（无头）。审计脚本与截图存于本机临时目录，不提交仓库；本记录只保存结论、数据与修复项。

## 1. 审计范围与结果（全部为线上真实状态）

| 目标 | 视口 | 状态 | axe 违规（WCAG 2 A/AA） | 横向溢出 | pageerror |
| --- | --- | --- | --- | --- | --- |
| 线上公开作者主页 `/u/badhope` | 1440×1000 / 390×844 | 游客 | 0 | 无 | 无 |
| 线上首页（真实公开数据 + 最近互助） | 1440×1000 / 390×844 | 游客 | 0 | 无 | 无 |
| 线上 `/u/badhope` 与首页 | 320×700 | 游客 | —（溢出复核） | 无 | 无 |
| 线上首页 + 最近互助（真实登录会话，站点管理员账号） | 1440×1000 | 已登录 | 0 | 无 | 无 |
| 线上项目详情 `KyleCyaN/HarmonyOS-MCP`（真实点击关注，真实写入数据库） | 1440×1000 | 已登录 | 0 | 无 | 无 |
| 线上「我关注的作者」弹窗（真实关注 KyleCyaN 后打开） | 1440×1000 | 已登录 | 0 | 无 | 无 |
| 线上通知中心（真实 5 条通知：全部 5 / 未读 5 / Star 4 / Fork 1 / 关注动态 0） | 1440×1000 | 已登录 | 0 | 无 | 无 |

- 登录态验收直接连接生产前端、后端与 PostgreSQL：关注前 `follow-state` 为 `following=false / followerCount=0`；点击「关注作者」后按钮变为「已关注」、关注数变为 1，真实写入 `user_follow`；打开「我关注的作者」能看到 KyleCyaN（1 个公开项目 · 1 位关注者）；取消关注后 `following=false / followerCount=0` 恢复原状，未留下测试数据。
- 线上作者页 `/u/badhope`：关注按钮初始「关注作者」、`aria-pressed=false`，`/api/card/follow-state` 返回 200，页面真实显示 0 位关注者 · 关注了 0 位作者。
- 线上首页游客 1440 / 390：`最近互助` 读取真实 `/api/card/activity/recent`（6 条），桌面侧栏卡片与移动默认折叠区正常展开。
- 全程无 console error / pageerror（仅 Playwright 忽略自签证书验证时出现的 Service Worker SSL 告警，不属于站点错误）。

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
   - 列表接口每条查询均带 `LIMIT`（通知 20、动态 50、关注列表 10、作者项目 100、公共 feed 30），没有在循环内发 SQL 的 N+1；通知与最近动态使用单条 `UNION ALL` 查询。**Batch 5 已把项目分组列表的 Star/Fork 计数迁移为聚合 `LEFT JOIN`**，并新增 `idx_user_star_type_card (type, card_id)`、`idx_user_fork_type_card (type, card_id)`。

## 3. 仍保留的取舍

- 不引入粉丝排行榜、信任等级或任何游戏化分数，避免把关注/互助变成攀比。
- ~~不添加全站 CSP~~ → **Batch 5 已启用全站 CSP**：后端默认输出基础策略，公开作者页/项目页/分享页的内联脚本与 JSON-LD 使用每次渲染生成的 nonce；SPA 静态页面（香港入口与部署模板/Caddy）输出基线策略，`style-src 'unsafe-inline'` 仅用于兼容 Element Plus 运行时样式，未加 `upgrade-insecure-requests` 以免本地 HTTP 自托管异常。
- 图片 `loading="lazy"` 对首屏顶部账户头像、登录方式图标不做延迟，避免首屏闪烁；其余列表与弹窗头像均按需加载。


## 4. 部署后线上复验（2026-12-30，版本 `1.0.0` / commit `4ff6b72`）

- `/api/health` 返回 `status=ok`、`version=1.0.0`、`commit=4ff6b72`、`database.ok=true`，GET 与 HEAD 均 200，`Cache-Control: no-store`；`verify-release.sh` 版本核对通过并把构建信息写入线上部署日志。
- 线上 `/u/badhope` 1440 / 390 / 320：关注按钮初始「关注作者」、`aria-pressed=false`，`/api/card/follow-state` 返回 200，无横向溢出、无 pageerror；axe 1440 / 390 均为 0 违规。
- 线上首页游客 1440 / 390：`最近互助` 读取真实 `/api/card/activity/recent`（6 条），桌面侧栏卡片与移动默认折叠区正常展开，无横向溢出、无 pageerror；axe 均为 0 违规；320 首页与作者页无横向溢出。
- 线上真实登录态（生产会话直连真实后端/数据库）：首页 1440、项目详情关注后、我关注的作者弹窗、通知中心 1440 的 axe 均为 0 违规；关注/取关真实写入并恢复原状，临时验收数据已清理。
- 线上 `/p/badhope/starbridge` 200；首页资源 `index-DrUlTXiK.js`；公开接口 `/api/card/activity/recent` 缓存头 `public, max-age=30, stale-while-revalidate=30`，不含任何用户 ID；未登录关注/关注列表均 401。


## 5. Batch 5 线上真实状态复验（2026-12-31，版本 `1.0.0`）

> 本轮收口后补充：全站 CSP、通知按项目聚合、分组查询索引与真实线上状态复核记录；具体截图与数据见交付说明与项目记忆卡。

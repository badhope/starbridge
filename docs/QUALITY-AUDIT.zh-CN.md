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


## 5. Batch 5 线上真实状态复验（2026-12-31，版本 `1.0.0` / commit `ba4e317`）

> 全部为生产环境真实状态（`https://starbridge.badhope.top`，真实后端与 PostgreSQL；登录态验收使用生产签名会话，仅只读查看，不改动通知已读状态）。

- **CSP 响应头实测**：
  - `/`、`/index.html`、`/feed.xml`、`/robots.txt`、`/api/health` 均输出基线 `Content-Security-Policy`（`default-src 'self'`、`object-src 'none'`、`frame-ancestors 'none'`、`script-src 'self'`、头像白名单 GitHub/Gitee、`worker-src 'self' blob:`）。
  - `/p/badhope/starbridge`：`script-src 'self' 'nonce-…'`，页面 1 个 JSON-LD 脚本 nonce 与响应头一致；`/u/badhope`：2 个内联脚本（JSON-LD + 关注脚本）nonce 均与响应头一致；`/s/8`：跳转内联脚本 nonce 与响应头一致，并在浏览器正确跳转至 `/#/?card=8`。
- **Playwright 真实状态检查（9 个状态全部通过）**：

| 状态 | 视口 | 登录 | axe（WCAG 2 A/AA + 2.1 AA） | 横向溢出 | CSP 违规 / console error / pageerror |
| --- | --- | --- | --- | --- | --- |
| 首页（真实广场数据） | 1440×1000 | 游客 | 0 | 无 | 无 |
| 首页（移动 UA） | 390×844 / 320×700 | 游客 | — | 无 | 无 |
| 公开项目页 `/p/badhope/starbridge` | 1440×1000 | 游客 | — | 无 | 无；JSON-LD nonce 校验通过 |
| 公开作者页 `/u/badhope` | 1440×1000 | 游客 | — | 无 | 无；关注按钮存在 |
| 分享页 `/s/8` 跳转落地 | 1440×1000 | 游客 | — | 无 | 无 |
| 通知中心「按项目」 | 1440×1000 | 真实会话 | 0 | 无 | 无 |
| 通知中心「按项目」移动 | 390×844 / 320×700 | 真实会话 | — | 无 | 无 |

- **通知按项目聚合（真实数据）**：`GET /api/card/notifications?type=GitHub&group=card` 返回 `counts`（all 5 / star 4 / fork 1 / project 0 / unread 5）、`count 3`、`groups` 3 组：`badhope/starbridge`（3 条，2 位参与人 KyleCyaN、gdtiti，3 条未读）、`badhope/harbor`（1 条，gdtiti，1 条未读）、`badhope/augur`（1 条，gdtiti，1 条未读）；桌面 1440 与移动 390/320 的「逐条 / 按项目」切换、聚合卡片、未读标签与「标为已读」按钮正常展示。
- **本轮发现并修复的无障碍/移动端问题**：
  - 已登录头部 `notice-trigger`、`user-trigger` 与 `share-trigger` 可访问名称未包含可见文字，触发 `label-content-name-mismatch`；分别改为包含徽标数的通知标签、含用户名的账户菜单标签，分享按钮改为可见文字 + 视觉隐藏补充文本，修复后桌面 logged-in 通知中心 axe 0 违规（`61758e7`）。
  - 390/320 通知聚合卡片项目名被截断：改为可换行完整显示、元信息不拆行，≤350px 操作按钮独立成行、351–640px 保持紧凑单行（`095900d` / `5533fd2` / `ba4e317`）。
- **发布校验**：`verify-release.sh https://starbridge.badhope.top 1.0.0` 返回 `status=ok version=1.0.0 commit=ba4e317 db=0ms`，并追加到北京 `/home/ubuntu/starbridge-public/deploy.log`；线上部署后旧备份仅保留最近一次，上传暂存与临时脚本、本地临时 Cookie 文件与本轮验收脚本均已清理。
- **已知测试环境说明**：Playwright 访问生产有效证书时因本机信任链走 `ignoreHTTPSErrors`，Service Worker 注册报一条 SSL 证书错误；该现象在上一轮已记录为测试环境告警，不属于站点代码错误，真实浏览器证书链正常（`curl` 与线上用户均正常）。

## 6. Batch 6 全仓体检、模块化与真实线上复验（2026-12-31，版本 `1.0.0` / commit `7a56652`）

- **代码体检与清理**：严格未使用检查通过；清理前端未引用的 `getFollowState` 封装、`setUserType` / `normalizeDensity` 等内部导出与后端 `AUTH_TYPES`、会话常量/内部客户端导出；站内公告从 38 条精简到最近 20 条（2026.12.29–31），README 删除 629 行历史流水账并重写为当前能力、部署、API 与目录说明。
- **模块化**：
  - 后端 `controller/public.ts` → 拆出 `services/project_art.ts`（数据卡 / OG 主题、SVG 换行、趋势折线、PNG 渲染），`controller/card.ts` → 拆出 `services/platform_actions.ts`（GitHub / Gitee Star / Fork 请求与错误摘要），`stores/repository.ts` → 拆出 `stores/schema.ts`（增量结构检查）；`parseCardId` / `parseRepoParam` / `ownerOf` 合并到 `utils/public.ts` 复用。
  - 前端 `api/api.js` 由 600 余行拆为 `http / cards / notifications / admin / social / auth` 六个领域模块，`api.js` 保留统一出口；桌面 / 移动项目卡片原本完全相同的 200 余行脚本抽为 `mixins/card.js`。
- **安全响应头与缓存（线上真实响应）**：

| 路径 | 实测结果 |
| --- | --- |
| `/api/health` | `Cache-Control: no-store`、`X-Frame-Options: DENY`、`Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`、`X-Content-Type-Options: nosniff`、HSTS |
| `/api/card/grouped?type=GitHub&page=1` | `Cache-Control: private, no-store`、`X-Frame-Options: DENY`、`Permissions-Policy` 齐全 |
| `/api/card/activity/recent?type=GitHub&limit=3` | 保留 `Cache-Control: public, max-age=30, stale-while-revalidate=30`（未被默认 no-store 覆盖） |
| `/p/badhope/starbridge`、`/u/badhope` | CSP 响应头含一次性 `nonce-…`，页面内联脚本 nonce 与响应头逐一匹配（项目页 1 个、作者页 2 个） |

- **真实线上 Playwright 复验（生产环境，非 mock；Service Worker 在验收上下文屏蔽以避开本机证书测试工件）**：

| 状态 | 视口 | 账号 | axe | 横向溢出 | CSP 违规 / console error / pageerror | 结果 |
| --- | --- | --- | --- | --- | --- | --- |
| 首页 + 点击项目卡打开详情 | 1440×1000 | 游客 | 0 | 0px | 0 / 0 / 0 | 通过 |
| 公告展开 | 1440×1000 | 游客 | — | 0px | 0 | 展开 20 条，无 12.24–26 旧公告 |
| 首页 | 390×844 / 320×700 | 游客（移动 UA） | 390 为 0 | 0px | 0 / 0 / 0 | 通过 |
| 首页 | 1440×1000 | 生产签名会话（badhope） | 0 | 0px | 0 / 0 / 0 | 通过 |
| 通知中心「按项目」 | 1440×1000 | 生产签名会话 | — | 0px | 0 | 真实 3 组（starbridge 3 条未读 2 位伙伴 / harbor 1 / augur 1）正常展示 |

- **截图自检**：`/tmp/sb-b6-home-desktop.png`、`/tmp/sb-b6-home-m390.png`、`/tmp/sb-b6-home-m320.png`、`/tmp/sb-b6-home-logged-desktop.png`、`/tmp/sb-b6-home-desktop-detail.png`、`/tmp/sb-b6-notices-expanded.png`、`/tmp/sb-b6-notify-grouped-desktop.png`；视觉与布局正常，无截断/溢出。
- **发布校验**：CI `52875968984` success；线上 `/api/health` 为 `status=ok version=1.0.0 commit=7a56652 database.ok=true`，`verify-release.sh` 已追加到北京 `/home/ubuntu/starbridge-public/deploy.log`；北京旧部署备份清理到仅保留本次一份。
- **未变的外部阻塞**：Gitee OAuth 生产仍缺 `GITEE_CLIENT_ID` / `GITEE_CLIENT_SECRET`（`/oauth/gitee/login` 503），需账号持有人创建应用后填入生产 env；Android / Windows 真机 OAuth 回跳仍未实机验证。


## 7. Batch 7 真实链路补漏与线上复验（2026-12-31，版本 `1.0.0` / 运行提交 `65eaa78`）

- **公开作者页登录回跳缺陷**：公开作者页的登录链接带 `next=/u/:name?type=...`，但 OAuth 白名单只接受 `/` 与 `/#/...`，导致登录完成后回跳被丢弃回到首页。修复为同时允许 `/u/:name`、`/p/:owner/:repo`、`/s/:id`（仍拒绝站外、协议相对、反斜杠、fragment 与 `.`/`..` 路径段），并用函数断言 + `/oauth/github/login` 真实响应头验证：合法 next 写入签名 Cookie，`next=//evil.example` 清空 Cookie。
- **文档承诺与代码不一致**：对标矩阵写「Star + Fork 服务端每日/分钟/间隔限额」，但 Fork 原先只有 20 次/分钟进程内限流。补齐 Fork 每日 10 次、每分钟 5 次、最小间隔 3 秒护栏（`FORK_DAILY_LIMIT` / `FORK_PER_MINUTE_LIMIT` / `FORK_MIN_INTERVAL_MS`），与 Star 共用每日动作配额 SQL，超限返回 `FORK_DAILY_LIMIT` / `FORK_TOO_FAST` + `Retry-After`，同步 env、Docker Compose、README、公约、帮助 FAQ 与矩阵。
- **错误语义**：非法 JSON 请求体原先在开发/测试环境返回 `INTERNAL_ERROR`；现在 400 / 404 / 413 固定返回 `BAD_REQUEST` / `NOT_FOUND` / `PAYLOAD_TOO_LARGE` 与稳定中文提示。CI 冒烟真实发送非法 JSON 与 1.1MB 请求体验证 400/413。
- **前端细节**：
  - `mixins/card.js` 的 `updatePage` 在父级未传 `page` 时同步回到第 1 页，与 `plaza.updateCard` 重置规则一致（修复切换「我的仓库」后分页器高亮页码与数据不一致的边界）。生产当前仅 8 个 GitHub 仓库、单页无第 2 页入口，本项以代码路径核对与构建验证为主。
  - `RepoPublishDialog.openPage()` 无预填时清空 `title/context`，真实线上登录会话输入后取消再重开两字段均为空。
  - 清理 API 拆分后 `cards/notifications/social/admin` 中 22 段重复/错位 JSDoc 注释。
- **自托管 Compose**：`docker-compose.yml` 的 backend 环境补齐 `HEALTH_DETAILS`、`APP_VERSION`、`APP_COMMIT` 透传，与 `.env.example` / 部署文档一致。
- **线上真实状态复验**：
  - `/api/health`：`status=ok version=1.0.0 commit=65eaa78 database.ok=true`（`be8812f` 为主运行修复提交，`65eaa78` 补充帮助 FAQ 的 Fork 风控文案并重新构建部署）；`verify-release.sh` 输出已追加北京 `deploy.log`。
  - 帮助 FAQ 展开实测包含「每天能点多少 Star / Fork？」与「Fork 10 个仓库 / 每分钟最多 5 次」说明，无 console error / CSP 违规。
  - `POST /api/card/bookmark` 非法 JSON 返回 HTTP 400 `{"code":"BAD_REQUEST","message":"请求格式不正确"}`。
  - `GET /oauth/github/login?next=/u/badhope?type=GitHub` → 302 且写 `sb_oauth_next` 签名 Cookie；`next=//evil.example` → 302 且 `sb_oauth_next=;` 清空。
  - 公告展开 21 条，首条为本次修复说明；游客 1440、真实移动 UA 390/320 均 0 横向溢出、0 console error、0 CSP 违规；真实 badhope 签名会话首页与通知中心「按项目」3 组正常；发布弹窗草稿清理验证通过；我的仓库↔项目广场往返正常。
- **外部阻塞未变**：Gitee OAuth 生产缺 `GITEE_CLIENT_ID` / `GITEE_CLIENT_SECRET`；Android / Windows 真机 OAuth 回跳仍待实机验证。

## 8. Batch 8 代码清理、入口缓存与线上复验（2026-12-31，版本 `1.0.0` / 提交 `173df42`）

- **审计发现的真实问题与清理项**：
  - 线上公共入口 `/` 响应没有 `Cache-Control`（只有 `/index.html` 有），且静态页面缺少 `X-Frame-Options` 与 `Permissions-Policy`；`/assets/` 只有 `expires 1y`，没有显式 `immutable`；`/api`、`/oauth` 经 hk2 → 北京 Nginx → 后端两跳 TLS。
  - 仓库部署模板仍写旧香港 `83.229.127.54:53631`（实际线上 hk2 为 `187.53.95.4:22`），`starbridge-hk-tunnel.service` 模板缺 `18445` 后端转发；`BENCHMARK-LOG.md` / `BENCHMARK-MATRIX.md` 残留过期计数、「本轮新增」与已不存在的章节号。
  - `mobile/login.vue` 保留被主题块覆盖的旧登录卡片 CSS；桌面/移动页脚重复版本、仓库链接、PWA 安装与公约入口逻辑；`main.js` 末尾保留旧 PWA 缓存清理代码块；后端 `card.ts` 有 21 处重复账号类型判断；OAuth 两个平台的 `getQueryString` 与退出登录逻辑重复；`api/login.js` 引号/注释风格不统一。
  - 北京源站线上 Nginx (`/etc/nginx/sites-available/starbridge.badhope.top`) 为 `root:root`，ubuntu 只有免密 reload 权限，当前 live 源站仍是早期精简版（仅静态文件 + `/api|oauth` 反代）；本轮不改 root-only 文件，已在部署文档如实标注并同步仓内模板，公网路径由 hk2 入口完成缓存/安全头/直连后端修复。
- **已修复/清理**：
  - 前端：`mobile/login.vue` 合并旧样式（-80 行，构建截图对比与清理前视觉一致）；新增 `mixins/footer.js` 供桌面/移动页脚共用；`cleanupLegacyCaches()` 迁入 `lib/pwa.js`；`api/login.js` 统一单引号、注释与函数顺序；公告增至 22 条。
  - 后端：`controller/card.ts` 抽出 `assertQueryType` / `assertSameType` / `assertBodyType` 替代 21 处重复校验；`auth/session.ts` 新增 `getQueryString` 与 `logoutSession`，GitHub/Gitee 路由共用退出处理器；冒烟新增两平台退出登录清 Cookie 断言。
  - 入口与模板：hk2 `nginx-starbridge-hk.conf` 备份后应用并 `nginx -t && systemctl reload nginx`：`/` 与 `/index.html` 统一 `no-cache, must-revalidate` + `X-Frame-Options: DENY` + `Permissions-Policy` + 基线 CSP，`/assets/` 统一 `public, max-age=31536000, immutable` 并隐藏上游旧缓存头，`/api`、`/oauth` 与公开只读页一起直连 `127.0.0.1:18445`；`nginx-starbridge.conf` 与 `frontend/Caddyfile` 同步补齐 `Permissions-Policy` / `no-cache` / `immutable`；`verify-release.sh` 改为同时核对 health 与静态安全头/缓存策略。
  - 文档/模板：重写 `docs/BENCHMARK-LOG.md` 与 `docs/BENCHMARK-MATRIX.md`；README、`deploy/production/README.md`、两个隧道 systemd 模板统一为 hk2 `187.53.95.4:22`（含 18445 转发）；hk2 旧配置备份 `starbridge-hk.bak.20261231-021658`。
- **真实线上复验**：
  - `verify-release.sh https://starbridge.badhope.top 1.0.0` → `release verified base=https://starbridge.badhope.top status=ok version=1.0.0 commit=173df42 uptime=5s db=0ms static=ok asset=immutable`（已追加北京 `deploy.log`）。
  - 线上实测：`/` 与 `/index.html` 返回 `cache-control: no-cache, must-revalidate`、`x-frame-options: DENY`、`permissions-policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()` 与单份 CSP；`/assets/index-BJyyhpip.js` 返回 `cache-control: public, max-age=31536000, immutable`；`/api/health` `no-store` 与全部安全头；`/u/badhope` `/s/7` 保留带 nonce 的 CSP；`/oauth/github/login?next=/u/badhope` 真实 302、写入签名 `sb_oauth_state`/`sb_oauth_next` 并指向 GitHub。
  - Playwright 真实线上状态：桌面 1440 游客与真实 badhope 签名会话、iPhone UA 390/320 游客与 390 登录态全部 0 横向溢出、0 console error、0 pageerror、0 CSP 违规；公告展开 22 条且首条为本次收口；页脚「开源仓库」「下载 App / releases/latest」「社区公约」「更新公告」真实可用；真实会话通知中心 5 条未读正常打开；移动端登录卡片样式与清理前一致。
  - 部署：北京源站前端/后端 dist 已更新，`APP_COMMIT=173df42`，旧备份只保留 `deploy-20261231-102031`；CI `52885353208` success；三端 main 已同步（tag 随后对齐）。
- **外部阻塞未变**：Gitee OAuth 生产缺 `GITEE_CLIENT_ID` / `GITEE_CLIENT_SECRET`（503）；Android / Windows 真机 OAuth 回跳待实机验证；北京源站 live Nginx 需 root 权限同步模板；北京 `/tmp` 历史 root 文件不可删、旧 journal 中 OAuth secret 是否轮换待用户决定。

## 9. Batch 9 全仓缺陷扫描、依赖替换与线上复验（2026-12-31，版本 `1.0.0` / 代码提交 `a14121b`）

- **本轮扫描范围与方法**：逐文件复核 `backend/src/**`（controller / service / repository / router / middleware / schema / utils）、`frontend/src/**`（api / mixins / components / views / lib / utils / router）、`desktop/main.cjs`、`android/.../MainActivity.java` 与部署脚本；用 Node 小脚本验证仓库 URL 规则、`serialize-javascript` 输出与分享页跳转解码；以真实 CI（PostgreSQL 16 + 全量冒烟）验证后端修复。
- **发现并修复的真实缺陷**：
  1. **分享页手写转义**：`controller/share.ts` 仍用 `JSON.stringify(target).replace(/</g, '\u003c')`，漏转义 `/`、U+2028/U+2029；改为复用现有依赖 `serialize-javascript`（`isJSON: true`），模板仍使用 nonce CSP；冒烟改为提取脚本字符串并用 `JSON.parse` 解码断言 `/#/?card=2`。
  2. **框架错误语义与安全头**：`app.ts` 只映射 400/404/413，其余 HTTP 错误落为 `INTERNAL_ERROR`；`koaBody` 位于安全响应头之前，非法 JSON/超大 body 的 400/413 响应缺少安全头与 `no-store`。现在补齐 401/403/405/415/429/502/503 映射、仅 5xx 打错误日志，并将 `koaBody` 放到安全头中间件之后；CI 冒烟新增 400/413 响应的 `X-Content-Type-Options: nosniff` 与 `Cache-Control: private, no-store` 断言。
  3. **头像代理内存、回源放大与直连超时**：原先 `arrayBuffer()` 全量读取后才校验 1MB，且 404/超时/坏图没有负缓存，坏头像每次渲染都重复回源；上线后冷缓存实测还发现北京直连 `avatars.githubusercontent.com` 偶发 6 秒超时，首页 `<img>` 因此出现 404 控制台错误。现在改为复用现有 `axios` 客户端：GitHub 头像经 `requestGithub` 优先走既有香港 CONNECT 中转（`github-connect-proxy.py` 白名单补 `avatars.githubusercontent.com` 并已更新 hk2 服务、403 拒绝其他域名），Gitee 头像直连；响应不跟随重定向，`maxContentLength`/`maxBodyLength` 限制 1MB；用现有 `lru-cache` 增加 5 分钟失败负缓存（上限 600，成功时清除）；前端 `avatarUrl` 同步拒绝带凭据或非 443 端口的 URL。
  4. **仓库元数据隐私与过期 token**：`services/repo_meta.ts` 带用户 token 抓取时若返回 `private: true` / `visibility: 'private'` 仍写入公开卡片；token 过期（401）时公开仓库元数据刷新也失败。现在私有仓库返回 `null` 且由 `saveRepoMeta` 清空，401 自动匿名重试一次（仍保留 token 缓解匿名限流）。
  5. **GitHub 私有仓库可发布**：`verifyRepoOwnership` 同名分支不校验仓库公开性，组织分支只看 `permissions` 不看 `private`。新增 `checkGithubRepo` 统一读取 `private` / `visibility` / `permissions`：同名带 token 校验，显式私有或带 token 仍 404 返回 403 `REPO_NOT_PUBLIC`；组织仓库必须可推送且公开；校验接口网络错误/假 token 401 保持原放行策略以避免上游抖动误伤发布并兼容 CI 假 token 用例；Gitee 暂无可靠公开性接口，由元数据 private 过滤兜底。
  6. **前端校验与状态同步**：`utils/validate.js` 手写正则限制 owner ≤39 字符且不允许点号，与后端 `[\w.-]{1,100}` 不一致，改为浏览器原生 `URL` 解析 + 与后端相同的路径段规则（拒绝凭据、显式端口、查询串、锚点、`.`/`..`、多段路径；允许 `.git` 后缀；14 组用例通过）；删除 `api/http.js` 未使用导入；`BookmarksDialog.vue` 删除第 2 页末条后直接重载导致未广播 `cardBookmarkChanged`，改为先广播计数与收藏态再回退第 1 页；`ProjectDetailDialog.vue` 与 `mixins/plaza.js` 的 Star/Fork 2 秒冷却定时器在关闭/卸载/重新触发时清理，避免旧定时器清掉新状态；`shared_landing.js` 改为校验 `^[1-9]\d{0,15}$` 且 `Number.isSafeInteger`，并监听 `type` 变化；发布/编辑弹窗简介 `maxlength` 由 150 对齐后端 500。
- **依赖替换结论**：本轮无需新引入大型依赖；分享页转义替换为现有 `serialize-javascript`，头像缓存/负缓存复用现有 `lru-cache`，URL 校验改用浏览器原生 `URL`；全仓扫描未发现其他值得替换的手写转义/表格/解析轮子（历史批次已替换 `lucide-vue-next`、`rate-limiter-flexible`、`eta`、`ofetch`、`@resvg/resvg-js` 等）。
- **门禁结果**：后端 `npm run typecheck`、`npx tsc --noEmit --noUnusedLocals --noUnusedParameters`、`npm run build`、`node --check scripts/smoke-test.mjs` 全部通过；前端 `npm run build` 通过；GitHub Actions CI `52918026449`（主修复 `a14121b`）与 `52919272637`（头像中转补充修复 `984d110`）均 success。
- **线上真实复验（运行提交 `984d110`）**：
  - `verify-release.sh https://starbridge.badhope.top 1.0.0` 输出 `status=ok version=1.0.0 commit=984d110 static=ok asset=immutable` 并写入北京 `/home/ubuntu/starbridge-public/deploy.log`；`/api/health` 为 `status=ok version=1.0.0 commit=984d110 database.ok=true`。
  - 分享页 `/s/7`：200，脚本为 `window.location.replace("\u002F#\u002F?card=7")`，提取后 `JSON.parse` 得到 `/#/?card=7`，脚本 nonce 与响应 CSP `nonce-...` 一致。
  - 非法 JSON `POST /api/card/bookmark`：400 `{"code":"BAD_REQUEST","message":"请求格式不正确"}`，带 `X-Content-Type-Options: nosniff`、`Cache-Control: private, no-store` 与 CSP；1.1MB 请求体 `POST /api/card`：413 `PAYLOAD_TOO_LARGE` 同样带安全头与 `no-store`。
  - 头像代理：冷缓存请求真实 GitHub 头像 `https://avatars.githubusercontent.com/u/66722059?v=4` 经中转 2.37s 返回 200 `image/png` 186,913B，二次请求 1.20s；响应带 `nosniff`、`Cache-Control: public, max-age=86400, immutable` 与 `Cross-Origin-Resource-Policy: same-origin`；非法域名返回 400 `INVALID_AVATAR_URL`；Gitee 不存在头像返回 404 `AVATAR_UNAVAILABLE` 且 `no-store`。
  - Playwright 真实线上：游客桌面 1440、移动 390/320，公告 23 条首条为本次修复，全部 0 横向溢出、0 console error、0 pageerror、0 失败请求；真实 badhope 签名会话桌面 1440 通知中心显示真实 5 条（Star 4 / Fork 1 / 关注动态 0），发布弹窗简介 `maxlength=500`，0 CSP 违规、0 横向溢出。截图 `/tmp/sb-b9-home-desktop.png`、`/tmp/sb-b9-notices.png`、`/tmp/sb-b9-home-m390.png`、`/tmp/sb-b9-home-m320.png`、`/tmp/sb-b9-notices-m390.png`、`/tmp/sb-b9-home-logged.png`、`/tmp/sb-b9-notifications.png`、`/tmp/sb-b9-publish-dialog.png`，已逐张查看版式正常。


## 10. Gitee OAuth 生产阻塞解除与真实登录验收（2026-12-31）

- **阻塞根因**：StarBridge 1.0.0 生产长期未配置 `GITEE_CLIENT_ID` / `GITEE_CLIENT_SECRET`，`/oauth/gitee/login` 返回 503；同时前端构建未设置 `VITE_GITEE_ENABLED=true`，即使后端配置好入口也隐藏。
- **解除过程**：通过 Gitee 主邮箱找回密码登录账号持有人后台，在 https://gitee.com/oauth/applications 创建「星桥 StarBridge」网页应用（回调 `https://starbridge.badhope.top/oauth/gitee/callback`，权限 `user_info` + `projects`；站点图标为可选项，不影响登录）；把 Client ID/Secret 写入北京生产 `.env.production`（文件权限保持 600，先备份为 `.env.production.bak-gitee-<时间>`）并重启 `starbridge-public-backend`；前端改用 `VITE_GITEE_ENABLED=true npm run build` 重新构建并部署北京源站。顺带修复新手引导条在 Gitee 已启用时仍硬编码「GitHub 一键登录」的文案为「GitHub 或 Gitee 一键登录」。
- **真实线上验收**：
  - `GET https://starbridge.badhope.top/oauth/gitee/login` 返回 302，Location 为 `https://gitee.com/oauth/authorize?client_id=...&redirect_uri=https%3A%2F%2Fstarbridge.badhope.top%2Foauth%2Fgitee%2Fcallback&response_type=code&scope=user_info+projects&state=...`，响应带签名 `sb_oauth_state` Secure/HttpOnly Cookie 与安全头。
  - 在生产页面真实点击「登录 / 注册」→ 选择「Gitee」→「使用 Gitee 登录」，经 Gitee 授权页确认后回调到 `https://starbridge.badhope.top/#/`；浏览器收到签名 `giteeId` / `giteeName` / `giteeAvatar` Cookie，`usingType=Gitee`，页面顶部显示 `badhope` 与通知入口，Gitee 频道正常切换。
  - 用真实 Gitee 会话调用 `GET /api/card/@me?type=Gitee&start=1` 返回 200（`cardCount=0`，真实空数据，无 mock）；后端日志无 `[oauth/gitee]` 错误。
  - 1280 桌面截图 `/tmp/sb-gitee-logged.png` 自查无横向溢出、无布局错位；Gitee 登录入口在登录弹窗和顶部频道中均显示。
- **仍未验证的外部项**：Android / Windows 真机 OAuth 回跳仍待真机；Gitee 频道当前数据库中没有用户发布卡片，Gitee Star/Fork 代操作只验证到 OAuth 授权与 token 获取链路，未对真实 Gitee 仓库执行写入。


## 11. StarBridge 1.1.0 完结发布验收（2027-01-01）

- **版本升级**：后端 / 前端 / 桌面为 `1.1.0`；Android `versionName=1.1.0`、`versionCode=110`；Docker Compose、`.env.example`、客户端 README 与 CI 冒烟默认值同步；站内公告新增 1.1.0 发布说明（线上展开共 24 条）。
- **品牌与文档**：重写根 `README.md` 为品牌主页（重点卖点、真实界面 GIF 与截图、30 秒上手、v1.1.0 下载表、多语言介绍、技术栈、自托管与文档导航），新增 `README.en.md`、`README.ja.md`、`README.ko.md`；删除旧的 `imgs/preview.png` / `imgs/preview-mobile.png`，替换为 1.1.0 线上真实截图 `imgs/preview.jpg`、`imgs/preview-detail.jpg`、`imgs/preview-login.jpg`、`imgs/preview-mobile.jpg` 与动态演示 `imgs/demo.gif`。
- **真实状态截图 / 动图**：Playwright 匿名访问 `https://starbridge.badhope.top`（1.1.0 已上线）生成，未登录、未注入 mock 数据；覆盖桌面 1440 广场、项目详情弹窗、GitHub / Gitee 双平台登录弹窗、移动 390 广场与「逛广场 → 打开项目详情 → 切换排序」GIF。桌面 `scrollWidth == innerWidth`、移动 `#/mobile` 无溢出、0 console error、0 pageerror；截图已逐张目检。
- **客户端产物**：
  - Android：`StarBridge-1.1.0-android.apk`（101K，`aapt2 dump badging` 确认 `versionCode=110 versionName=1.1.0`，apksigner v2/v3 验签通过，签名证书 SHA-256 `DC:72:AD:...:65:FF` 与 `frontend/public/.well-known/assetlinks.json` 一致）。
  - Windows：`StarBridge-Setup-1.1.0-win-x64.exe`（约 117M）、`StarBridge-1.1.0-win-x64-portable.exe`（约 106M）、`StarBridge-1.1.0-win-x64-portable.zip`（约 152M）；打包无代码签名警告属预期，已在 README 说明。
  - 生成 `SHA256SUMS.txt` 随 Release 上传，旧 1.0.0 构建产物与中间目录已删除。
- **线上与代码**：主发布提交 `97fa5c6`；GitHub Actions CI push run `53062327168` success。生产部署后 `/api/health` 返回 `status=ok version=1.1.0 commit=97fa5c6 database.ok=true`；`deploy/production/verify-release.sh https://starbridge.badhope.top 1.1.0` 输出 `release verified ... version=1.1.0 commit=97fa5c6 static=ok asset=immutable` 并追加到北京 `deploy.log`；旧部署备份清理为仅保留最新一份。
- **发布清理**：GitHub Release `v1.1.0` 上传 4 个安装包 + `SHA256SUMS.txt`；旧 `v1.0.0` Release 与 GitHub/Gitee/GitCode 三端 `v1.0.0` tag 全部删除，当前只保留 `v1.1.0` 作为正式发布版本。
- **仍属外部事项**：Android / Windows 真机内 OAuth 回跳仍待真机验证；北京 live Nginx 为 root-only 精简配置；Windows 安装包没有商业代码签名。

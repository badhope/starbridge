# StarBridge 开源对标日志

> 按《StarBridge 开源对标学习计划》逐个克隆、逐模块对照；只吸收做法，按 StarBridge 自己的命名、架构与品牌重写，不复制源码/文案/图标。参考仓统一浅克隆到仓库外的 `benchmarks/`，笔记见 `benchmarks/notes/*.md`（工作目录，不提交进公开仓）。

## 总体约定

- 参考仓只读，先记录 commit 与许可证，再读代码。
- 每轮至少产出一份对照笔记、一组高价值补齐项、可复现验证与文档更新。
- 参考仓有用但不适合当前定位的（例如 EachStar 的星币/悬赏、Star History 的 GitHub GraphQL 抓取），记录为「拒收/后续 P2」，不硬塞。
- 不引入自动刷 Star、批量回赞、买星、付费加权等破坏社区定位的能力。

## 2026-12-30 · Wave 1 + Wave 2 首批

### 已克隆与对照

| 参考仓 | Commit | 许可证 | 笔记 | 结论 |
| --- | --- | --- | --- | --- |
| `FTLIKON/EachStar` | `203600d` | GPL-3.0 | `benchmarks/notes/FTLIKON__EachStar.md` | StarBridge 已是其符合定位能力的超集；星币/悬赏/交易不重新引入；补齐 Wave 2 的数据卡与贡献入口 |
| `anuraghazra/github-readme-stats` | `d650a91` | MIT | `benchmarks/notes/github-readme-stats.md` | 学 README 数据卡设计：上下文齐全、错误占位 SVG、缓存头、可访问性与主题参数 |
| `badges/shields` | `b99489b` | MIT / Apache-2.0 | `benchmarks/notes/shields.md` | 学参数白名单、XML 转义、nosniff/noindex、错误占位与缓存语义；不引入它的多皮肤服务 |
| `star-history/star-history` | `296d5c7` | MIT | `benchmarks/notes/star-history.md` | 学错误分类、缓存层次、历史图起点与 OG 信息密度；StarBridge 暂无历史快照，不伪造趋势曲线，记录为 P2 |
| `firstcontributions/first-contributions` | `f158fd8` | MIT | `benchmarks/notes/first-contributions.md` | 学把第一次贡献拆成可照做的小步骤、提前写常见报错；落地 StarBridge 自己的 `docs/CONTRIBUTING.md` |
| `codetriage/codetriage` | `b1041cb` | MIT | `benchmarks/notes/codetriage.md` | 学用复现/补充信息/review 等小任务接住新人；不做邮件派 issue 系统，补文档与外链直达 |
| `github/opensource.guide` | `89d10cb` | CC-BY-4.0（只学结构） | `benchmarks/notes/opensource-guide.md` | 学贡献指南与行为准则分层；新增 `docs/CONTRIBUTING.md`，不复制原文 |

### 本轮落地（StarBridge 自身）

1. **README 项目数据卡 `GET /card/:id.svg`**
   - 基于 Eta 模板 `project_card.eta` 自绘「子夜星图」品牌 SVG：星标 + `StarBridge 星桥`、GitHub/Gitee chip、仓库全名、两行推荐语/仓库简介、主语言色点、本站帮点、本站 Fork、平台 Star、平台 Fork、站点域名。
   - 支持 `?theme=light` 亮色 README 版本；不开放任意颜色/URL/logo 参数。
   - `role="img"` + `<title>` + `<desc>`；所有动态文本走 Eta 自动转义；`X-Content-Type-Options: nosniff`、`X-Robots-Tag: noindex, nofollow`；成功 120s + stale-while-revalidate 60s，404 占位 SVG 60s。
   - 与 `/badge/:id.svg` 同属公开只读入口，共用公开页限流；不泄漏 userId / 邮箱 / token。
2. **分享弹窗增加「README 数据卡」**
   - 分享项目时展示数据卡预览与 Markdown（`[![项目名 的 StarBridge 星桥数据卡](/card/:id.svg)](/p/owner/repo)`），可一键复制；与徽章并列，链接旁标注 `?theme=light` 亮色用法。
   - 分享弹窗桌面端补充 `max-height + overflow-y`，内容变高后小屏也能滚动到底。
3. **贡献入口（学自 first-contributions / codetriage 思路）**
   - 项目详情弹窗新增「点完 Star，也可以顺手参与一下」：GitHub 直达 good first issue 搜索结果、提 Issue、提 PR；Gitee 回退到 issues 列表，仍提供提 Issue / 提 PR 链接。
   - `/p/:owner/:repo` 公开项目页同步展示贡献入口与 README 数据卡，搜索引擎/README 访客也能顺手参与；所有链接指向官方平台，不抓取、不代操作。
4. **文档、公告与帮助同步**
   - README 增加数据卡与贡献入口的接口/说明；帮助 FAQ 补充数据卡用法、「点完 Star 之后还能做什么」与「第一次参与开源从哪里开始」；公告新增本轮更新。
   - 新增 `docs/CONTRIBUTING.md`：本地开发、测试、分支提交、PR、怎么写有用的 Issue、行为准则与安全，按 StarBridge 自己的流程写成，不复制参考仓库内容。

### Wave 4 对照（daily.dev / Forem / Discourse）

| 参考仓 | Commit | 许可证 | 笔记 | 结论 |
| --- | --- | --- | --- | --- |
| `dailydotdev/daily` | `0dd677b` | AGPL-3.0 | `benchmarks/notes/daily-dev.md` | 学 onboarding 先确认再改、bookmarks/阅读列表与显示偏好；落地项目收藏与广场显示密度；不引入资讯流抓取 |
| `forem/forem` | `e249916` | AGPL-3.0 | `benchmarks/notes/forem.md` | 学阅读列表与互动分离、只 join 现存内容、分页上限、通知唯一约束；落地收藏表/接口/分页 |
| `discourse/discourse` | `1f5183b` | GPL-2.0 | `benchmarks/notes/discourse.md` | 学游标分页、未读计数边界、通知合并与严格参数校验；用于收藏接口校验，通知聚合/举报治理记录 P2 |

### 本轮落地（Wave 4）

1. **项目收藏 / 稍后再看**（学自 daily.dev bookmarks / Forem reading list）
   - 新增 `user_bookmark` 表（复合主键 `type,user_id,card_id`，`ensureSchema()` 幂等建表）与接口 `GET /api/card/bookmarks`、`POST /api/card/bookmark`、`DELETE /api/card/bookmark`；写接口 60 次/分钟限流；所有接口校验登录、跨平台 403、非法 cardId 400、卡片不存在 404。
   - 只 join 现存 `cards`，仓库删除后列表与计数自动过滤；收藏列表按收藏时间倒序、10 条/页返回 `count/page/pageCount`；重复收藏幂等。
   - 详情/广场/`@me` 返回 `bookmarked`，`@me` 额外返回 `bookmarkCount`；项目详情新增收藏按钮，`MyOverview` 新增第 5 项「我的收藏」与 `BookmarksDialog`（打开详情 / 查看仓库 / 取消收藏 / 加载更多）。
2. **广场显示密度**（学自 daily.dev onboarding 的 density 偏好）
   - `PlazaTools` 新增「舒适 / 紧凑」切换，`lib/prefs.js` 负责 localStorage 读写与 `html[data-density]` 应用；全局紧凑样式收紧项目卡间距、压缩描述行数并隐藏次要官方简介，桌面/移动共用。
3. **帮助 / 公告 / 矩阵/文档**
   - 帮助 FAQ 新增收藏区别与显示密度问答；公告增至 27 条；README 新增第 29 节与接口表；`docs/BENCHMARK-MATRIX.md` 增加收藏与密度两行；Wave 4 三份笔记写入 `benchmarks/notes/`（不入公开仓）。

### Wave 4 补齐：通知中心（Forem / Discourse）

- 新增 `GET /api/card/notifications` 与 `POST /api/card/notifications/read`：基于现有 `user_star` / `user_fork` 事件聚合通知，不复制业务数据；支持 `all/unread/star/fork` 筛选、20 条/页分页、`counts` 与 `unreadCount`；不泄漏 `userId`。
- 已读状态参考 Forem/Discourse：`notifications_seen_at` 记录全部已读时间，`user_notification_read` 复合主键记录单条已读，二者取并集；单条标已读校验事件归属，非法格式 400、非本人/不存在 404；写接口 120 次/分钟限流。
- 前端 `NotificationCenter.vue`：桌面/移动铃铛按钮 + 未读角标、30 秒静默刷新（仅页面可见时）、筛选 tabs、单条/全部已读、加载更多，点开通知标已读并打开项目详情；帮助/公告/README/矩阵同步。
- 仍留 P2：举报/审核后台、信任等级（Discourse 的治理重型模块）；Forem/Discourse 的多类型聚合通知（当前 StarBridge 事件类型只有 Star/Fork，已按类型筛选与计数，不强行造新事件）。

### Wave 2–4 继续补齐：真实趋势数据卡与站内举报治理

- **star-history 趋势图落地**：`repository.getCardTrend(type, cardId, 14)` 直接由 `user_star`/`user_fork` 的 `created_at` 按北京时间自然日聚合最近 14 天新增，无事件日期补 0，不新建快照表也不伪造历史；`GET /card/:id.svg` 扩为 420×236，新增双折线（帮点琥珀、Fork 青绿）与「+N 帮点 · +M Fork」汇总，支持亮/暗主题与 404 占位；`GET /api/card/detail` 返回 `trend`，详情统计行与 `/p/` 公开页展示近 14 天数据，分享弹窗数据卡预览同步。拒绝 star-history 的 GitHub GraphQL 多仓排名与重型 satori 渲染链。
- **Discourse / Forem 举报治理落地**：新增 `card_report` 表（含项目标题快照、原因、说明、状态、处理备注、处理人；部分唯一索引保证同一用户同一项目仅一条待处理举报）与 `POST /api/card/report`（登录、原因白名单、`other` 必填说明、300 字上限、不能举报自己、重复 409、10 次/10 分钟限流）；仅管理员可用的 `GET /api/card/admin/reports` 与 `POST /api/card/admin/reports/:id/resolve`（`dismiss` 驳回 / `remove_card` 下架并结案同项目其他待处理举报），列表不返回用户 ID；`ADMIN_ACCOUNTS` 默认 `GitHub:badhope`；`GET /api/card/account` 与 `/@me` 返回 `isAdmin`。前端新增 `ReportCardDialog`（项目详情底部入口）与 `AdminReportsDialog`（桌面账户下拉 / 移动抽屉仅管理员可见入口，支持状态页签、备注、查看项目、驳回、下架、加载更多）。
- **边界**：信任等级 / 徽章等级不引入（与 StarBridge 纯互助核心关联低，避免游戏化刷量）；举报只走人工管理员处理，不自动下架、不公开展示举报人。

### Wave 2 收口：动态 1200×630 OG 分享图（star-history）

- 新增 `GET /card/:id/og.png`（支持 `?theme=light` 与 `?type=Gitee`，不存在返回 404 PNG 占位图）：`og_card.eta` 在同源数据上绘制 1200×630 横向版式（品牌星标、仓库名、作者、推荐语两行、四项统计面板、近 14 天真实帮点/Fork 折线、语言与站点页脚），使用 `@resvg/resvg-js` 渲染 PNG；响应 300 秒缓存 + SWR 300 秒，404 缓存 60 秒，nosniff + noindex；渲染失败记录日志并 302 回退 `/og-cover.png`。
- `/p/:owner/:repo` 与 `/s/:id` 的 `og:image` / `twitter:image` 改为动态图地址（`projectOgImageUrl`），尺寸声明保持 1200×630；Nginx / Caddy 现有 `/card/` 规则直接覆盖，无需改入口配置。
- 学 star-history 的「同源数据 + 错误占位 + 缓存」；不复刻金箔印章、手绘字体或 GitHub GraphQL 抓取。部署后端需 `npm ci --omit=dev` 安装 `@resvg/resvg-js`，宿主机需 Noto CJK 字体（本地与北京源站均已确认存在）。
- 验证：后端 typecheck/build/严格检查；冒烟新增 PNG 签名/IHDR 1200×630/亮色/404/缓存头/公开页与分享页动态 og:image 断言；模板渲染截图检查暗色与 404 版式。

### Batch 1：公开作者主页 `/u/:name` 与 Atom 订阅源 `/feed.xml`（Forem / daily.dev / Rubbish）

- **ST-B1 公开作者主页**：`repository.getPublicAuthorProfile` 按公开昵称大小写不敏感找到有现存卡片的作者，返回最近 100 个项目与全量聚合统计（不返回 userId）；`GET /u/:name`（`?type=Gitee`）服务端渲染 `author_page.eta`：作者头像/昵称、公开项目数/收到帮点/收到 Fork/平台 Star、项目卡片列表、canonical、OG、`ProfilePage + Person + ItemList` JSON-LD、Atom 发现；不存在/非法/跨平台返回 404 品牌页（`noindex, follow`、`no-store`）。项目详情作者名（`authorPageUrl`）与 `/p/` 公开页作者名链接到作者主页；`sitemap.xml` 增加作者页 URL；响应式补齐 390/320px 导航换行与单列项目卡。
- **ST-B2 Atom 订阅源**：`repository.getPublicFeedCards(30)` + `GET /feed.xml` 输出最新 30 个公开项目（`<feed xmlns=Atom>`、self/alternate link、id、published/updated、author name、语言 category、纯文本摘要）；`feed.eta` 由 Eta 自动 XML 转义；`application/atom+xml; charset=utf-8`、`nosniff`、`Cache-Control: public, max-age=300`；`partials/head_meta.eta` 与 `frontend/index.html` 加入 `rel=alternate` 自动发现。
- **路由配置**：仓库内 `deploy/production/nginx-starbridge*.conf` 公开只读正则加入 `/u/`、`/feed.xml`，`frontend/Caddyfile` 与 `frontend/vite.config.js` 的 Workbox `navigateFallbackDenylist` 同步排除；香港入口 Nginx 实际配置同步并 reload。
- **对比与拒绝**：学 Forem/daily.dev 的作者聚合页与 Rubbish/Forem 的订阅源；不引入粉丝数攀比、不让 Atom 输出未转义 HTML；关注/取关（ST-B3）留到 Batch 2。

### Batch 2：关注作者（Forem follows / daily.dev follow）

- **落地**：`user_follow` 表（幂等关注/取关、禁止自关注、CHECK `follower_id <> followee_id`）、`/api/card/follow-state`、`POST/DELETE /api/card/follow`、`GET /api/card/following`（10 位/页，只 join 有现存项目的作者）；作者主页关注数/关注按钮与项目详情 `authorFollow`；桌面账户菜单与移动账户抽屉的「关注的作者」入口与 `FollowingAuthorsDialog`。
- **学习与拒绝**：学 Forem/daily.dev 的关注关系与列表，不引入粉丝排行榜、不改变 1:1 Star 语义、不返回任何用户 ID；关注状态公开、点击关注需要登录。

### Batch 3：关注动态通知 + 最近互助动态（Forem 通知 / daily.dev 信息流）

- **落地**：通知类型 `project` 由 `user_follow` 与卡片创建时间实时派生（`project:<cardId>`，取消关注自动收起），`counts.project` 与 `project` 筛选、单条/全部已读兼容；公开最近互助接口 `GET /api/card/activity/recent` + `RecentActivity.vue`（桌面侧栏、移动默认折叠、空态/错误/懒刷新）。
- **边界**：只输出真实 Star/Fork 事件与公开昵称，不展示用户 ID；不复制业务数据。

### Batch 4：全站质量审计与运维健康信息

- **审计**：axe-core 4.14.1 检查 10 个状态 0 项 WCAG 2 A/AA 违规；320/390/1440 无横向溢出与 pageerror；补充懒加载、焦点环、全局安全头、公开页/通知/作者动态查询索引；记录见 `docs/QUALITY-AUDIT.zh-CN.md`。
- **运维**：`/api/health` 可配置 `HEALTH_DETAILS=1` 只读聚合，`verify-release.sh` 版本核对并记录部署日志。

### 验证记录

- Wave 1–3（提交 `22646e7`，已上线）：`npm run typecheck` / `build` / 严格未使用检查、`node --check smoke-test.mjs`、Eta 数据卡转义测试通过；前端构建 337.66 kB / gzip 118.84 kB；本地 Playwright 桌面/移动贡献入口、数据卡预览 420×196 与 Markdown、无溢出无 pageerror；CI run `52580460413` 通过；线上 `/card/7.svg`、`?theme=light`、404、公开页数据卡/贡献链接与 Playwright 验收通过。
- Wave 4（项目收藏 / 显示密度，本地验证）：
  - 后端：`npm run typecheck`、`npm run build`、`tsc --noEmit --noUnusedLocals --noUnusedParameters`、`node --check scripts/smoke-test.mjs` 通过；`ensureSchema()` 已包含 `user_bookmark` 建表；冒烟新增收藏鉴权、幂等、列表/详情/总览同步、取消归零、404/403 断言（CI 跑 PostgreSQL）。
  - 前端：`npm run build` 通过（主包 338.26 kB / gzip 119.06 kB，precache 20 entries 1607.49 KiB，未新增依赖）。
  - 本地 Playwright（vite preview + 接口 Mock，桌面 1440 / 移动 390）：密度切换 cozy → compact 生效、localStorage 持久化、刷新后保持；详情收藏按钮切换 已收藏、`POST/DELETE /api/card/bookmark` 调用正确；「我的仓库」总览「我的收藏」计数同步，收藏列表可打开详情与取消收藏，取消后空态与总览计数归零；桌面/移动无横向溢出、无 pageerror；截图 `/tmp/sb-wave4-compact.png`、`/tmp/sb-wave4-bookmarks.png`、`/tmp/sb-wave4-mobile-compact.png`。

### 仍缺 / 明确不引入 / 后续可选

- 已全部补齐的早期 P2：Star History 风格趋势图（已落地为近 14 天真实帮点/Fork 折线数据卡 + 详情 `trend` + 公开页 chip）、动态 1200×630 OG 分享图（`/card/:id/og.png`）、Forem / Discourse 通知中心（筛选、未读计数、单条/全部已读、角标）与站内举报 + 管理员治理台（`card_report` + `card-report` 流程）。
- 明确不引入（按 StarBridge 纯互助定位与安全边界）：信任等级/游戏化等级、星币/悬赏/付费加权、GitHub GraphQL 抓取与多仓对比排名、satori/金箔印章等重型 OG 资产、多租户与邮件通知偏好、自动刷 Star/批量回赞。
- 仍保留为后续可选（非缺口）：更细的作者主页/关注流、对象存储离线导出等，只有出现明确需求再做。

### Batch 5：一次性收口（通知按项目聚合 / 全站 CSP / 分组查询优化，2026-12-31）

- **通知按项目聚合（ST-C1）**：`getNotifications(..., group: 'card')` 用单条 SQL 按 `card_id` 聚合真实 Star/Fork/关注动态事件（`COUNT(*)`、`COUNT(*) FILTER (WHERE NOT read)`、`COUNT(DISTINCT actor_id)`、`ARRAY_AGG(...)[1]` 取最新事件），参与人另用一条 `card_id = ANY($4::bigint[])` 查询去重取名/头像（每组最多 5 位），避免 N+1；`markCardNotificationsRead` 用 `events/target/inserted` CTE 幂等写入 `user_notification_read` 并返回是否命中归属事件；控制器 `group` 非法值回退 `event`，`read` 新增 `cardId` 分支并复用 `parsePositiveBigInt`。前端 `NotificationCenter.vue` 新增「逐条 / 按项目」分段切换、聚合卡片、整组已读与直达详情，移动端保持无溢出。
- **全站 CSP（ST-C2）**：参考行业基线而非照搬某个仓库：后端 `utils/csp.ts` 生成基础策略，所有响应默认输出；`author_page.eta`、`share_page.eta`、`partials/head_meta.eta` 的内联脚本与 JSON-LD 带服务端每次渲染生成的 128-bit nonce，响应头 `script-src 'self' 'nonce-...'` 精确匹配；`style-src` 保留 `'unsafe-inline'` 兼容 Element Plus 运行时样式；头像白名单仅 GitHub/Gitee 官方头像域名（页面头像本就走 `/api/avatar` 同源代理）。香港入口与部署模板只给 SPA 静态页面加基线 CSP，不叠加到后端 `/p/` `/u/` `/s/` 页面，避免第二个无 nonce 的策略拦截内联脚本。
- **分组计数查询优化（ST-C3）**：`GROUPED_BASE_SELECT` 把 Star/Fork 相关子查询替换为 `LEFT JOIN (SELECT card_id, COUNT(*)::int ... GROUP BY card_id)`，并补 `(type, card_id)` 复合索引（`createTables.sql` 与 `ensureSchema()` 同步、冒烟断言），匹配按平台过滤的分组列表查询。
- **验收**：新增冒烟断言（分组结构/计数守恒/筛选回退、整组已读权限/归属/跨平台、CSP 头与 nonce 匹配、索引存在）；Gitee OAuth 仍为外部阻塞（需账号持有人在 Gitee 创建应用填入 Client ID/Secret），不以 mock 或假按钮绕过。

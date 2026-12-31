# StarBridge 持续迭代总计划与自主执行队列

> 唯一真源：后续新增/补齐能力按本文件队列推进，每完成一批就更新勾选、提交、三端同步、CI、部署验收与进度日志，不再等用户逐轮说「继续」。更新时间：2026-12-31。

## 0. 当前基线（已完成，不再重复造）

| 能力 | 落地摘要 | 验收/提交 |
| --- | --- | --- |
| 纯互 Star/Fork 核心 | 发布归属校验、真实登录、1:1 回赞提醒、每日/分钟/间隔风控、回赞配额 | 早期提交 + CI 冒烟 |
| 广场与项目详情 | 按作者分组/折叠、搜索、语言/主题筛选、4 种排序、详情弹窗、作者其他项目 | 早期提交 + Playwright |
| 分享与品牌 | `/s/:id`、`/p/:owner/:repo`、徽章、数据卡 420×236（近 14 天真实趋势）、动态 1200×630 OG 图、二维码、PWA Share Target、Android/Windows 壳 | `22646e7` / `5a9d883` / `d283729` |
| 收藏与密度 | `user_bookmark` + 我的收藏弹窗、舒适/紧凑密度本地持久化 | `f6325ef` |
| 贡献引导 | good first issue / Issue / PR 入口、`docs/CONTRIBUTING.md`、公约 | `22646e7` |
| 通知中心 | 收到 Star/Fork 通知、类型/未读筛选、单条/全部已读、顶栏角标、直达详情 | `6730dff` |
| 举报与治理台 | `card_report`、举报弹窗、管理员队列/驳回/下架（联动结案、留痕、不泄漏 ID） | `06d4402` 系列 |
| 对标收口 | `benchmarks/notes/INDEX.md`、M0–M6 全勾、不引入边界明确 | `7275104` |
| 全仓体检与模块化 | 旧导出/过期公告/README 旧流水账清理；后端拆 project_art / platform_actions / schema，前端 API 按领域拆分、卡片脚本抽共用 mixin；默认接口 no-store 与安全响应头加固 | `7a56652` / CI `52875968984` |

## 1. 自主推进规则

1. 每轮从下方队列取第一个未勾选的 P1 项（P1 全部完成后才做 P2），按「实现 → 后端 typecheck/build/严格未使用检查 → 前端 build → 本地/CI 测试 → 真实截图检查（桌面 1440、移动 390/320）→ 文档/公告/帮助同步 → 独立 commit → 三端 push → CI 通过 → 部署并线上复验 → 更新本文件勾选与执行日志 → 更新记忆」闭环完成。
2. 新需求必须落到真实代码、接口、页面、测试与可验收结果，不写只能挂在文档里的占位项。
3. 涉及数据库变更先同步 `backend/createTables.sql` 与 `ensureSchema()`，并在 CI 冒烟中覆盖权限、边界与清理表。
4. 不触碰其他项目资源；部署只动 StarBridge 北京源站与香港入口已有 Nginx 配置，失败必须回滚并保留旧版本可用。
5. 新增页面/功能必须自己截图检查（本地模板渲染或预览 + 线上真实页面），发现视觉问题先修复再交付。

## 2. 全量待办清单

| ID | 优先级 | 参考来源 | 能力 | 落点 | 验收标准 | 状态 |
| --- | --- | --- | --- | --- | --- | --- |
| ST-B1 | P1 | Forem 作者页 / daily.dev 创作者主页 | **公开作者主页** `/u/:owner`：服务端渲染作者头像/昵称、公开项目列表（带平台与本站统计）、汇总帮点/Fork、SEO/OG/JSON-LD，项目详情与公开页可点击作者进入，sitemap 收录，Gitee `?type=Gitee` | `backend/src/controller/public.ts`、新模板 `author_page.eta` + `public.css`、`repository.getPublicAuthorProfile`、`utils/public.ts`、`frontend ProjectDetailDialog.vue`、`project_page.eta`、Nginx/Caddy/PWA 路由 | 200 HTML 含作者、项目链接、canonical、OG、JSON-LD；不存在/非法返回 404 品牌页；sitemap 含作者页；公开项目页与详情有作者主页链接；桌面/移动无溢出、截图通过；冒烟断言 | [x] |
| ST-B2 | P1 | Rubbish/Forem Atom 订阅 | **公开 Atom 订阅源** `/feed.xml`：最新 30 个公开项目（标题、链接、更新时间、推荐语摘要、作者、语言），XML 正确转义；自动发现 `<link rel="alternate" type="application/atom+xml">`，robots/sitemap 兼容，缓存 300 秒 | `backend/src/controller/public.ts`、`feed.eta`、`repository.getPublicFeedCards`、`partials/head_meta.eta`、`frontend/index.html`、Nginx/Caddy/PWA、README | 200 `application/atom+xml`、XML 可解析、条目链接指向 `/p/:owner/:repo`、不输出原始 HTML/脚本；缓存与安全头；冒烟断言；线上可访问 | [x] |
| ST-B3 | P1 | daily.dev 关注 / Forem follows | **关注作者**：`user_follow (type, follower_id, followee_id)` 幂等关注/取消、不能关注自己、关注数/粉丝数公开聚合不泄漏 ID；作者主页与项目详情显示关注按钮/数量；「我的仓库」或账户入口可看「我关注的作者」列表；关注作者不改变 1:1 Star 语义 | `backend/createTables.sql`、`ensureSchema()`、types/repository/controller/router、`frontend` 关注按钮与对话框、help/公告 | 冒烟覆盖幂等、自关注 403/400、跨平台 403、列表只 join 现存作者、分页、不泄漏 ID；桌面/移动截图验收 | [x] |
| ST-B4 | P2 | Forem/Discourse 通知类型 | **关注作者新项目通知**：扩展通知中心类型（关注作者发布新仓库），与现有 Star/Fork 通知共存，不复制业务数据；未读计数/筛选/已读兼容 | `user_notification_read`、通知查询、`NotificationCenter.vue` | 新项目事件只对关注者生成、不泄漏 ID、筛选/已读正常、冒烟与截图验收 | [x] |
| ST-B5 | P2 | daily.dev 信息流 / Forem 活动流 | **广场「最近互助」动态**：公开最近真实 Star/Fork 事件流（仅公开昵称、目标仓库、动作、时间，不泄漏 ID），可点击进详情；空态与缓存；桌面侧栏/移动折叠区 | repository 新查询、`GET /api/card/activity/recent`、前端组件 | 只含真实事件、join 现存卡片、限制条数/分页、隐私检查、截图验收 | [x] |
| ST-B6 | P2 | 全站质量审计 | **无障碍、性能与移动端复核**：键盘焦点/ARIA/对比度、320px 关键页、图片懒加载、接口 N+1 与慢查询索引检查、缓存头核对 | 前后端 + 公开页模板 | axe/人工检查、关键页无横向溢出/无 pageerror、慢查询有索引/上限；记录审计结果 | [x] |
| ST-B7 | P2 | Astra/Rubbish 运维 | **结构化运维健康信息**：`/api/health` 支持可配置的只读聚合信息（不泄内部错误），发布脚本版本校验/构建信息记录到部署日志 | `backend/src/app.ts`、deploy 文档 | 不改变现有健康响应兼容性，错误不泄漏，文档同步 | [x] |
| ST-C1 | P1 | Forem/Discourse 通知聚合 / 用户本轮要求一次性收口 | **通知按项目聚合**：通知中心新增「按项目」视图，同一仓库的 Star/Fork/关注动态合并为一组，显示项目名、参与人头像（最多 3 个 + 人数）、动态总数/未读数、最新动作与时间；支持整组标为已读，打开后直达项目详情并同步未读计数；后端 `GET /api/card/notifications?group=card` 与 `POST /api/card/notifications/read { cardId }`，不复制业务数据、不泄漏用户 ID | `backend/src/{types.ts,stores/repository.ts,controller/card.ts}`、`frontend/src/api/api.js`、`frontend/src/components/NotificationCenter.vue` | 分组查询按 `card_id` 聚合、筛选/分页/非法参数回退正常；`cardId` 标已读校验登录/平台/归属，目标项目未读清零不影响其他项目；桌面/移动 390/320 无溢出；冒烟断言与真实线上截图通过 | [x] |
| ST-C2 | P1 | 安全加固 / 用户本轮要求一次性收口 | **全站 CSP 安全加固**：后端所有 JSON/HTML/图片响应输出基础 CSP；公开作者页/项目页/分享页由服务端每次渲染生成 nonce，内联脚本与 JSON-LD 带 `nonce`，响应头 `script-src` 精确匹配；香港入口与前端的 SPA 静态页面输出基线 CSP（`default-src 'self'`、禁止 object/iframe、白名单头像域名），不覆盖后端页面自身带 nonce 的 CSP | `backend/src/utils/csp.ts`、`backend/src/app.ts`、`controller/public.ts`、`controller/share.ts`、`templates/{author_page,share_page,partials/head_meta}.eta`、`deploy/production/nginx-starbridge*.conf`、`frontend/Caddyfile` | 冒烟断言 `/p/`、`/u/`、`/s/` 的 CSP 与 nonce 匹配；线上首页/SW/详情/通知中心/公开页在真实浏览器无 CSP 违规、无 console error/pageerror；模板脚本与 JSON-LD 仍正常执行 | [x] |
| ST-C3 | P1 | 全站质量审计遗留 / 查询优化 | **广场分组列表计数查询优化**：`GROUPED_BASE_SELECT` 的 Star/Fork 计数从相关子查询迁移为 `LEFT JOIN (SELECT card_id, COUNT(*) ... GROUP BY card_id)` 聚合；新增 `idx_user_star_type_card (type, card_id)` 与 `idx_user_fork_type_card (type, card_id)` 索引，`createTables.sql` 与 `ensureSchema()` 同步 | `backend/src/stores/repository.ts`、`backend/createTables.sql`、`backend/scripts/smoke-test.mjs` | 分组列表 Star/Fork 计数与原相关子查询结果一致；冒烟断言两个索引存在；CI PostgreSQL 冒烟通过 | [x] |
| ST-C4 | P1 | 用户本轮要求一次性收口 | **测试/文档/部署/真实状态验收收口**：修复 BACKLOG 表格行格式；README 第 37 节、接口表、帮助 FAQ、公告、对标日志/矩阵、质量审计、部署文档同步；本地/CI 测试；提交并三端同步、CI 通过；部署北京源站与香港 Nginx，线上真实状态复验与截图；记录 Gitee OAuth 为外部阻塞（需用户提供 Client ID/Secret） | `docs/*`、`README.md`、`frontend/src/components/HelpGuide.vue`、`frontend/src/data/notices.js`、`deploy/production/README.md`、`memory-hub/projects/starbridge.md` | 文档一致、Gitee 外部阻塞如实标注；测试/构建全绿；三端 main 与 tag 对齐；线上真实状态（游客 + 真实登录会话）截图与接口复验通过 | [x] |
| ST-D1 | P1 | 全仓体检 | **死代码与旧内容清理**：删除未被引用的前端 API 封装与内部导出；后端移除未使用常量、收窄内部工具导出；公告仅保留最近 20 条（2026.12.29–31）并移除 18 条旧公告；README 删除早期版本排障流水账，改写为当前能力、部署、API 与目录真源 | `frontend/src/api/*`、`frontend/src/data/notices.js`、`backend/src/{types.ts,auth/session.ts,services/*}`、`README.md` | 严格未使用检查通过；前端构建无缺失引用；线上公告弹窗仅 20 条且无 12.24–26 旧内容；README 不再包含过期历史章节 | [x] |
| ST-D2 | P1 | 模块化重构 | **前后端模块拆分**：后端拆出 `services/project_art.ts`（SVG/OG 渲染与主题色）、`services/platform_actions.ts`（GitHub/Gitee Star/Fork 动作）、`stores/schema.ts`（增量结构检查），共享 `parseCardId`/`parseRepoParam`/`ownerOf` 参数工具；前端 API 拆为 `http/cards/notifications/admin/social/auth` 并以 `api.js` 统一出口；桌面与移动项目卡片脚本抽为 `mixins/card.js` | `backend/src/services/*`、`backend/src/stores/*`、`backend/src/utils/public.ts`、`frontend/src/api/*`、`frontend/src/mixins/card.js`、`desktop/card.vue`、`mobile/card.vue` | 行为不变，后端 typecheck/build 与前端 build 通过；真实线上首页、项目详情、通知中心、移动 390/320 与登录态复验通过 | [x] |
| ST-D3 | P1 | 安全加固 / 全站质量审计 | **接口缓存策略与安全响应头加固**：默认 API/OAuth 响应追加 `Cache-Control: private, no-store`（显式公开缓存的路由保持原值）；追加 `X-Frame-Options: DENY`、`Permissions-Policy`（禁用摄像头/麦克风/定位/支付/USB）与 HTTPS 下 HSTS；冒烟新增健康检查、分组接口与最近互助缓存的响应头断言 | `backend/src/app.ts`、`backend/scripts/smoke-test.mjs` | 冒烟通过；线上 `/api/health` 为 `no-store`、`/api/card/grouped` 为 `private, no-store`、`/api/card/activity/recent` 保持 `public, max-age=30`，安全响应头齐全 | [x] |
| ST-D4 | P1 | 本轮收口 | **文档同步、CI、部署与真实线上验收**：更新 README、BACKLOG、质量审计、后端 env 示例与部署文档；提交三端同步、CI 通过后部署北京源站；真实线上 Playwright 复验游客/登录态、公告、项目详情、通知聚合、移动 390/320，并截图自检 | `docs/*`、`README.md`、`backend/.env.example`、`deploy/production/README.md`、`memory-hub/projects/starbridge.md` | 文档与代码一致；CI success；线上健康检查 commit 与部署日志一致；真实线上 0 违规/0 溢出/0 控制台错误/CSP 无违规；桌面/移动截图通过 | [x] |

## 3. 执行队列（按批推进）

| 批次 | 对应条目 | 完成定义（DoD） | 状态 |
| --- | --- | --- | --- |
| Batch 1（公开页与订阅） | ST-B1 + ST-B2 | 后端/前端测试与 CI 通过；本地模板/线上真实截图验收；公告/帮助/README/对标文档同步；三端同步并部署 | 已完成（`9353a57` / CI `52661845803`） |
| Batch 2（关注作者） | ST-B3 | 表/接口/按钮/列表/冒烟与截图完整；不泄漏 ID；跨平台与限流校验 | 已完成（`4ff6b72` / CI `52677008557`） |
| Batch 3（通知与动态） | ST-B4 + ST-B5 | 通知类型扩展与最近互助流上线、隐私与空态检查 | 已完成（`4ff6b72` / CI `52677008557`） |
| Batch 4（质量与运维） | ST-B6 + ST-B7 | 全站审计记录、性能/无障碍修复与健康信息收口 | 已完成（`4ff6b72` / CI `52677008557`） |
| Batch 5（一次性收口） | ST-C1 + ST-C2 + ST-C3 + ST-C4 | 通知按项目聚合、全站 CSP、分组计数查询优化与索引、测试/文档/部署/真实状态验收全部完成 | 已完成（`ba4e317` / CI `52803343781`） |
| Batch 6（全仓体检与模块化） | ST-D1 + ST-D2 + ST-D3 + ST-D4 | 死代码/旧内容清理、前后端模块化、安全响应头与缓存策略加固、测试/文档/部署/真实状态验收全部完成 | 已完成（`7a56652` / CI `52875968984`） |

## 4. 明确不做的不采纳边界

- 星币、悬赏、付费加权、自动刷 Star、批量回赞、机器人互赞：与纯互助定位冲突，永久不做。
- 明文身份 Cookie、前端可读 OAuth Token、仓库内私钥、Token 入公开仓：安全反模式，永久不做。
- 信任等级/积分等级游戏化、GitHub GraphQL 抓取与多仓排名、satori/金箔印章等重型/装饰资产、多租户与邮件通知体系：与当前定位和轻量运维要求不符，不引入。

## 5. Definition of Done（每批必须满足）

1. 代码与接口（含 `createTables.sql` / `ensureSchema()` / 路由 / 权限 / 限流 / 转义 / 缓存头）完整落地，没有旧版本兼容垃圾。
2. 后端 `npm run typecheck`、`npm run build`、`npx tsc --noEmit --noUnusedLocals --noUnusedParameters`、`node --check scripts/smoke-test.mjs`；前端 `npm run build`；CI 冒烟通过。
3. Playwright 覆盖桌面 1440 与移动 390/320，无横向溢出、无 pageerror；自己截图检查并记录问题修复。
4. README / 帮助 FAQ / 公告 / `docs/BENCHMARK-LOG.md` / `docs/BENCHMARK-MATRIX.md` / 本文件进度日志同步。
5. 三端 main 与 `v1.0.0` tag 对齐；涉及线上时部署北京源站、复验线上接口与页面、清理旧备份。

## 6. 执行日志

| 日期 | 批次 | 提交 | CI | 结果 |
| --- | --- | --- | --- | --- |
| 2026-12-30 | 基线 | `7275104` | `52647384511` success | 对标 M0–M6 收口，动态 OG 图与趋势数据卡已上线 |
| 2026-12-30 | Batch 1 | `9353a57` | `52661845803` success | ST-B1 公开作者主页 `/u/:name`（头像走 `/api/avatar` 同源代理，详情与公开页作者名互链，sitemap 收录）+ ST-B2 Atom 订阅源 `/feed.xml`（30 条、Eta 转义、300s 缓存、head 自动发现）；香港 Nginx 已 reload，线上 `/u/badhope`、`/p/badhope/starbridge`、`/feed.xml`、sitemap 与桌面/390/320 截图验收通过（无控制台错误、无横向溢出） |
| 2026-12-30 | Batch 2 | `4ff6b72` | `52677008557` success | ST-B3 关注作者：`user_follow` 表 + 关注/取关/状态/我的关注列表接口（幂等、自关注 400、跨平台 403、只 join 现存公开作者、不泄漏用户 ID）+ 作者主页/详情关注按钮与数量 + 桌面菜单/移动抽屉「关注的作者」弹窗；CI 修复关注数统计仅计仍存在的公开作者账号 |
| 2026-12-30 | Batch 3 | `4ff6b72` | `52677008557` success | ST-B4 关注动态通知（`project:<cardId>` 实时派生、`counts.project`、筛选/单条与全部已读、通知中心「关注动态」页签）+ ST-B5 广场最近互助动态（公开真实 Star/Fork 接口缓存 30s、桌面侧栏、移动默认折叠、空态/刷新/点击详情） |
| 2026-12-30 | Batch 4 | `4ff6b72` | `52677008557` success | ST-B6 全站质量审计（axe-core 4.14.1 全状态 0 违规、320/390/1440 无溢出无 pageerror、懒加载、焦点环、安全头、索引与缓存核对，`docs/QUALITY-AUDIT.zh-CN.md`）+ ST-B7 运维健康信息（`HEALTH_DETAILS=1` 只读聚合、GET/HEAD 探活 200、`Cache-Control: no-store`、`verify-release.sh` 版本校验并写入 `/home/ubuntu/starbridge-public/deploy.log`）；已部署北京源站并线上复验 `/u/badhope`、`/api/card/activity/recent`、`/api/health` 版本/提交 `4ff6b72`；另于 2026-12-30 完成**线上真实登录态**复验：生产会话直连真实后端/数据库，真实关注 KyleCyaN 并真实写入 `user_follow`、打开「我关注的作者」、取消关注恢复原状，通知中心真实 5 条通知，全部状态 axe 0 违规、无 console error/pageerror，临时验收数据已清理。 |
| 2026-12-31 | Batch 5 | `ba4e317` | `52803343781` success | ST-C1 通知按项目聚合（`GET /api/card/notifications?group=card` 按仓库合并事件、去重参与人，`POST read { cardId }` 整组已读，前端「逐条 / 按项目」切换与聚合卡片）+ ST-C2 全站 CSP（后端基础策略 + `/p/` `/u/` `/s/` 每次渲染 nonce 精确匹配内联脚本/JSON-LD；香港入口、北京模板与 Caddyfile 为 SPA 静态页面输出基线策略）+ ST-C3 分组计数改聚合 `LEFT JOIN` 并补 `idx_user_star_type_card` / `idx_user_fork_type_card`（`createTables.sql`、`ensureSchema()`、冒烟断言）+ ST-C4 文档/帮助/公告/对标/质量审计同步、真实线上验收与清理。期间修复 3 个真实问题：通知聚合冒烟 `cardId` 序列化类型断言（`a06b568`）、已登录头部按钮 Label in Name 无障碍（`61758e7`，`notice-trigger`/`user-trigger`/`share-trigger`）、通知分组卡片 390/320 换行与整组已读排布（`095900d`/`5533fd2`/`ba4e317`）。线上真实数据：真实登录会话通知 3 组（badhope/starbridge 3 条未读 2 位伙伴、badhope/harbor 1、badhope/augur 1），1440/390/320 截图与 axe 均通过（0 违规、无横向溢出、无 CSP 违反/控制台错误），`/p/` `/u/` `/s/8` CSP 与 nonce 逐页校验匹配，`/api/health` 版本 1.0.0 / commit `ba4e317` 并写入 deploy.log。Gitee OAuth 因生产 Client ID/Secret 为空返回 503，属外部阻塞 |
| 2026-12-31 | Batch 6 | `7a56652` | `52875968984` success | ST-D1 死代码/旧内容清理：删除未被引用的 `getFollowState` 前端封装与内部导出，公告由 38 条精简为最近 20 条（移除 18 条旧公告，线上展开验证 20 条且无 12.24–26）；README 由 629 行历史流水账收敛为 308 行当前真源（What/近期收口/部署/API/目录），后端 env 示例补齐 HEALTH_DETAILS。ST-D2 模块化：后端 `controller/public.ts` 抽出 `services/project_art.ts`、`controller/card.ts` 抽出 `services/platform_actions.ts`、`repository.ts` 抽出 `stores/schema.ts`，参数解析与 ownerOf 收拢到 `utils/public.ts`；前端 API 按领域拆为 6 个模块，桌面/移动卡片脚本抽为 `mixins/card.js`（去重约 200 行）。ST-D3 安全加固：API/OAuth 默认 `Cache-Control: private, no-store`（公开缓存路由保留），新增 `X-Frame-Options: DENY`、`Permissions-Policy`、HTTPS HSTS；冒烟新增响应头断言。ST-D4 文档/CI/部署/线上验收：后端 typecheck/build、严格未使用检查、前端 build 均通过；部署北京源站（`APP_COMMIT=7a56652`），`verify-release.sh` 返回 `version=1.0.0 commit=7a56652` 并写入 deploy.log；线上真实状态 Playwright 复验 0 横向溢出、0 CSP 违规、0 console/pageerror，游客 1440/移动 390/320/真实登录 1440 的 axe 0 违规，项目详情弹窗、公告展开 20 条、真实登录通知按项目 3 组（5 条未读）正常；旧部署备份仅留最新一次 |

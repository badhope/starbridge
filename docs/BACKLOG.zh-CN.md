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
| 真实链路补漏（Batch 7） | OAuth 公开页回跳白名单；Fork 每日/分钟/间隔风控；400/413 客户端错误语义；卡片分页同步与发布草稿清理；API 重复注释清理；Docker Compose 健康/版本环境透传 | `be8812f` / CI `52880507419` |
| 代码与入口收口（Batch 8） | 移动端登录卡片旧样式清理、页脚 mixin 与 PWA 缓存清理模块化、后端账号类型校验/OAuth 退出共用工具；香港入口补齐安全响应头、首页不缓存、静态资源一年 `immutable`，API/OAuth/公开页直连后端；对标日志/矩阵与部署旧 IP/旧模板清理 | `173df42` / CI `52885353208` |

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
| ST-E1 | P1 | 真实链路审计 | **OAuth 公开页回跳修复**：公开作者页/项目页/分享页发起的登录，`next` 允许 `/u/:name`、`/p/:owner/:repo`、`/s/:id`（保留根路径与 `/#/` SPA 路由），仍拒绝站外地址、协议相对地址、反斜杠、带 fragment 或路径穿越；从公开作者页登录后回到原作者页而不是丢掉回跳跳回首页 | `backend/src/auth/session.ts`、`backend/scripts/smoke-test.mjs` | 白名单函数单测与 `/oauth/github/login` 真实响应断言：合法 `next` 写入签名 Cookie，非法 `next` 清空；公开页/项目页/分享页被接受 | [x] |
| ST-E2 | P1 | 对标矩阵与代码不一致审计 | **Fork 风控护栏对称补齐**：Fork 新增每日配额（默认 10）、最小间隔（默认 3000ms）与可配置每分钟限流（默认 5），与 Star 共用每日动作配额查询；超限返回 `FORK_DAILY_LIMIT` / `FORK_TOO_FAST` 与 `Retry-After`；补齐 `.env.example`、Docker Compose、README、公约与帮助 FAQ | `backend/src/{config.ts,controller/card.ts,routers/card.ts,stores/repository.ts}`、`backend/.env.example`、`docker-compose.yml`、文档/帮助 | 冒烟覆盖配额查询与两类 429 错误及清理；文档/帮助/矩阵与代码一致；前端构建通过 | [x] |
| ST-E3 | P2 | 真实交互审计 | **前端细节补漏与旧注释清理**：卡片分页器在父级重置分页（切换「我的仓库」/刷新/删除）时同步回到第 1 页；发布仓库弹窗无预填打开时清空上次未提交草稿；删除 API 拆分后 `cards/notifications/social/admin` 中 22 段重复/错位 JSDoc 注释 | `frontend/src/mixins/card.js`、`frontend/src/components/RepoPublishDialog.vue`、`frontend/src/api/*.js` | 前端构建通过；真实线上登录会话验证发布弹窗取消重开为空；API 文件每函数仅保留一段准确注释 | [x] |
| ST-E4 | P2 | 接口健壮性与自托管审计 | **客户端错误语义与 Compose 环境对齐**：koa-body 非法 JSON 返回 400 `BAD_REQUEST`「请求格式不正确」、超过 1mb 请求体返回 413 `PAYLOAD_TOO_LARGE`「请求内容过大」，不再误报 `INTERNAL_ERROR`；Docker Compose 补齐 `HEALTH_DETAILS` / `APP_VERSION` / `APP_COMMIT` 透传，与 `.env.example`、部署文档一致 | `backend/src/app.ts`、`backend/scripts/smoke-test.mjs`、`docker-compose.yml`、`deploy/production/README.md` | 冒烟覆盖真实 HTTP 400/413 响应码、错误码与提示；Compose 配置复查包含健康与版本变量 | [x] |
| ST-E5 | P1 | 本轮收口 | **测试、部署与真实线上验收**：后端 typecheck/build/严格未使用检查、前端 build、CI 冒烟通过；部署北京源站；线上核验 `/api/health` 版本/提交、OAuth next 合法/非法响应、非法 JSON 400、公告 21 条、游客 1440/移动 390/320、真实 badhope 登录会话通知聚合与发布草稿清理；截图自检并清理临时文件 | `docs/*`、`README.md`、`frontend/src/data/notices.js`、`deploy/production/README.md`、`memory-hub/projects/starbridge.md` | CI success；`verify-release.sh` 写入 deploy.log；真实线上 0 横向溢出/0 控制台错误/0 CSP 违规；截图与报告留档；旧备份仅留一份 | [x] |
| ST-F1 | P1 | 全仓代码清理与模块化 | **重复代码与旧样式清理**：删除 `mobile/login.vue` 被主题块覆盖的旧登录卡片 CSS 并合并为单份有效样式；桌面/移动页脚共用 `mixins/footer.js`；旧版 PWA 缓存清理从 `main.js` 迁入 `lib/pwa.js`；后端 `card.ts` 合并 21 处账号类型校验为 `assertQueryType` / `assertSameType` / `assertBodyType`；OAuth 退出与 `getQueryString` 收口到 `auth/session.ts`，冒烟补充退出登录断言 | `frontend/src/{mobile/login.vue,desktop/footer.vue,mobile/footer.vue,mixins/footer.js,lib/pwa.js,main.js,api/login.js}`、`backend/src/{controller/card.ts,controller/github_auth.ts,controller/gitee_auth.ts,auth/session.ts,routers/oauth.ts}`、`backend/scripts/smoke-test.mjs` | 后端 typecheck/build/严格未使用检查与前端 build 通过；样式清理前后登录卡片视觉一致；冒烟通过 | [x] |
| ST-F2 | P1 | 部署与文档旧内容清理 | **过期内容与部署模板修正**：重写 `BENCHMARK-LOG.md` 与 `BENCHMARK-MATRIX.md` 去除过期「本轮新增」/旧计数/旧章节号；部署 README、README、隧道 systemd 模板把旧 HK 入口 `83.229.127.54:53631` 更正为 hk2 `187.53.95.4:22`，记录源站 root 权限现状；`verify-release.sh` 增加首页/HTML/静态资源安全头与缓存策略校验；公告新增当前收口说明（22 条） | `docs/{BENCHMARK-LOG.md,BENCHMARK-MATRIX.md}`、`README.md`、`deploy/production/*`、`frontend/src/data/notices.js` | 仓库内无过期入口 IP/旧章节/「本轮新增」流水账；发布脚本静态校验成功；公告 22 条 | [x] |
| ST-F3 | P1 | 入口审计 | **HK2 入口安全响应头与缓存修复**：入口 `/` 与 `/index.html` 增加 `X-Frame-Options: DENY`、`Permissions-Policy`、`no-cache, must-revalidate`；`/assets/` 统一一年 `public, max-age=31536000, immutable` 并隐藏上游旧缓存头；`/api`、`/oauth` 与公开只读页一起直连北京后端 `18445` 少一跳 TLS 反代；Caddy 与北京源站模板同步补齐 `Permissions-Policy` / `no-cache` / `immutable` | `deploy/production/nginx-starbridge-hk.conf`、`deploy/production/nginx-starbridge.conf`、`frontend/Caddyfile`、hk2 live Nginx（备份后 reload） | `nginx -t` 通过并 reload；线上 `/`、`/index.html`、`/assets/*`、`/api/health`、`/p/`、`/u/`、`/s/7`、`/oauth/github/login` 响应头/路由实测正确，无重复 CSP；`verify-release.sh` 输出 `static=ok asset=immutable` | [x] |
| ST-F4 | P1 | 本轮收口 | **测试、部署与真实线上验收**：后端 typecheck/build/严格未使用检查、前端 build、CI 冒烟通过；部署北京源站前端/后端与 hk2 入口；`/api/health` 版本/提交一致并写 deploy.log；线上游客 1440、真实移动 UA 390/320 与真实 badhope 登录会话截图、控制台/CSP/溢出检查；公告 22 条；清理临时文件并更新审计与记忆 | `docs/*`、`README.md`、`frontend/src/data/notices.js`、`memory-hub/projects/starbridge.md` | CI success；部署日志与 `/api/health` 运行提交一致；真实线上截图与接口复验通过；旧备份仅留一份 | [x] |

## 3. 执行队列（按批推进）

| 批次 | 对应条目 | 完成定义（DoD） | 状态 |
| --- | --- | --- | --- |
| Batch 1（公开页与订阅） | ST-B1 + ST-B2 | 后端/前端测试与 CI 通过；本地模板/线上真实截图验收；公告/帮助/README/对标文档同步；三端同步并部署 | 已完成（`9353a57` / CI `52661845803`） |
| Batch 2（关注作者） | ST-B3 | 表/接口/按钮/列表/冒烟与截图完整；不泄漏 ID；跨平台与限流校验 | 已完成（`4ff6b72` / CI `52677008557`） |
| Batch 3（通知与动态） | ST-B4 + ST-B5 | 通知类型扩展与最近互助流上线、隐私与空态检查 | 已完成（`4ff6b72` / CI `52677008557`） |
| Batch 4（质量与运维） | ST-B6 + ST-B7 | 全站审计记录、性能/无障碍修复与健康信息收口 | 已完成（`4ff6b72` / CI `52677008557`） |
| Batch 5（一次性收口） | ST-C1 + ST-C2 + ST-C3 + ST-C4 | 通知按项目聚合、全站 CSP、分组计数查询优化与索引、测试/文档/部署/真实状态验收全部完成 | 已完成（`ba4e317` / CI `52803343781`） |
| Batch 6（全仓体检与模块化） | ST-D1 + ST-D2 + ST-D3 + ST-D4 | 死代码/旧内容清理、前后端模块化、安全响应头与缓存策略加固、测试/文档/部署/真实状态验收全部完成 | 已完成（`7a56652` / CI `52875968984`） |
| Batch 7（真实链路补漏） | ST-E1 + ST-E2 + ST-E3 + ST-E4 + ST-E5 | OAuth 公开页回跳、Fork 风控护栏、前端分页/草稿/重复注释、400/413 错误语义、Compose 健康版本透传与真实线上验收全部完成 | 已完成（`be8812f` / CI `52880507419`） |
| Batch 8（代码与入口收口） | ST-F1 + ST-F2 + ST-F3 + ST-F4 | 旧样式/重复逻辑/过期文档清理、后端校验与 OAuth 工具共用、HK2 入口安全响应头与缓存策略修复、API/OAuth 直连后端、发布脚本静态校验与真实线上验收 | 已完成（`173df42` / CI `52885353208`） |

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
| 2026-12-31 | Batch 7 | `be8812f` | `52880507419` success | ST-E1 OAuth 公开页回跳：`normalizeOAuthNext` 支持 `/u/:name` `/p/:owner/:repo` `/s/:id` 并拒绝站外/协议相对/路径穿越，冒烟覆盖函数断言与真实 302 Set-Cookie（合法写入、非法清空），线上核验合法 next 写入 `sb_oauth_next` 签名 Cookie、`//evil.example` 清空；ST-E2 Fork 风控：新增 `getForkQuota` 与每日 10 / 每分钟 5 / 间隔 3 秒护栏，超限返回 `FORK_DAILY_LIMIT` / `FORK_TOO_FAST` + `Retry-After`，冒烟用真实库写入触发并清理，env/Compose/README/公约/FAQ/矩阵同步；ST-E3 前端补漏：桌面/移动卡片 `updatePage` 与父级分页规则同步、发布弹窗无预填重开清空草稿、清理 API 模块 22 段重复/错位注释；ST-E4 错误语义：非法 JSON 400 `BAD_REQUEST`、1.1MB 请求体 413 `PAYLOAD_TOO_LARGE`（本地/CI/线上均验），Docker Compose 透传 HEALTH_DETAILS/APP_VERSION/APP_COMMIT。第一次 CI `52880296976` 因冒烟 `api()` 跟随 OAuth 302 失败，改为 manual redirect 后 `52880507419` 全绿。部署北京源站，主运行代码 `be8812f` 上线后补充帮助 FAQ 的 Fork 风控文案并重新构建部署（运行提交 `65eaa78`，文档 CI `52881792138` success），`/api/health` 为 `status=ok version=1.0.0 commit=65eaa78 database.ok=true`，`verify-release.sh` 已写入 deploy.log；线上真实状态：公告 21 条且首条为本次修复、游客 1440/移动 390/320 均 0 横向溢出/0 console error/0 CSP 违规，真实 badhope 签名会话通知 3 组正常、发布弹窗输入后取消重开两字段均为空、我的仓库↔项目广场往返第一页首卡一致；分页第 2 页因生产当前仅 8 个 GitHub 仓库（单页）无实测入口，分页同步修正通过代码路径/构建核对；旧部署备份仅保留本次一份 |
| 2026-12-31 | Batch 8 | `173df42` | `52885353208` success | ST-F1 代码清理与模块化：mobile/login.vue 删除被主题块覆盖的旧登录卡片 CSS（文件减少约 80 行）并合并为单份有效样式；桌面/移动页脚共用 mixins/footer.js；旧 PWA 缓存清理从 main.js 迁入 lib/pwa.js；后端 card.ts 21 处账号类型校验合并为 3 个 helper；OAuth 退出与 getQueryString 收口到 auth/session.ts，冒烟新增 GitHub/Gitee 退出登录断言。ST-F2 文档与部署旧内容：BENCHMARK-LOG/MATRIX 重写为当前真源（去除「本轮新增」/旧计数/旧章节），部署文档与 systemd 模板把旧 HK 83.229.127.54:53631 更正为 hk2 187.53.95.4:22 并补齐 18445 转发；verify-release.sh 增加首页/HTML/静态资源安全头与缓存策略校验；公告 22 条。ST-F3 入口：hk2 Nginx 备份后更新并 reload，/ 与 /index.html 输出 no-cache+XFO+Permissions-Policy，/assets/ 输出 public,max-age=31536000,immutable，/api /oauth 直连 18445 少一跳，Caddy/源站模板同步。ST-F4 验收：后端 typecheck/build/严格未使用检查、前端 build、CI 52885353208 success；部署北京源站 APP_COMMIT=173df42，verify-release 输出 status=ok version=1.0.0 commit=173df42 static=ok asset=immutable 并写入 deploy.log；线上真实状态游客 1440、真实 badhope 登录 1440、移动真实 UA 390/320 均 0 横向溢出/0 console error/0 CSP 违规，游客公告 22 条，页脚开源/下载/公约/更新公告均真实可用，登录卡片视觉与清理前一致，真实会话通知中心 5 条未读正常；旧部署备份仅留 deploy-20261231-102031。北京源站 live Nginx 仍为 root-only 早期精简配置待 root 同步模板，公网入口 hk2 已生效。 |

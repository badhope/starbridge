# StarBridge 功能差距矩阵（持续更新）

> 仅记录对 StarBridge 定位有用的能力；拒收项单独标注。参考仓源码笔记在仓库外 `benchmarks/notes/`。

| 模块 | 参考来源 | 参考做法 | StarBridge 现状 | 差距/决定 |
| --- | --- | --- | --- | --- |
| 登录/会话 | EachStar | GitHub/Gitee OAuth，明文 Cookie | 签名 HttpOnly Cookie + state + POST logout | 已超出；不学明文 Cookie |
| 发布/编辑/删除 | EachStar | 发布、修改描述、删除 | 免费发布 + 归属校验 + 编辑/删除确认 | 已超出；不引入星币/悬赏 |
| 广场列表 | EachStar / daily.dev（待） | 时间分页 / 信息流 | 按作者分组、折叠、搜索、语言/主题筛选、4 种排序 | 已超出 |
| 一键 Star / Fork | EachStar | 一键 Star，前端冷却 | Star + Fork 均为真实接口 + 服务端每日/分钟/间隔限额 + 1:1 回赞提醒 | 已超出 |
| 项目详情 | EachStar | 无 | 站内详情弹窗 + 公开页 `/p/` + SEO/JSON-LD | 已超出 |
| 分享 | EachStar | 无 | `/s/:id` 预览、二维码、PWA Share Target | 已超出 |
| 收藏 / 稍后再看 | daily.dev / Forem | bookmarks / reading list，独立于点赞，分页、归档移除 | **本轮新增** `user_bookmark` + `/api/card/bookmark(s)` + 详情收藏按钮 + 我的收藏列表 | 本轮补齐 |
| 广场显示密度 | daily.dev onboarding | 用户可选 density，本地保存 | **本轮新增** 舒适 / 紧凑密度切换，持久化到 localStorage | 本轮补齐 |
| README 徽章 | EachStar | 无 | `/badge/:id.svg` + 分享弹窗复制 Markdown | 已具备；参数保持白名单 |
| README 数据卡 | github-readme-stats / shields / star-history | 数据卡 SVG、错误占位、缓存、主题与可访问性 | **本轮新增** `/card/:id.svg` + `?theme=light` + 分享弹窗预览与 Markdown | 已补齐（本轮） |
| 贡献入口 | first-contributions / codetriage | 降低第一次贡献门槛、good first issue、分诊引导 | **本轮新增** 项目详情 + 公开页 good first issue / 提 Issue / 提 PR | 已补齐（本轮） |
| 贡献指南 | first-contributions / opensource.guide | 步骤化参与流程、行为准则、提交前后说明 | **本轮新增** `docs/CONTRIBUTING.md` + FAQ | 已补齐（本轮） |
| 公告/帮助/公约 | EachStar / opensource.guide（待） | 更新公告；社区公约 | 时间线公告 + 帮助 FAQ + 《使用公约与免责声明》 | 已有；Wave 3 再按 opensource.guide 对照深化 |
| 通知/回赞 | EachStar / Forem / Discourse | 通知类型筛选、未读计数、单条/批量已读、聚合 | 回赞提醒轮询 + 未读标记 + PWA 角标 + 收到帮助记录 + 通知中心（筛选/分页/单条与全部已读/角标/直达详情）+ **Batch 5 新增**按项目聚合视图与整组已读 | 已超出（聚合已补齐） |
| 贡献历史趋势 | star-history | 星标历史曲线、按日聚合、0 值补点、空数据占位 | **本轮新增** 数据卡 420×236 近 14 天真实帮点 / Fork 折线（按北京时间自然日聚合真实 `user_star`/`user_fork` 事件、无事件补 0，详情 `trend`、公开页趋势 chip）；不伪造历史 | 本轮补齐（仍不做多仓对比 / 排名） |
| 分享 OG 数据卡 | star-history | 1200×630 横向 OG 图，含仓库名、描述、指标与视觉层次；与 SVG 同源数据 | **本轮新增** `/card/:id/og.png` 1200×630 PNG（Eta SVG + resvg 渲染，含四项统计、近 14 天真实趋势、404 占位、亮色、300s 缓存）；公开页 `/p/` 与 `/s/` 的 `og:image` 已切换为动态图 | 本轮补齐（不复刻其金箔印章 / 手绘字体资产） |
| 社区治理/审核 | Discourse / Forem | 信任等级、举报模型、审核处理 | **本轮新增** `card_report` 表 + 举报入口（原因/说明/自举报与重复举报校验/限流）+ 管理员举报队列与驳回/下架（下架联动结案同项目举报、项目各处下线、不泄漏用户 ID）；信任等级不做 | 举报与审核已补齐；信任等级按 StarBridge 定位不引入 |
| 公开作者主页 | Forem 作者页 / daily.dev 创作者主页 | 作者聚合页、公开项目列表、SEO 资料 | **Batch 1 新增** `/u/:name`：服务端直出作者公开项目、平台/本站统计、`ProfilePage` JSON-LD、canonical/OG，详情与公开页作者名互链，sitemap 收录；**Batch 2** 加关注者/关注数统计与关注按钮 | 已补齐 |
| 内容订阅 | Rubbish Atom / Forem Feed | 站点最新内容 Atom/RSS | **Batch 1 新增** `/feed.xml`：最新 30 个项目、Eta XML 转义、head 自动发现、300s 缓存；公开页/前端 index 均挂 alternate | 已补齐 |
| 关注作者 | daily.dev 关注 / Forem follows | 关注/取关、关注列表、身份隔离 | **Batch 2 新增** `user_follow` + `/api/card/follow(-state)` + `/api/card/following`、作者主页/详情关注按钮与数量、账户入口「我关注的作者」对话框；幂等、自关注/跨平台校验、不泄漏 ID | 已补齐（不引入粉丝排行） |
| 关注作者新项目通知 | Forem/Discourse 通知类型 | 关注对象发新内容进入通知中心 | **Batch 3 新增** 通知 `project` 类型（`project:<cardId>` 仅关注后新项目实时派生）、筛选/计数/单条与全部已读兼容、通知中心「关注动态」页签 | 已补齐 |
| 最近互助动态 | daily.dev 信息流 / Forem 活动流 | 公开实时动态 feed | **Batch 3 新增** 公开 `GET /api/card/activity/recent`（真实 Star/Fork、最多 50 条、缓存 30 秒、不含用户 ID）+ 桌面侧栏卡片 + 移动默认折叠区 | 已补齐 |
| 无障碍/性能/运维健康 | 内部质量审计 / Astra 运维 | axe、320px、懒加载、索引、健康探针 | **Batch 4 新增** axe-core 4.14.1 全状态 0 违规、320px 检查、头像懒加载、焦点环、索引审计、全局安全头；`/api/health` 可配置只读聚合信息 + `verify-release.sh` | 已补齐 |
| 通知按项目聚合 | Forem / Discourse 通知分组 | 同主题通知合并、分组已读 | **Batch 5 新增** `GET /api/card/notifications?group=card` 按仓库分组（参与人/总数/未读/最新动作）、`POST read { cardId }` 整组已读、前端「逐条/按项目」切换与聚合卡片 | 已补齐 |
| 全站 CSP 安全加固 | 内部质量审计遗留 / 行业基线 | nonce 白名单 CSP、禁止 object/iframe | **Batch 5 新增** 后端基础 CSP + 公开页每次渲染 nonce（关注脚本/分享跳转/JSON-LD）、香港入口与 Caddy/北京模板 SPA 基线 CSP；`style-src 'unsafe-inline'` 仅兼容 Element Plus 运行时样式 | 已补齐 |
| 广场分组计数查询 | 全站质量审计遗留 | 聚合 JOIN 替代相关子查询、覆盖索引 | **Batch 5 改** `GROUPED_BASE_SELECT` 改用 `LEFT JOIN` 聚合计数，新增 `idx_user_star_type_card` / `idx_user_fork_type_card` 并由冒烟断言 | 已补齐 |
| 客户端 | EachStar | 仅 Web | PWA + Android + Windows 客户端 | 已超出 |

## 拒收项

- EachStar 星币/云币/悬赏/交易币种：与纯互助定位冲突，永久不引入。
- EachStar 明文身份 Cookie / 前端可读 OAuth token / 仓库内私钥：安全反模式，不学。
- shields 多皮肤服务、任意 logo/CSS 颜色输入：当前不需要，保持品牌统一与输入白名单。
- star-history 的 GitHub GraphQL 抓取与多仓对比排名：当前数据与需求不匹配，不引入。
- 自动点星、批量回赞、买星、付费加权、机器人互赞：违反定位，不引入。

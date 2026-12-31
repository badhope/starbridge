# StarBridge 功能差距矩阵（当前真源）

> 只记录对 StarBridge 定位有用的能力与决定；参考仓笔记在仓库外 `benchmarks/notes/`，参考仓 commit/许可证见 [`BENCHMARK-LOG.md`](BENCHMARK-LOG.md)。

| 模块 | 参考来源 | 参考做法 | StarBridge 现状 | 差距/决定 |
| --- | --- | --- | --- | --- |
| 登录/会话 | EachStar | GitHub/Gitee OAuth，明文 Cookie | 签名 HttpOnly Cookie + OAuth state + 公开页回跳白名单 + POST logout；Gitee 待生产凭据 | 已超出；不学明文 Cookie |
| 发布/编辑/删除 | EachStar | 发布、修改描述、删除 | 免费发布 + 归属校验 + 编辑/删除确认 | 已超出；不引入星币/悬赏 |
| 广场列表 | EachStar / daily.dev | 时间分页 / 信息流 | 按作者分组、折叠、搜索、语言/主题筛选、4 种排序、舒适/紧凑密度持久化 | 已超出 |
| 一键 Star / Fork | EachStar | 一键 Star，前端冷却 | Star + Fork 均为真实接口 + 服务端每日/分钟/间隔限额 + 1:1 回赞提醒 | 已超出 |
| 项目详情 | EachStar | 无 | 站内详情弹窗 + 公开页 `/p/` + SEO/JSON-LD + 数据卡/贡献入口 | 已超出 |
| 分享 | EachStar | 无 | `/s/:id` 预览、二维码、PWA Share Target、动态 1200×630 OG 图 | 已超出 |
| 收藏 / 稍后再看 | daily.dev / Forem | bookmarks / reading list，独立于点赞，分页、归档移除 | `user_bookmark` + `/api/card/bookmark(s)` + 详情收藏按钮 + 我的收藏列表 | 已补齐 |
| README 徽章 / 数据卡 | EachStar / github-readme-stats / shields / star-history | 徽章、数据卡 SVG、错误占位、缓存、主题与可访问性 | `/badge/:id.svg`、`/card/:id.svg`（420×236 近 14 天真实趋势、亮/暗色、404 占位）+ 分享弹窗预览与 Markdown | 已补齐；参数保持白名单 |
| 贡献入口与指南 | first-contributions / codetriage / opensource.guide | 降低第一次贡献门槛、good first issue、分诊引导、行为准则 | 项目详情 + 公开页 good first issue / 提 Issue / 提 PR；`docs/CONTRIBUTING.md` + FAQ | 已补齐 |
| 公告/帮助/公约 | EachStar / opensource.guide | 更新公告；社区公约 | 时间线公告（仅保留近期有效更新）+ 帮助 FAQ + 《使用公约与免责声明》 | 已具备 |
| 公开作者主页 | Forem 作者页 / daily.dev 创作者主页 | 作者聚合页、公开项目列表、SEO 资料 | `/u/:name` 服务端直出项目与统计、canonical/OG、`ProfilePage` JSON-LD、sitemap 收录、关注按钮与数量 | 已补齐 |
| 内容订阅 | Rubbish Atom / Forem Feed | 站点最新内容 Atom/RSS | `/feed.xml` 最新 30 个项目、XML 转义、head 自动发现、300s 缓存 | 已补齐 |
| 关注作者 | daily.dev 关注 / Forem follows | 关注/取关、关注列表、身份隔离 | `user_follow` + `/api/card/follow(-state)` + `/api/card/following`、作者主页/详情按钮与数量、账户入口「我关注的作者」；幂等、自关注/跨平台校验、不泄漏 ID | 已补齐；不做粉丝排行 |
| 通知 / 回赞 | EachStar / Forem / Discourse | 通知类型筛选、未读计数、单条/批量已读、聚合 | 回赞提醒轮询 + 未读标记 + PWA 角标；通知中心筛选/分页/单条与全部已读/角标/直达详情/按项目聚合；关注作者新项目进入「关注动态」 | 已超出 |
| 最近互助动态 | daily.dev 信息流 / Forem 活动流 | 公开实时动态 feed | `GET /api/card/activity/recent`（真实 Star/Fork、最多 50 条、缓存 30s、无用户 ID）+ 桌面侧栏 + 移动折叠区 | 已补齐 |
| 贡献历史趋势 | star-history | 星标历史曲线、按日聚合、0 值补点、空数据占位 | 数据卡 420×236 与详情 `trend`：近 14 天真实帮点/Fork 折线（北京时间自然日、无事件补 0、不伪造历史） | 已补齐；不做多仓对比/排名 |
| 社区治理/审核 | Discourse / Forem | 信任等级、举报模型、审核处理 | `card_report` 举报 + 管理员队列 + 驳回/下架（联动结案、留痕、不泄漏 ID）；信任等级不做 | 举报治理已补齐；信任等级不引入 |
| 无障碍/性能/运维 | 内部质量审计 / Astra 运维 | axe、320px、懒加载、索引、健康探针 | axe-core 0 违规、320/390/1440 检查、头像懒加载、焦点环、分组计数聚合 JOIN 与索引、`/api/health` 只读聚合、`verify-release.sh` 版本+静态头校验 | 已补齐 |
| 安全响应头与缓存 | 行业基线 / 内部审计 | CSP nonce、严格响应头、静态资源不可变缓存、入口 HTML 不缓存 | 后端基础 CSP + 公开页 nonce；默认接口 `private, no-store`；hk2 入口补齐 `X-Frame-Options`/`Permissions-Policy`、`/` 与 `/index.html` 不缓存、`/assets/` 一年 `immutable`；API/OAuth/公开页直连后端；Caddy/源站模板同步 | 已补齐；源站 live Nginx 待 root 同步模板 |
| 客户端 | EachStar | 仅 Web | PWA + Android + Windows 客户端 | 已超出 |

## 拒收项

- EachStar 星币/云币/悬赏/交易币种：与纯互助定位冲突，永久不引入。
- EachStar 明文身份 Cookie / 前端可读 OAuth token / 仓库内私钥：安全反模式，不学。
- shields 多皮肤服务、任意 logo/CSS 颜色输入：保持品牌统一与输入白名单。
- star-history 的 GitHub GraphQL 抓取与多仓对比排名：当前数据与需求不匹配，不引入。
- Discourse 信任等级/游戏化等级、自动点星、批量回赞、买星、付费加权、机器人互赞：违反定位，不引入。
- satori / 金箔印章等重型装饰 OG 资产、多租户与邮件通知偏好：保持轻量运维，不引入。

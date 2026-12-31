# StarBridge 开源对标台账

> 按《StarBridge 开源对标学习计划》逐个浅克隆参考仓、逐模块对照；只吸收做法，按 StarBridge 自己的命名、架构与品牌重写，不复制源码/文案/图标。参考仓与原始笔记放在仓库外的 `benchmarks/`（不提交进公开仓），当前能力真源见 [`BENCHMARK-MATRIX.md`](BENCHMARK-MATRIX.md)。

## 约定

- 参考仓只读，先记录 commit 与许可证，再读代码、写笔记。
- 只吸收与「开源项目互助社区」定位相合的做法；星币、悬赏、付费加权、自动刷量等破坏定位的能力明确拒收。
- 每项落地必须对应真实代码、接口、测试、页面与验收结果，不以文档占位；历史批次与提交见 [`BACKLOG.zh-CN.md`](BACKLOG.zh-CN.md)。

## 参考仓台账

| 参考仓 | Commit | 许可证 | 笔记（仓库外） | 结论 |
| --- | --- | --- | --- | --- |
| `FTLIKON/EachStar` | `203600d` | GPL-3.0 | `benchmarks/notes/FTLIKON__EachStar.md` | 蓝本项目；StarBridge 保留免费互助核心，签名会话/真实服务端动作/归属校验已超出；星币、悬赏与明文 Cookie 不引入 |
| `anuraghazra/github-readme-stats` | `d650a91` | MIT | `benchmarks/notes/github-readme-stats.md` | 学 README 数据卡：上下文齐全、错误占位 SVG、缓存头、可访问性与亮暗主题 |
| `badges/shields` | `b99489b` | MIT / Apache-2.0 | `benchmarks/notes/shields.md` | 学参数白名单、XML 转义、nosniff/noindex、错误占位与缓存语义；不引入多皮肤服务 |
| `star-history/star-history` | `296d5c7` | MIT | `benchmarks/notes/star-history.md` | 学同源数据趋势图、错误分类、缓存层次与 OG 信息密度；不伪造历史、不做多仓排名 |
| `firstcontributions/first-contributions` | `f158fd8` | MIT | `benchmarks/notes/first-contributions.md` | 学把第一次贡献拆成可照做的小步骤与常见报错，沉淀为 `docs/CONTRIBUTING.md` 与贡献入口 |
| `codetriage/codetriage` | `b1041cb` | MIT | `benchmarks/notes/codetriage.md` | 学用 good first issue / Issue / PR 小任务接住新人；不做邮件派发系统 |
| `github/opensource.guide` | `89d10cb` | CC-BY-4.0（只学结构） | `benchmarks/notes/opensource-guide.md` | 学贡献指南与社区公约分层，重写为 StarBridge 自己的文档 |
| `dailydotdev/daily` | `0dd677b` | AGPL-3.0 | `benchmarks/notes/daily-dev.md` | 学收藏/稍后再看、显示密度偏好与关注聚合；不引入资讯流抓取 |
| `forem/forem` | `e249916` | AGPL-3.0 | `benchmarks/notes/forem.md` | 学阅读列表与互动分离、只 join 现存内容、分页上限、通知已读与关注作者 |
| `discourse/discourse` | `1f5183b` | GPL-2.0 | `benchmarks/notes/discourse.md` | 学严格参数校验、未读计数边界、通知聚合与人工举报治理；信任等级不引入 |

## 已吸收并落地（当前有效）

- **公开只读与分享**：`/card/:id.svg` 420×236 趋势数据卡（近 14 天真实 Star/Fork 折线、亮/暗主题、404 占位、noindex/nosniff 与缓存）、动态 1200×630 OG 图 `/card/:id/og.png`、`/p/:owner/:repo` 公开项目页、`/s/:id` 分享落地页、`/u/:name` 公开作者主页、`/feed.xml` Atom 订阅、sitemap/robots 与 head 自动发现。
- **README 与贡献入口**：分享弹窗提供徽章、数据卡预览与 Markdown；项目详情与公开项目页直连 good first issue / 提 Issue / 提 PR；`docs/CONTRIBUTING.md` 与帮助 FAQ 说明第一次参与开源的步骤。
- **收藏、密度与关注**：项目收藏（`user_bookmark`）、广场舒适/紧凑显示密度（localStorage 持久化）、关注作者（`user_follow`）与作者主页/详情关注按钮；全部只 join 现存公开内容，不返回用户 ID。
- **通知与动态**：通知中心支持类型/未读筛选、单条/整组/全部已读、按项目聚合视图；关注作者新项目进入「关注动态」；回赞提醒保留 1:1 精确匹配与 PWA 角标；广场有公开「最近互助」真实事件流。
- **治理**：`card_report` 举报、管理员队列、驳回/下架联动结案与留痕；只走人工管理员处理，不公开举报人。
- **安全、性能与运维**：签名 HttpOnly 会话、OAuth state 与站内回跳白名单；全站 CSP（公开页每次渲染 nonce）；API 默认 `private, no-store` 与安全响应头；分组计数改聚合 JOIN + 覆盖索引；`/api/health` 只读聚合信息与发布校验脚本；hk2 入口补齐 `X-Frame-Options`/`Permissions-Policy`、首页不缓存、`/assets/` 一年 `immutable`，`/api`、`/oauth` 与公开只读页直连后端；带哈希资源长期缓存，首页/入口 HTML 每次校验。
- **工程收口**：前后端模块化（API 按领域拆分、桌面/移动共用广场/卡片/回赞/页脚 mixin、后端拆 project_art / platform_actions / schema / 参数与校验工具），清理旧公告、旧主题重复样式、重复注释与过期文档表述。

## 明确不引入

- 星币、云币、悬赏、交易币种、付费加权、自动刷 Star、批量回赞、机器人互赞：与纯互助定位冲突。
- 明文身份 Cookie、前端可读 OAuth Token、仓库内私钥、Token 写入公开仓：安全反模式。
- 信任等级/游戏化等级、GitHub GraphQL 多仓抓取与对比排名、satori/金箔印章等重型装饰 OG 资产、多租户与邮件通知偏好：与当前轻量定位不符。
- 多皮肤徽章服务、任意颜色/URL/logo 参数：保持品牌统一与输入白名单。

## 后续可选（非缺口）

- 更细的作者动态/关注流、对象存储离线导出等，只有出现明确需求再评估；当前不建立伪需求。

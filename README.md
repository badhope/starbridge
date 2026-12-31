<div align="center">
  <img src="imgs/logo.png" alt="StarBridge logo" width="140" />
  <h1>StarBridge · 星桥</h1>
  <p><b>星点成桥，互相点亮认真做的项目。</b></p>
  <p>开发者互相发现开源项目、你帮我点 Star、我帮你点回去的开源互助社区。</p>
  <p>
    <img src="https://img.shields.io/badge/license-GPL--3.0-orange?style=flat-square" alt="license" />
    <img src="https://img.shields.io/badge/Vue-3.5-42b883?style=flat-square" alt="vue" />
    <img src="https://img.shields.io/badge/Vite-8-646cff?style=flat-square" alt="vite" />
    <img src="https://img.shields.io/badge/Koa-3-33333d?style=flat-square" alt="koa" />
    <img src="https://img.shields.io/badge/PostgreSQL-17-336791?style=flat-square" alt="postgres" />
  </p>
  <p>
    <a href="https://starbridge.badhope.top"><b>来星桥看看 →</b></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/badhope/starbridge/releases/latest"><b>下载 App（Android / Windows）</b></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/badhope/starbridge/issues/59">项目自荐帖</a>
  </p>
</div>

![StarBridge 桌面端界面](imgs/preview.png)

<p align="center">
  <img src="imgs/preview-mobile.png" alt="StarBridge 移动端界面" width="260" />
</p>

> 想把星桥挂回你的仓库？点一下徽章就能来到这个项目的公开页：
>
> <a href="https://starbridge.badhope.top/p/badhope/starbridge"><img src="https://starbridge.badhope.top/badge/7.svg" alt="StarBridge 星桥 · 本站帮点" height="32" /></a>
>
> 在项目分享弹窗里也能一键复制 README 徽章的 Markdown。

## 这是什么

StarBridge（星桥）是面向开源开发者的互相点亮社区：把自己认真维护的公开仓库递到广场，也帮别人的项目点一颗 Star 或 Fork；谁帮过你，会留在回赞提醒里，等你有来有往地回一颗星。

- **发布免费，1:1 对等**：没有星币、押金、悬赏价格或付费加权；别人帮过你 N 次，你回 Star N 次即视为已回。
- **发现页按作者分组**：同一个作者的仓库收在一组，组头显示作者、仓库数与「你已帮点 X / Y」；支持搜索、排序与「舒适 / 紧凑」密度。
- **真实互助**：服务端用登录用户的 OAuth 授权完成 Star / Fork，记录真实事件；Star 与 Fork 都有每日、每分钟与最小间隔风控护栏（默认值见下方环境变量），不提供后台自动 Star。
- **通知与关注**：通知中心支持「逐条 / 按项目」聚合、未读筛选、单条 / 整组 / 全部已读；关注作者后，新项目会出现在「关注动态」里，另有公开作者主页 `/u/:name` 与 Atom 订阅 `/feed.xml`。
- **收藏与回 Star**：项目可加入「稍后再看」，回赞提醒按次数与对方可回仓库精确匹配；广场展示最近真实互助动态。
- **可发现、可分享**：项目公开页 `/p/:owner/:repo`、分享落地页 `/s/:id`、动态 SVG 徽章、README 数据卡、1200×630 动态 OG 图与 sitemap。
- **多端与 PWA**：桌面端 / 移动端响应式网页、可安装 PWA、Android WebView 与 Windows Electron 外壳，统一「子夜星图」品牌视觉。
- **内容安全与无障碍**：全站 CSP（公开页一次性 nonce）、入口与接口安全响应头（含 `X-Frame-Options`、`Permissions-Policy`）、首页不缓存 / 带哈希资源一年不可变缓存、接口默认 `no-store`、Token 不入数据库、关键页面按 WCAG 2 A/AA 自动复核。

项目的完整待办、已完成基线与执行记录见 [`docs/BACKLOG.zh-CN.md`](docs/BACKLOG.zh-CN.md)；线上部署与运维见 [`deploy/production/README.md`](deploy/production/README.md)。

## 近期收口（v1.0.0）

- **Batch 5（2026-12-31）**：通知按项目聚合、全站 CSP、分组计数聚合查询与索引、真实线上 9 状态验收（桌面 1440 / 移动 390 / 320，axe 0 违规、无横向溢出）。
- **Batch 6（2026-12-31）**：全仓体检与模块化——后端拆出项目 SVG/OG 渲染、平台 Star/Fork 动作与数据库增量结构模块，前端 API 按领域拆分、桌面 / 移动项目卡片脚本抽为共用 mixin；清理未被引用的旧导出与 18 条过期公告，README 移除早期版本排障流水账，补充默认接口 `Cache-Control: private, no-store`、`X-Frame-Options: DENY`、`Permissions-Policy` 与冒烟断言。
- **Batch 7（2026-12-31）**：修复从公开作者页/项目页登录后被丢回首页的回跳问题；补齐 Fork 每日/每分钟/最小间隔风控护栏（默认 10 / 5 / 3 秒，可配）；非法 JSON 与超大请求体分别返回 `BAD_REQUEST` / `PAYLOAD_TOO_LARGE`；修复分页切换同步与发布弹窗草稿残留；清理 API 模块拆分后的重复注释；Docker Compose 透传健康与版本环境变量。
- **Batch 8（2026-12-31）**：清理移动端登录卡片被覆盖的旧主题样式、抽出桌面 / 移动页脚共用逻辑并把旧版 PWA 缓存清理收进 `lib/pwa.js`；后端合并账号类型校验与 OAuth 退出/参数工具；香港入口补齐 `X-Frame-Options`、`Permissions-Policy`、首页不缓存与 `/assets/` 一年 `immutable`，并让 `/api`、`/oauth` 直连后端减少一跳；发布校验脚本新增静态安全头与缓存策略核对；清理对标日志/矩阵里的过期“本轮新增”与旧入口 IP。
- **Batch 9（2026-12-31）**：全仓 bug 扫描与修复——分享页内联脚本复用 `serialize-javascript` 转义并保留 CSP nonce；错误响应覆盖 400/401/403/404/405/413/415/429/502/503 且 400/413 也带安全响应头；头像代理限制单响应 1MB、增加 5 分钟失败负缓存，并让 GitHub 头像走现有香港 CONNECT 中转（白名单补 `avatars.githubusercontent.com`）避免北京直连冷缓存超时；仓库元数据过滤 `private` 仓库、过期 token 401 自动匿名重试；GitHub 发布校验仓库公开状态（`REPO_NOT_PUBLIC`）；前端 URL 校验改用原生 `URL` 对齐后端，修复收藏末条删除状态广播、详情/广场冷却定时器泄漏、分享落地 ID 校验，简介长度上限对齐 500 字。

> 项目以 [FTLIKON/EachStar](https://github.com/FTLIKON/EachStar) 为蓝本重构并更名，遵循 **GPL-3.0** 许可证，与原站点 `each-star.com` 无隶属关系。

## 来星桥，把你认真做的项目递到广场

1. 打开 [starbridge.badhope.top](https://starbridge.badhope.top)，用 GitHub 一键登录（Gitee 登录在配置应用凭据后可开启）；
2. 把公开仓库放上来，自动带出简介、语言与平台 Star / Fork；也可以填写自己的推荐语；
3. 逛逛广场，帮喜欢的项目点一颗 Star 或 Fork；别人帮过你，回赞提醒会按 1:1 记着；
4. 需要反馈时，也欢迎到置顶的 [项目自荐帖](https://github.com/badhope/starbridge/issues/59) 留一条评论。

## 下载客户端（Android / Windows / PWA）

所有安装包发布在 [GitHub Releases](https://github.com/badhope/starbridge/releases/latest)：

- **Windows**：`StarBridge-Setup-1.0.0-win-x64.exe`（安装版，可选目录、创建桌面和开始菜单快捷方式）；`StarBridge-1.0.0-win-x64-portable.exe`（单文件便携版）；`StarBridge-1.0.0-win-x64-portable.zip`（免安装目录版，解压后运行 `StarBridge.exe`）。
- **Android**：`StarBridge-1.0.0-android.apk`（Android 7.0 及以上；首次安装需在系统设置里允许「安装未知来源应用」）。
- **网页版 / PWA**：直接打开 [starbridge.badhope.top](https://starbridge.badhope.top)；Chrome / Edge 地址栏可「安装 StarBridge」，Android Chrome 菜单可「添加到主屏幕」，图标与独立窗口由 manifest + Service Worker 提供。

也可以自行构建：Android 见 [`android/README.md`](android/README.md)，Windows 见 [`desktop/README.md`](desktop/README.md)。客户端只是更顺手的入口，账号、项目与回赞记录仍与网页版实时同步；互 Star 本身需要联网，不能离线操作。

## 技术栈

- 前端：Vue 3 + Vite 8 + Element Plus + Vue Router（hash 模式）+ `ofetch` + Lucide 图标（`lucide-vue-next`）+ `js-cookie` / `is-mobile` / `timeago.js` / `copy-to-clipboard` / `@vueuse/core` / `es-toolkit` / `uqr`（分享二维码，按需加载）；PWA 由 `vite-plugin-pwa`（Workbox）生成；按 UA 自动进入桌面版 / 移动版。
- 后端：Koa 3 + @koa/router + koa-body + TypeScript 5.9 + pg + PostgreSQL + `eta`（服务端模板自动转义）+ `serialize-javascript`（JSON-LD 安全序列化）+ `@resvg/resvg-js`（动态数据卡 / OG 图渲染 PNG）+ `@supercharge/promise-pool` + `rate-limiter-flexible`（接口限流）+ `lru-cache`（头像缓存）；仓库元数据与 OAuth 通过 axios 访问 GitHub / Gitee；Node 22+ 运行。
- 数据库：PostgreSQL（初始化脚本 `backend/createTables.sql`）。
- 部署：线上采用 **香港 443 入口 → SSH 反向隧道 → 北京源站（Nginx 标准 HTTPS + 用户态 Node 后端 + PostgreSQL）**；仓库同时保留 Docker Compose（PostgreSQL + 后端 + Caddy）供自托管选用，详见 [`deploy/production/README.md`](deploy/production/README.md)。

## Docker Compose 自托管（可选）

前提：一台装了 Docker 与 `docker compose` 插件的服务器，一个已把 A 记录解析到服务器的域名，防火墙放行 80 / 443。

```bash
# 1. 把本仓库推到你自己的 GitHub / Gitee，然后在服务器上克隆
git clone <你的仓库地址> starbridge && cd starbridge

# 2. 生成部署配置
cp .env.example .env
# 编辑 .env：至少改 SITE_ADDRESS、POSTGRES_PASSWORD、COOKIE_SECRET
# 生成 COOKIE_SECRET：openssl rand -hex 32

# 3. 配置 GitHub OAuth App（https://github.com/settings/developers）
#    Homepage URL:              https://你的域名
#    Authorization callback URL: https://你的域名/oauth/github/callback
#    把 Client ID / Client Secret 填到 .env 的 GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET
#    并确认 GITHUB_CALLBACK_PATH / GITHUB_REDIRECT_PATH 与域名一致

# 4. 启动
docker compose up -d --build
docker compose ps          # 三个服务都 healthy / running 即可
docker compose logs -f web # 看 Caddy 是否成功签发证书

# 5. 打开 https://你的域名
```

几个注意点：

- **`POSTGRES_PASSWORD` 只在数据库首次初始化时生效**；请第一次启动前就定好。若之后要改，需要进数据库执行 `ALTER USER starbridge PASSWORD '...'` 并同步改 `.env` 里的连接串密码。建议密码只用字母数字，避免连接串转义问题。
- 没填 `GITHUB_CLIENT_SECRET` 时站点仍能启动浏览，但点登录会返回 `503 GitHub 登录尚未配置`。
- Gitee 登录可选：在 https://gitee.com/oauth/applications 创建应用，回调填 `https://你的域名/oauth/gitee/callback`，后端填 `GITEE_*`，并在构建前端时设置 `VITE_GITEE_ENABLED=true`（否则登录入口保持隐藏）。
- 本地先不配域名试跑：`.env` 里 `SITE_ADDRESS=:80`，`docker compose up -d --build`，浏览器访问 `http://服务器IP` 即可（但 OAuth 回调地址必须和你访问的地址一致）。
- Caddy 证书保存在 `caddy_data` 卷里；若反复调试域名解析，可用 `docker compose logs web` 看 ACME 日志。

### 环境变量速查

| 变量 | 说明 |
| --- | --- |
| `SITE_ADDRESS` | Caddy 站点地址：生产填域名；本地 http 填 `:80` |
| `POSTGRES_PASSWORD` | PostgreSQL 密码，首次启动前设定 |
| `COOKIE_SECRET` | 会话 Cookie 签名密钥，生产必填，修改后全体用户需重新登录 |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth App 凭据 |
| `GITHUB_CALLBACK_PATH` | 必须是标准 HTTPS 地址 `https://你的域名/oauth/github/callback`（不带端口） |
| `GITHUB_REDIRECT_PATH` | 登录成功后跳回的前端地址，如 `https://你的域名/` |
| `GITEE_*` | 同上，Gitee 可选 |
| `CORS_ORIGIN` | 额外允许跨域的前端地址，逗号分隔；同域部署留空 |
| `PUBLIC_SITE_URL` | 分享页与 OG 里的公开站点地址，如 `https://starbridge.badhope.top`；留空时按请求 Host 推断 |
| `GITHUB_PROXY_URL` | 可选，GitHub 访问不稳定时经本机 HTTP CONNECT 代理访问 `github.com` / `api.github.com` |
| `GITHUB_HTTP_TIMEOUT_MS` | 单次 GitHub 请求超时（毫秒），默认 `15000` |
| `STAR_DAILY_LIMIT` / `STAR_PER_MINUTE_LIMIT` / `STAR_MIN_INTERVAL_MS` | Star 风控护栏：每日上限 / 每分钟频率 / 最小间隔，默认 `15` / `5` / `3000` |
| `FORK_DAILY_LIMIT` / `FORK_PER_MINUTE_LIMIT` / `FORK_MIN_INTERVAL_MS` | Fork 风控护栏：每日上限 / 每分钟频率 / 最小间隔，默认 `10` / `5` / `3000` |
| `ADMIN_ACCOUNTS` | 站点治理管理员账号，格式 `Type:username`，逗号分隔；默认 `GitHub:badhope`，仅这些账号能看到举报治理台 |
| `HEALTH_DETAILS` | 设为 `1` 时 `/api/health` 追加只读聚合信息（`version`、`commit`、`startedAt`、`uptimeSeconds`、`database.ok/latencyMs`），默认关闭；失败时仍只返回 `degraded`，不泄漏内部错误 |
| `APP_VERSION` / `APP_COMMIT` | 构建版本与提交，写入健康检查供 `deploy/production/verify-release.sh` 核对并记录部署日志；版本默认 `1.0.0` |
| `VITE_SITE_NAME` | 站点名，默认 `StarBridge` |
| `VITE_REPO_URL` | 页脚/公告“本站已开源”链接；官方构建未设置时默认 `https://github.com/badhope/starbridge`，自托管显式留空可隐藏图标 |
| `VITE_GITEE_ENABLED` | 是否展示 Gitee 登录入口，默认 `false`；需后端同时配置 `GITEE_*` |

## 生产部署（无 Docker，2GB 小内存服务器）

当前线上采用 **香港 443 入口 → SSH 反向隧道 → 北京源站（Nginx 标准 HTTPS + 用户态 Node 后端 + PostgreSQL）**，不依赖 Docker，国内可直接用标准 443 访问：

- 线上地址：**https://starbridge.badhope.top**
- 域名：A 记录指向香港入口 `187.53.95.4`（hk2 轻量机），避开未备案域名直连大陆 443 的 SNI 拦截；业务与数据仍只在北京源站 `152.136.227.85`
- 香港入口：Nginx 监听 `80` / `443`，HTTP 跳转 HTTPS、HTTP-01 自动续期证书；`443` 静态页面走 SSH 反向隧道 `127.0.0.1:18444` 到北京源站 Nginx，`/api`、`/oauth`、`/s/`、`/p/`、`/u/`、`/feed.xml`、`/badge/`、`/card/`、`/robots.txt`、`/sitemap.xml` 走 `127.0.0.1:18445` 直连北京后端；入口给 `/` 与 `/index.html` 设置 `Cache-Control: no-cache, must-revalidate`、`X-Frame-Options: DENY`、`Permissions-Policy` 与 SPA 基线 CSP，给 `/assets/` 设置一年 `public, max-age=31536000, immutable`
- 反向隧道：北京 `starbridge-hk-tunnel.service`（ubuntu `systemd --user`）断线自动重连，把香港回环 `18444` 转发到北京源站 Nginx `443`、`18445` 转发到北京后端 `3051`
- 北京源站：后端 `starbridge-public-backend.service`（ubuntu `systemd --user`）监听 `3051`，前端在 `/home/ubuntu/starbridge-public/frontend`；仓库内 `deploy/production/nginx-starbridge.conf` 是源站配置模板（含公开页反代、安全响应头、`immutable` 缓存与 `/` 不缓存），线上源站 `/etc/nginx/sites-available/starbridge.badhope.top` 为 root 所有、ubuntu 仅有重载权限，当前仍是早期精简版，需 root 同步模板；公共入口由香港 hk2 处理响应头、缓存与直连后端
- 证书：香港入口 Let's Encrypt HTTP-01（`certbot.timer` 自动续期）；北京源站 Let's Encrypt DNS-01（`starbridge-cert-renew.timer` 自动续期并重载 Nginx）

完整架构、配置文件和运维命令见 [`deploy/production/README.md`](deploy/production/README.md)。

## 本地开发

要求：Node.js ≥ 22.12，PostgreSQL ≥ 14。

```bash
# 1. 建库并导入表结构
createdb starbridge   # 或自行建库
psql -d starbridge -f backend/createTables.sql
# 若本地数据库用户不是当前系统用户，可在 POSTGRES_DATABASE_URL 里写完整连接串

# 2. 后端
cd backend
cp .env.example .env.development
# 编辑 .env.development：POSTGRES_DATABASE_URL、COOKIE_SECRET、GITHUB_*、CORS_ORIGIN=http://localhost:5173
npm install
npm run dev            # http://localhost:3050，tsx watch 热重载

# 3. 前端（另开一个终端）
cd frontend
cp .env.example .env.development
npm install
npm run dev            # http://localhost:5173，/api 与 /oauth 自动代理到 3050

# 4. 打开 http://localhost:5173
```

本地 OAuth 调试时 GitHub 回调需要能回连到你的机器，通常用 `http://localhost:3050/oauth/github/callback` + `GITHUB_REDIRECT_PATH=http://localhost:5173` 即可（GitHub 允许 localhost 回调）。

### 构建与测试

```bash
cd backend
npm run typecheck      # tsc --noEmit
npm run build          # 输出 dist/
npm start              # NODE_ENV=production node dist/app.js

# 冒烟测试（会清空数据库业务表，仅用于测试库！需先 build 并启动后端）
BASE_URL=http://127.0.0.1:3050 \
POSTGRES_DATABASE_URL=postgresql://starbridge:starbridge@127.0.0.1:5432/starbridge \
COOKIE_SECRET=test-secret-for-local-run \
npm run test:smoke

cd ../frontend
npm run build          # 输出 dist/，可直接交给任意静态服务器
npm run preview        # 本地预览构建产物（带 /api 代理）
```

仓库内置 GitHub Actions（`.github/workflows/ci.yml`）：在带 PostgreSQL 16 服务的 Ubuntu runner 上安装并构建前后端，启动后端执行完整冒烟测试。

`backend/scripts/smoke-test.mjs` 覆盖健康检查与安全响应头、Cookie 签名与伪造防护、账号类型越权、发布 / 编辑 / 删除归属校验、按作者分组搜索与排序、仓库元数据与 Fork、收藏、通知（逐条 + 按项目聚合 + 已读）、关注作者与关注动态、最近互助动态、举报治理、公开作者页 / 项目页 / 分享页的 CSP nonce、Atom 源、sitemap、robots、动态 SVG 徽章、数据卡与 OG 图、头像代理白名单、写接口限流，以及按次数 1:1 对等的回 Star 提醒（含对方暂无可回仓库、新发布仓库后立刻可回等边界）。**真实 GitHub / Gitee 一键 Star / Fork 需要配置你自己的 OAuth App 并用真实账号测试**；冒烟里对「外部 Star 失败」路径验证返回 502 且不写 `user_star`。

## 接口一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/oauth/github/login` | 跳转 GitHub 授权（`/oauth/gitee/login` 同理） |
| GET | `/oauth/github/callback` | OAuth 回调，写签名会话并跳回前端 |
| POST | `/oauth/:type/logout` | 退出登录，清空会话 Cookie（状态变更接口，旧的 GET 入口已移除） |
| GET | `/api/card/grouped?type=GitHub&page=1&sort=active` | 发现页按作者分组的仓库列表（4 位作者/页，同一作者的全部仓库放在同一组不跨页），含作者 `name/avatar`、`isOwner` 与卡片 `starred`；`sort` 支持 `active`（最近活跃）、`newest`（最新发布）、`stars`（帮点最多）、`forks`（Fork 最多） |
| GET | `/api/card/@me?type=GitHub&start=0` | 我的卡片、互助总览 `summary`、收藏数 `bookmarkCount`、关注数 `followingCount` 与关注者数 `followerCount` |
| GET | `/api/card/bookmarks?type=GitHub&page=1` | 我的收藏（稍后再看）：按收藏时间倒序分页（10 条/页），只返回仍存在的仓库，含作者与 `bookmarked: true` |
| GET | `/api/card/notifications?type=GitHub&filter=all&page=1&group=event` | 通知中心：收到的 Star / Fork 事件与关注作者新项目通知（20 条/页），`filter` 支持 `all/unread/star/fork/project`；返回 `counts`（all/star/fork/project/unread）、`unreadCount` 与每条通知的 `read` 状态；`group=card` 返回按仓库聚合的 `grouped: true` / `groups`（`cardId`、`title`、`totalCount`、`unreadCount`、`actorCount`、`actors`、`latestAt`、`latestEventKey`、`latestEventType`、`read`）；关注动态由 `user_follow` 实时派生，不复制业务数据 |
| POST | `/api/card/notifications/read` | 通知已读：`{ type, eventKey: "star:123" }` 或 `"project:123"` 标单条（校验接收人归属），`{ type, cardId: 123 }` 按项目批量标已读，或 `{ type, all: true }` 全部已读；120 次/分钟限流 |
| GET | `/api/card/follow-state?type=GitHub&name=bob` | 公开作者关注状态：返回 `following`（未登录为 false）、`followerCount`、`followingCount`，不返回用户 ID |
| POST | `/api/card/follow` | 关注作者：`{ type, name }`，幂等、不能关注自己、只能关注同平台有公开项目的作者；60 次/分钟限流 |
| DELETE | `/api/card/follow?type=GitHub&name=bob` | 取消关注作者：幂等，返回最新关注数；60 次/分钟限流 |
| GET | `/api/card/following?type=GitHub&page=1` | 我关注的作者：10 位/页，只返回仍有公开项目的作者及公开项目数/关注者数/关注时间，不泄漏用户 ID |
| GET | `/api/card/activity/recent?type=GitHub&limit=12` | 广场最近互助动态：公开最近真实 Star / Fork 事件流（最多 50 条，仅公开昵称、仓库、动作、时间，不含用户 ID），缓存 30 秒 |
| POST | `/api/card/bookmark` | 收藏仓库（`type`、`cardId`），幂等写入，返回 `bookmarked` 与最新 `count`；需要登录 |
| DELETE | `/api/card/bookmark?type=GitHub&cardId=1` | 取消收藏自己的记录，返回 `bookmarked: false` 与最新 `count`；需要登录 |
| GET | `/api/card/return-favorites?type=GitHub` | 回 Star 提醒：谁帮过我、帮点次数、我已回次数、对方可回 Star 的仓库；只统计当前仍存在的仓库，已删除仓库上的历史 Star 不再计入；`pending` 为还差回 Star 且有仓库可回的人数；`unseen` / `unseenData` 为未读新帮点；`quota` 为今日 Star 配额 |
| POST | `/api/card/return-favorites/seen?type=GitHub` | 标记回赞提醒已读，之后新帮点才会再次弹窗 |
| GET | `/api/card/activity?type=GitHub` | 我的互助记录：我帮点过的 Star 与我 Fork 过的仓库（最近 50 条） |
| GET | `/api/card/received?type=GitHub` | 我收到的帮助：谁帮点 / Fork 了我的哪个仓库与时间（最近各 50 条，不泄漏 userId） |
| GET | `/api/card/account?type=GitHub` | 当前登录者昵称与 `isAdmin` 治理标记（不返回任何用户 ID） |
| GET | `/api/card/detail?type=GitHub&cardId=1` | 项目详情：完整项目信息、近 14 天帮点 / Fork 趋势 `trend`、最近帮点 / Fork 伙伴（各最多 8 位）、同作者其他项目（最多展示最近 12 个，`ownerCardCount` 为真实总数）、作者关注状态 `authorFollow` 与当前登录者操作状态 |
| POST | `/api/card/report` | 举报项目：`{ type, cardId, reason, details? }`，原因支持 `spam/fake_repo/wrong_owner/abuse/other`；需登录、不能举报自己的项目、同一项目同时只保留一条待处理举报；10 次 / 10 分钟限流 |
| GET | `/api/card/admin/reports?type=GitHub&status=open&page=1` | 管理员举报队列（20 条/页），`status` 支持 `open/resolved/dismissed/all`；仅管理员可见，不返回用户 ID |
| POST | `/api/card/admin/reports/:id/resolve` | 管理员处理举报：`{ type, action: "dismiss" \| "remove_card", note? }`；下架项目时同项目其他待处理举报一并结案；仅管理员可见 |
| POST | `/api/card` | 发布 / 修改卡片（`cardId` 存在即修改），只需要 `title` 与选填 `context`，需要登录 |
| GET | `/s/:id?type=GitHub` | 项目分享预览页：输出项目级 OG / Twitter 元信息并跳转站内 `/#/?card=id`；失效链接返回品牌 404 页 |
| GET | `/p/:owner/:repo?type=GitHub` | 可被抓取的项目公开页：服务端直出标题、简介、Canonical、OG、JSON-LD、同作者项目、贡献入口、README 徽章/数据卡与帮点入口；未收录返回 404 |
| GET | `/u/:name?type=GitHub` | 公开作者主页：服务端直出作者公开项目列表、平台 / 本站统计、Canonical、OG、`ProfilePage` JSON-LD 与 Atom 发现链接；不存在或非法昵称返回 404 品牌页 |
| GET | `/feed.xml` | 公开 Atom 订阅源：最新 30 个公开项目（标题、公开页链接、时间、作者、语言、摘要），XML 转义，缓存 300 秒 |
| GET | `/badge/:id.svg?type=GitHub` | 动态 SVG README 徽章，显示本站帮点数并可点击跳转项目公开页 |
| GET | `/card/:id.svg?type=GitHub&theme=light\|dark` | README 项目数据卡 SVG（420×236）：仓库、简介、语言、本站帮点 / Fork、平台 Star / Fork 与近 14 天真实帮点 / Fork 趋势折线；支持 `theme=light` 亮色，404 返回占位 SVG |
| GET | `/card/:id/og.png?type=GitHub&theme=light\|dark` | 动态 1200×630 OG 分享图 PNG：仓库、作者、推荐语、四项统计与近 14 天真实趋势；支持亮色，404 返回 404 PNG 占位图；缓存 300 秒 |
| GET | `/robots.txt` | 允许抓取公开页、屏蔽 `/api/` 与 `/oauth/`，声明 sitemap 地址 |
| GET | `/sitemap.xml` | 动态站点地图：首页与所有已发布项目的 `/p/:owner/:repo` 公开页 |
| GET | `/api/avatar?src=<url>` | 头像代理：只允许官方头像域名的 HTTPS 图片，带回退与内存缓存 |
| DELETE | `/api/card?type=GitHub&cardId=1` | 删除卡片，保留历史 `user_star` 互助记录 |
| POST | `/api/card/star` | 用当前用户 OAuth 授权帮对方 Star，并记录一次互助 |
| GET | `/api/health` | 健康检查（含数据库探测） |

写接口（发布/编辑、删除、帮点 Star、Fork）带进程内限流，超限返回 HTTP 429 `{ "code": "RATE_LIMITED" }` 与 `Retry-After`；Star 与 Fork 还有服务端风控护栏：Star 每日 15 次、每分钟 5 次、两次间隔至少 3 秒（默认），Fork 每日 10 次、每分钟 5 次、两次间隔至少 3 秒（默认），超限分别返回 `STAR_DAILY_LIMIT` / `STAR_TOO_FAST` / `FORK_DAILY_LIMIT` / `FORK_TOO_FAST` / `RATE_LIMITED` 与 `Retry-After`。公开页与徽章为 600 次/分钟，`/s/:id` 为 180 次/分钟。

纯互 Star 规则：发布仓库免费；每个用户对同一卡片只能帮点一次，但同一卡片可以被任意多人帮点；卡片上的 `starCount` 是帮点人数；回 Star 提醒按 1:1 对等计数，对方帮过我 N 次，我帮回去 N 次才标记为已回。

回 Star 提醒（`/api/card/return-favorites`）只展示提醒，**不会后台自动 Star**：当别人帮过你的仓库、而对方还有你未帮点过的仓库时，会在侧栏 / 移动端显示「一键回 Star」；只有你本人点击才会调用 `/api/card/star`，用你的 OAuth 授权去 Star 对方。若对方暂时没有未帮点过的仓库，会归类为「暂无可回 Star 的仓库」，不占用可操作待回人数。

## 目录结构

```
.
├── backend/                 后端（Koa 3 + TypeScript）
│   ├── src/
│   │   ├── auth/session.ts  签名会话 / OAuth state Cookie
│   │   ├── controller/      路由控制器：OAuth、卡片/通知/关注、分享页、公开页、徽章与头像代理
│   │   ├── middleware/      鉴权、写接口限流中间件
│   │   ├── routers/         路由（含 /s/:id、/p/:owner/:repo、/u/:name、/feed.xml、/badge/、/card/og.png）
│   │   ├── services/        项目 SVG/OG 渲染（project_art）、平台 Star/Fork 动作、仓库元数据与 GitHub 访问
│   │   ├── stores/          PostgreSQL 仓储（repository.ts）+ 增量结构检查（schema.ts）
│   │   ├── app.ts           入口、安全响应头、CORS、错误处理、健康检查
│   │   ├── config.ts        环境变量加载
│   │   ├── errors.ts        业务错误类型
│   │   ├── templates/       Eta 服务端页面模板与样式（分享页、公开页、徽章、数据卡、OG 图、sitemap）
│   │   ├── utils/           公开页路径、参数解析、CSP nonce 与模板渲染工具
│   │   └── types.ts         类型定义
│   ├── scripts/smoke-test.mjs 与 copy-templates.mjs（构建时复制模板）
│   ├── createTables.sql     数据库表结构
│   ├── Dockerfile
│   └── .env.example
├── frontend/                前端（Vue 3 + Vite 8 + Element Plus）
│   ├── src/
│   │   ├── desktop/ mobile/ 桌面端 / 移动端组件
│   │   ├── views/           两个入口页
│   │   ├── components/      品牌矢量标 BrandMark、品牌组合 BrandLogo、线性图标 AppIcon
│   │   ├── api/             接口按领域拆分（http / cards / notifications / admin / social / auth，api.js 为统一出口）
│   │   ├── lib/             工具（bus、消息提示、分享与剪贴板、头像代理、设备判断）
│   │   ├── mixins/          桌面 / 移动共用的广场、项目卡片、回赞与页脚逻辑
│   │   ├── assets/          设计 token / 全局样式（styles/app.scss）、图片与基础文案
│   │   ├── config.js        运行时配置（VITE_*）
│   │   └── main.js
│   ├── public/              静态资源（og-cover.png、manifest.json、icons/；sw.js 由构建生成到 dist/）
│   ├── Caddyfile            静态站点 + /api /oauth 反代 + 自动 HTTPS
│   ├── Dockerfile
│   └── .env.example
├── android/                 Android WebView 客户端（aapt2 + javac + d8 构建，无 Gradle 依赖）
├── desktop/                 Windows Electron 客户端（安装包 / 便携版 / zip 打包）
├── imgs/                    品牌图与界面预览
├── deploy/production/       香港入口 + 北京源站生产配置与运维说明
├── .github/workflows/ci.yml PostgreSQL 服务 + 构建 + 冒烟测试
├── docker-compose.yml       postgres + backend + web 一键编排（可选自托管）
├── .env.example             部署配置模板
├── LICENSE                  GPL-3.0
└── README.md
```

## 想改名 / 换域名

- 名字 **StarBridge · 星桥** 是这次新起的，寓意「星点连成桥」。
- 改展示名需要动的地方：`frontend/index.html` 的 `<title>`、`frontend/src/components/BrandLogo.vue`、`frontend/src/assets/text.js`，以及页面内文案（`desktop/board.vue`、`desktop/footer.vue`、`mobile/footer.vue`、`desktop/button/login.vue`、`mobile/login.vue`、`mobile/navi.vue` 等；可在 `frontend/src` 全量搜索 `StarBridge` / `星桥`），再加上后端与前端 `package.json` 的项目名。`VITE_SITE_NAME` 对应 `siteConfig.name`，可用它统一修改部分展示名；换名时记得一并检查上述写死文案。更换品牌标时同步修改 `components/BrandMark.vue` 与 `assets/images/starbridge-mark.svg`。
- 域名不用改代码：部署时改 `.env` 的 `SITE_ADDRESS` 与 OAuth 回调地址即可。

## 许可证与致谢

- 本项目遵循 **GPL-3.0**，完整许可证见 [LICENSE](LICENSE)。
- 原始项目：[EachStar](https://github.com/FTLIKON/EachStar)（作者 FTLIKON 等，GPL-3.0）。感谢原作者打下的原型基础；本仓库是在其之上的独立衍生版本，与原站点 `each-star.com` 无隶属关系。
- 新品牌标与配套图标为本项目自绘矢量资产，仅作为本站视觉标识使用。
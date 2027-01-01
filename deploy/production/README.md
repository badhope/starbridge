# StarBridge 线上生产部署（标准 443 · 国内稳定访问）

**线上地址：<https://starbridge.badhope.top>**

## 架构

国内访问采用「香港 hk2 443 入口 → SSH 反向隧道 → 北京源站」结构。`badhope.top` 未备案，大陆服务器直接暴露 443 存在按 SNI 拦截的风险，因此由香港节点承接标准 443，源站和数据仍留在北京。

- **域名**：`starbridge.badhope.top` 的 A 记录指向香港 hk2 `187.53.95.4`（TTL 600），旧 `83.229.127.54` 不再承接本域名；`_acme-challenge.starbridge` 保留给北京源站的 DNS-01 续期。
- **香港入口（hk2 / astra-hk2，Ubuntu 24.04 + Nginx 1.26）**：站点配置 `/etc/nginx/sites-available/starbridge-hk`（root 所有，SSH 别名 `hk2`）。监听 `80` / `443`；`80` 跳 HTTPS 并保留 `/.well-known/acme-challenge/`（webroot `/var/www/certbot`）。`443` 按路径分流：
  - 静态页面与未知 SPA 路径反代到 `https://127.0.0.1:18444`（经 SSH 反向隧道回北京源站 Nginx 443）；
  - `/api`、`/oauth`、`/s/`、`/p/`、`/u/`、`/feed.xml`、`/badge/`、`/card/`、`/robots.txt`、`/sitemap.xml` 反代到 `http://127.0.0.1:18445`（经独立 SSH 反向隧道直连北京后端 `3051`，少一跳 TLS 反代）；`/p/`、`/u/`、`/s/` 保留后端自带 nonce 的 CSP；
  - `/` 与 `/index.html` 由入口统一设 `Cache-Control: no-cache, must-revalidate`、`X-Frame-Options: DENY`、`Permissions-Policy` 与 SPA 基线 CSP；
  - `/assets/` 由入口统一设 `Cache-Control: public, max-age=31536000, immutable`（隐藏上游旧缓存头），并加 `X-Frame-Options: DENY`、`Permissions-Policy` 与基线 CSP；
  - 其余 `X-Content-Type-Options`、`Referrer-Policy`、`HSTS` 等响应头由北京源站/后端透传，入口不重复叠加。
- **反向隧道**：北京源站 `ubuntu` 用户的 `starbridge-hk-tunnel.service`（`systemd --user`）使用 `/home/ubuntu/.ssh/id_ed25519_starbridge_hk` 连接 `root@187.53.95.4:22`，同时建立 `-R 127.0.0.1:18444:127.0.0.1:443`（hk2 回环 `18444` → 北京 Nginx `443`）与 `-R 127.0.0.1:18445:127.0.0.1:3051`（hk2 回环 `18445` → 北京后端 `3051`）；`Restart=always` 断线自动重连。
- **北京源站**：`152.136.227.85`（Ubuntu 24.04，2GB）。后端 `/home/ubuntu/starbridge-public/backend`，`starbridge-public-backend.service`（ubuntu `systemd --user`），监听 `3051`，连接本机 PostgreSQL `127.0.0.1:5432`。前端静态文件在 `/home/ubuntu/starbridge-public/frontend`。
- **源站 Nginx 现状**：线上 `/etc/nginx/sites-available/starbridge.badhope.top` 为 `root:root`（`-rw-r--r--`），ubuntu 仅通过 `/etc/sudoers.d/starbridge-nginx-reload` 获准免密执行 `systemctl reload nginx`（封装在 `/home/ubuntu/starbridge-public/deploy/reload-nginx.sh`），不能直接改写该文件；当前线上源站仍是早期精简版（仅静态文件 + `/api|oauth` 反代到 `3051`）。仓库内 `deploy/production/nginx-starbridge.conf` 已同步为完整模板（公开页反代、`/` 与 `/index.html` 不缓存、`/assets/` 一年 `immutable`、`X-Frame-Options` / `Permissions-Policy`），待有 root 权限时覆盖并执行 `nginx -t && systemctl reload nginx`。当前所有公网访问都经 hk2 入口，安全头、缓存和 API/公开页路由已在入口生效。
- **证书**：
  - 香港入口：`/etc/letsencrypt/live/starbridge.badhope.top/`，Let's Encrypt HTTP-01（webroot `/var/www/certbot`），`certbot.timer` 自动续期并重载 Nginx。
  - 北京源站：`/home/ubuntu/starbridge-public/certbot/config/live/starbridge.badhope.top/`，Let's Encrypt DNS-01（acme-dns），`starbridge-cert-renew.timer` 自动续期并执行 `reload-nginx.sh`。
- **生产 env**：`/home/ubuntu/starbridge-public/backend/.env.production`，所有公开 URL 均为 `https://starbridge.badhope.top`（不带端口）。含 `COOKIE_SECRET`、GitHub/Gitee OAuth、`PUBLIC_SITE_URL`、`GITHUB_PROXY_URL`、`GITHUB_HTTP_TIMEOUT_MS`、`HEALTH_DETAILS=1`、`APP_VERSION=1.1.0`、`APP_COMMIT=<运行提交>`。
- **GitHub OAuth App**：Homepage URL `https://starbridge.badhope.top`；Authorization callback URL `https://starbridge.badhope.top/oauth/github/callback`。
- **Gitee OAuth App**：应用名称「星桥 StarBridge」，Homepage URL `https://starbridge.badhope.top`，Authorization callback URL `https://starbridge.badhope.top/oauth/gitee/callback`，权限 `user_info` + `projects`；Client ID/Secret 已写入生产 `.env.production` 的 `GITEE_CLIENT_ID` / `GITEE_CLIENT_SECRET`。前端必须带 `VITE_GITEE_ENABLED=true` 构建，线上登录弹窗与顶部频道切换才显示 Gitee 入口。
- **GitHub 接口中转**：北京源站直连 GitHub 偶发 10 秒级超时。hk2 运行 `starbridge-github-proxy.service`（`/usr/local/lib/starbridge/github-connect-proxy.py`），只监听 `127.0.0.1:18446`，仅允许 CONNECT `github.com:443`、`api.github.com:443`；北京 `starbridge-github-tunnel.service` 通过现有 hk2 SSH 把北京回环 `18446` 转发到 hk2 回环 `18446`。后端 `.env.production` 设 `GITHUB_PROXY_URL=http://127.0.0.1:18446`、`GITHUB_HTTP_TIMEOUT_MS=15000`，OAuth 换票与带用户令牌的接口优先走香港、失败自动切回直连；匿名仓库元数据请求保持直连优先。

## 部署文件

北京源站（`ubuntu` 用户）：

- `nginx-starbridge.conf` → 模板；线上 `/etc/nginx/sites-available/starbridge.badhope.top` 为 root 所有（见上）
- `starbridge-public-backend.service` → `/home/ubuntu/.config/systemd/user/starbridge-public-backend.service`
- `starbridge-hk-tunnel.service` → `/home/ubuntu/.config/systemd/user/starbridge-hk-tunnel.service`
- `starbridge-github-tunnel.service` → `/home/ubuntu/.config/systemd/user/starbridge-github-tunnel.service`
- `starbridge-cert-renew.service` / `starbridge-cert-renew.timer` → `/home/ubuntu/.config/systemd/user/`
- `reload-nginx.sh` → `/home/ubuntu/starbridge-public/deploy/reload-nginx.sh`
- `acme-dns-hook.py` → certbot DNS-01 校验钩子

香港入口（hk2，`root`）：

- `nginx-starbridge-hk.conf` → `/etc/nginx/sites-available/starbridge-hk`，软链到 `/etc/nginx/sites-enabled/starbridge-hk`
- `github-connect-proxy.py` → `/usr/local/lib/starbridge/github-connect-proxy.py`
- `starbridge-github-proxy.service` → `/etc/systemd/system/starbridge-github-proxy.service`

## 健康信息与发布校验

生产 `.env.production` 可配置 `HEALTH_DETAILS=1`、`APP_VERSION=1.1.0`、`APP_COMMIT=<提交>`（Docker Compose 自托管也已透传这三项），`/api/health` 会返回只读聚合信息（版本、提交、运行时长、数据库探活耗时），不输出内部错误。

后端统一输出 `X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy`、`Permissions-Policy` 与 `Content-Security-Policy`；未显式设置缓存头的 `/api/`、`/oauth/` 响应默认 `Cache-Control: private, no-store`，公开缓存路由（如最近互助 30 秒、公开页 300 秒）保持各自策略。入口 `verify-release.sh` 除了核对 `/api/health` 版本，还会实际检查：

1. `/` 的 CSP、`nosniff`、`X-Frame-Options: DENY`、`Permissions-Policy` 与 `no-cache`；
2. `/index.html` 的 `no-cache` 与 `X-Frame-Options: DENY`；
3. 首页引用的 `/assets/` 构建产物返回 `Cache-Control: public, max-age=31536000, immutable` 与 `nosniff`。

```bash
RELEASE_LOG=/home/ubuntu/starbridge-public/deploy.log \
  bash deploy/production/verify-release.sh https://starbridge.badhope.top 1.1.0
# 或仅校验不落盘
bash deploy/production/verify-release.sh https://starbridge.badhope.top 1.1.0
```

## 检查

```bash
# 公共入口（应解析到 187.53.95.4 并返回 200）
curl -sS https://starbridge.badhope.top/api/health
curl -sSI https://starbridge.badhope.top/ | grep -iE 'HTTP|cache-control|x-frame|permissions|content-security'
curl -sSI https://starbridge.badhope.top/index.html | grep -iE 'HTTP|cache-control|x-frame'
curl -sSI https://starbridge.badhope.top/$(curl -fsS https://starbridge.badhope.top/ | grep -o 'assets/index-[A-Za-z0-9_-]*\.js' | head -1) | grep -iE 'cache-control|nosniff'
curl -sSI https://starbridge.badhope.top/s/7 | head -8
curl -sS 'https://starbridge.badhope.top/api/card/grouped?type=GitHub&page=1' | head -c 300

# 香港入口 hk2（root）
ssh hk2 'nginx -t && systemctl reload nginx && systemctl is-active nginx certbot.timer starbridge-github-proxy.service'
ssh hk2 'ss -lntp | grep -E "1844[456]"'
ssh hk2 'tail -n 30 /var/log/nginx/starbridge-hk.err'

# 北京源站（ubuntu）
ssh ubuntu@152.136.227.85 'export PATH=/home/ubuntu/.nvm/versions/node/v24.23.0/bin:$PATH; systemctl --user status starbridge-public-backend starbridge-hk-tunnel starbridge-github-tunnel starbridge-cert-renew.timer --no-pager'
ssh ubuntu@152.136.227.85 'ss -ltn | grep 18446'
ssh ubuntu@152.136.227.85 'curl -sS -x http://127.0.0.1:18446 -o /dev/null -m 15 -w "%{http_code} %{time_total}\n" -X POST https://github.com/login/oauth/access_token'
ssh ubuntu@152.136.227.85 'journalctl --user -u starbridge-public-backend -n 50 --no-pager'
```

## 更新

- 改香港入口 Nginx（推荐 `scp deploy/production/nginx-starbridge-hk.conf` 到 hk2 临时文件，备份原配置后 `nginx -t && systemctl reload nginx`）：只动 `starbridge-hk`，不要碰 hk2 上其他项目站点。
- 改隧道：北京修改 `/home/ubuntu/.config/systemd/user/starbridge-hk-tunnel.service` 后执行 `systemctl --user daemon-reload && systemctl --user restart starbridge-hk-tunnel`。
- 改 GitHub 中转：更新 hk2 `github-connect-proxy.py` 后 `systemctl restart starbridge-github-proxy`；北京侧修改 `starbridge-github-tunnel.service` 后执行 `systemctl --user daemon-reload && systemctl --user restart starbridge-github-tunnel`。确保代理只监听 `127.0.0.1`。
- 改前端静态文件：在 `frontend` 目录用 `VITE_GITEE_ENABLED=true npm run build` 构建后，替换北京 `/home/ubuntu/starbridge-public/frontend` 内容，Nginx 直接读取，无需重启（线上已启用 Gitee 登录入口）。
- 改后端：更新北京 `/home/ubuntu/starbridge-public/backend/dist`（及依赖），然后 `systemctl --user restart starbridge-public-backend`。
- 改北京源站 Nginx：需 root 改写 `/etc/nginx/sites-available/starbridge.badhope.top` 后 `nginx -t && systemctl reload nginx`；ubuntu 仅可用 `/home/ubuntu/starbridge-public/deploy/reload-nginx.sh` 重载。
- 修改 DNS：在 Cloudflare `badhope.top` 中保持 `starbridge` A 记录指向 `187.53.95.4`，不要改动 `_acme-challenge.starbridge`。

## 续期检查

```bash
# 香港入口（hk2）
ssh hk2 'certbot renew --dry-run --cert-name starbridge.badhope.top && systemctl list-timers certbot.timer --no-pager'

# 北京源站（ubuntu）
ssh ubuntu@152.136.227.85 'systemctl --user list-timers starbridge-cert-renew.timer --no-pager'
ssh ubuntu@152.136.227.85 'certbot renew --dry-run --config-dir /home/ubuntu/starbridge-public/certbot/config --work-dir /home/ubuntu/starbridge-public/certbot/work --logs-dir /home/ubuntu/starbridge-public/certbot/logs'
```

<div align="center">
  <img src="imgs/logo.png" alt="StarBridge" width="118" />
  <h1>StarBridge</h1>
  <p><b>Light a star. Build a bridge. Help good open-source work get seen.</b></p>
  <p>Share your public repositories, star projects you genuinely like,<br/>and return the favor 1:1 when someone helps yours.</p>

  <p>
    <a href="https://starbridge.badhope.top"><img src="https://img.shields.io/badge/🌐_Live_Demo-starbridge.badhope.top-f3b54a?style=for-the-badge" alt="Live demo" /></a>
    <a href="https://github.com/badhope/starbridge/releases/latest"><img src="https://img.shields.io/badge/⬇️_Download-Android_·_Windows-2b6f8a?style=for-the-badge" alt="Download" /></a>
  </p>

  <p>
    <img src="https://img.shields.io/github/v/release/badhope/starbridge?style=flat-square&color=f3b54a" alt="release" />
    <img src="https://img.shields.io/badge/license-GPL--3.0-f3b54a?style=flat-square" alt="license" />
    <img src="https://img.shields.io/badge/Vue-3.5-42b883?style=flat-square" alt="vue" />
    <img src="https://img.shields.io/badge/Koa-3-33333d?style=flat-square" alt="koa" />
    <img src="https://img.shields.io/badge/PostgreSQL-17-336791?style=flat-square" alt="postgres" />
  </p>

  <p>
    <a href="README.md">简体中文</a>
    &nbsp;·&nbsp;
    <a href="README.en.md"><b>English</b></a>
    &nbsp;·&nbsp;
    <a href="README.ja.md">日本語</a>
    &nbsp;·&nbsp;
    <a href="README.ko.md">한국어</a>
  </p>
</div>

<p align="center">
  <img src="imgs/demo.gif" alt="Real StarBridge UI demo: browse the plaza, open project details, switch sorting" width="820" />
</p>
<p align="center"><sub>↑ Real production UI: browse the plaza → open a project → switch sorting. No mock data.</sub></p>

## Why StarBridge

- **Free to publish, 1:1 reciprocity** — no coins, deposits, bounties or paid boosts. If someone stars your project, you can return the favor once and call it even.
- **GitHub and Gitee welcome** — one-click sign-in with either platform. Repository descriptions, language and platform stats are fetched automatically; add your own note to make it stand out.
- **Real actions, real guardrails** — Stars and Forks are executed with your own OAuth authorization and recorded server-side, with daily, per-minute and minimum-interval limits. No bot farms, no sold clicks.
- **Reminders that remember** — see who helped which repository, how many return stars are still pending, and jump straight to their projects. Bookmarks, author follows and project-grouped notifications are built in too.
- **Made to be shared** — public project pages, share landings, dynamic README badges and data cards, 1200×630 social images, QR codes, Atom feed and sitemap.
- **Works everywhere** — desktop web, mobile web, installable PWA, Android APK and Windows desktop client, all in one hand-crafted "Midnight Star Map" look.

## A quick look

<img src="imgs/preview.jpg" alt="StarBridge desktop plaza" width="100%" />

<table>
  <tr>
    <td width="58%" valign="top">
      <img src="imgs/preview-detail.jpg" alt="Project detail dialog" width="100%" /><br/>
      <sub><b>Project detail</b>: description, language, platform & community stats, contribution links and more from the same author.</sub>
    </td>
    <td width="42%" valign="top">
      <img src="imgs/preview-login.jpg" alt="GitHub and Gitee sign-in" width="100%" /><br/>
      <sub><b>Dual sign-in</b>: GitHub and Gitee side by side.</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="imgs/preview-mobile.jpg" alt="StarBridge mobile plaza" width="330" /><br/>
  <sub><b>Mobile</b>: re-laid out for phones, with cards, search, sorting and reminders within reach.</sub>
</p>

## Try it in 30 seconds

1. Open **[starbridge.badhope.top](https://starbridge.badhope.top)** and sign in with GitHub or Gitee.
2. Click **Publish repository**, paste your public repo URL and add a short note.
3. Browse the plaza and star or fork projects you like. When someone helps yours, the return reminder will guide you back.
4. Questions or feedback? Drop a comment in the [self-introduction thread](https://github.com/badhope/starbridge/issues/59).

## Download (v1.1.0)

All builds are on [GitHub Releases](https://github.com/badhope/starbridge/releases/latest):

| Platform | File | Notes |
| --- | --- | --- |
| Windows | `StarBridge-Setup-1.1.0-win-x64.exe` | Installer with custom directory and shortcuts |
| Windows | `StarBridge-1.1.0-win-x64-portable.exe` | Single-file portable executable |
| Windows | `StarBridge-1.1.0-win-x64-portable.zip` | Unzip and run `StarBridge.exe` |
| Android | `StarBridge-1.1.0-android.apk` | Android 7.0+; allow unknown sources on first install |
| Web / PWA | [starbridge.badhope.top](https://starbridge.badhope.top) | Use in any modern browser or install as a standalone app |

The Windows installer is not commercially code-signed, so SmartScreen may show an unknown-publisher warning. Star / Fork actions require an internet connection.

## Tech stack

- **Frontend**: Vue 3 · Vite 8 · Element Plus · ofetch · Lucide · `vite-plugin-pwa`
- **Backend**: Koa 3 · TypeScript · PostgreSQL · Eta templates · `@resvg/resvg-js` · rate-limiter-flexible · lru-cache
- **Clients**: Android WebView (`top.badhope.starbridge`) · Windows Electron · installable PWA
- **Deployment**: Hong Kong TLS edge → SSH reverse tunnel → Beijing origin (Nginx + Node + PostgreSQL); Docker Compose is also supported for self-hosting

## Run your own

```bash
cp .env.example .env
# Set SITE_ADDRESS, POSTGRES_PASSWORD and COOKIE_SECRET (openssl rand -hex 32)
# Fill GITHUB_* (required) and GITEE_* (optional)
docker compose up -d --build
```

- GitHub OAuth callback: `https://your-domain/oauth/github/callback`
- Gitee OAuth callback: `https://your-domain/oauth/gitee/callback`; build the frontend with `VITE_GITEE_ENABLED=true`
- Full deployment guide: [`deploy/production/README.md`](deploy/production/README.md)
- Local development: `.env.example`, `backend/.env.example`, `frontend/.env.example` and [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md)

## Documentation

[`deploy/production/README.md`](deploy/production/README.md) · [`docs/QUALITY-AUDIT.zh-CN.md`](docs/QUALITY-AUDIT.zh-CN.md) · [`docs/BACKLOG.zh-CN.md`](docs/BACKLOG.zh-CN.md) · [`docs/BENCHMARK-MATRIX.md`](docs/BENCHMARK-MATRIX.md) · [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) · [`docs/COMMUNITY_POLICY.md`](docs/COMMUNITY_POLICY.md) · [`android/README.md`](android/README.md) · [`desktop/README.md`](desktop/README.md)

## License & credits

StarBridge is released under **GPL-3.0**. It was rebuilt and renamed from [FTLIKON/EachStar](https://github.com/FTLIKON/EachStar) and is not affiliated with `each-star.com`.

<div align="center">
  <sub>
    <a href="https://github.com/badhope/starbridge">GitHub</a>
    · <a href="https://gitee.com/badhope/starbridge">Gitee</a>
    · <a href="https://gitcode.com/badhope/starbridge">GitCode</a>
    · <a href="https://starbridge.badhope.top">Live site</a>
  </sub>
</div>

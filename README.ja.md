<div align="center">
  <img src="imgs/logo.png" alt="StarBridge" width="118" />
  <h1>StarBridge · 星桥</h1>
  <p><b>星を灯し、橋をかける。本気で作ったプロジェクトに光を。</b></p>
  <p>公開リポジトリを広場に届け、好きなプロジェクトに Star を。<br/>誰かに助けてもらったら、1:1 でお返しできるようにリマインドします。</p>

  <p>
    <a href="https://starbridge.badhope.top"><img src="https://img.shields.io/badge/🌐_オンラインで試す-starbridge.badhope.top-f3b54a?style=for-the-badge" alt="オンラインで試す" /></a>
    <a href="https://github.com/badhope/starbridge/releases/latest"><img src="https://img.shields.io/badge/⬇️_ダウンロード-Android_·_Windows-2b6f8a?style=for-the-badge" alt="ダウンロード" /></a>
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
    <a href="README.en.md">English</a>
    &nbsp;·&nbsp;
    <a href="README.ja.md"><b>日本語</b></a>
    &nbsp;·&nbsp;
    <a href="README.ko.md">한국어</a>
  </p>
</div>

<p align="center">
  <img src="imgs/demo.gif" alt="StarBridge の実際の画面：広場を見る、プロジェクト詳細を開く、並び替える" width="820" />
</p>
<p align="center"><sub>↑ 実際のオンライン画面です：広場 → プロジェクト詳細 → 並び替え。モックデータは使っていません。</sub></p>

## StarBridge が選ばれる理由

- **公開は無料、お返しは 1:1**：コインも保証金も懸賞金も有料ブーストもありません。誰かに Star をもらったら、同じ数を返せばそれで十分です。
- **GitHub も Gitee も使える**：どちらもワンクリックでログイン。リポジトリの説明・言語・プラットフォームの Star / Fork は自動で取得され、自分の推薦コメントを添えられます。
- **本物の操作とガードレール**：Star と Fork はあなたの OAuth 認証で実行され、サーバー側に記録されます。1 日・1 分・最小間隔の制限付き。自動クリックや販売はありません。
- **お返しを見逃さない**：誰がどのリポジトリを助けてくれたか、あと何回返せばよいかをデスクトップでもスマホでもお知らせ。ブックマーク、作者フォロー、プロジェクト単位の通知センターも完備。
- **共有したくなる仕掛け**：公開プロジェクトページ、共有ランディング、動く README バッジとデータカード、1200×630 の OG 画像、QR コード、Atom フィード、サイトマップ。
- **どこでも使える**：デスクトップ Web、モバイル Web、インストール可能な PWA、Android APK、Windows クライアント。すべて「真夜中の星図」デザインで統一。

## 画面をのぞく

<img src="imgs/preview.jpg" alt="StarBridge デスクトップ版の広場" width="100%" />

<table>
  <tr>
    <td width="58%" valign="top">
      <img src="imgs/preview-detail.jpg" alt="プロジェクト詳細ダイアログ" width="100%" /><br/>
      <sub><b>プロジェクト詳細</b>：説明、言語、プラットフォームとサイト内の数値、コントリビューション導線、同じ作者のプロジェクトを 1 か所に。</sub>
    </td>
    <td width="42%" valign="top">
      <img src="imgs/preview-login.jpg" alt="GitHub / Gitee ログイン" width="100%" /><br/>
      <sub><b>2 プラットフォーム対応</b>：GitHub と Gitee を並べて選択。</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="imgs/preview-mobile.jpg" alt="StarBridge モバイル版の広場" width="330" /><br/>
  <sub><b>モバイル</b>：スマホ向けに再設計。カード、検索、並び替え、リマインダーが手の届く場所に。</sub>
</p>

## 30 秒ではじめる

1. **[starbridge.badhope.top](https://starbridge.badhope.top)** を開き、GitHub か Gitee でログイン。
2. 「リポジトリを公開」から公開リポジトリの URL とひとこと推薦コメントを入力（他の情報は自動で補完）。
3. 広場で気になるプロジェクトに Star / Fork。誰かに助けてもらったら、お返しリマインダーが案内します。
4. 感想や自己紹介は[プロジェクト自薦スレッド](https://github.com/badhope/starbridge/issues/59)へ。

## ダウンロード（v1.1.0）

すべてのビルドは [GitHub Releases](https://github.com/badhope/starbridge/releases/latest) にあります：

| プラットフォーム | ファイル | 説明 |
| --- | --- | --- |
| Windows | `StarBridge-Setup-1.1.0-win-x64.exe` | インストーラー版（インストール先選択・ショートカット作成） |
| Windows | `StarBridge-1.1.0-win-x64-portable.exe` | 単一ファイルのポータブル版 |
| Windows | `StarBridge-1.1.0-win-x64-portable.zip` | 解凍して `StarBridge.exe` を実行 |
| Android | `StarBridge-1.1.0-android.apk` | Android 7.0 以上。初回は「提供元不明のアプリ」を許可 |
| Web / PWA | [starbridge.badhope.top](https://starbridge.badhope.top) | ブラウザですぐ利用、Chrome / Edge ならアプリとしてインストール可能 |

Windows 版は商業コード署名を行っていないため、SmartScreen で「不明な発行元」と表示される場合があります。Star / Fork にはインターネット接続が必要です。

## 技術スタック

- **フロントエンド**：Vue 3 · Vite 8 · Element Plus · ofetch · Lucide · `vite-plugin-pwa`
- **バックエンド**：Koa 3 · TypeScript · PostgreSQL · Eta · `@resvg/resvg-js` · rate-limiter-flexible · lru-cache
- **クライアント**：Android WebView（`top.badhope.starbridge`）· Windows Electron · PWA
- **デプロイ**：香港 443 エッジ → SSH リバーストンネル → 北京オリジン（Nginx + Node + PostgreSQL）。Docker Compose でのセルフホストにも対応

## 自分で動かす

```bash
cp .env.example .env
# SITE_ADDRESS、POSTGRES_PASSWORD、COOKIE_SECRET（openssl rand -hex 32）を設定
# GITHUB_*（必須）と GITEE_*（任意）を入力
docker compose up -d --build
```

- GitHub OAuth コールバック：`https://your-domain/oauth/github/callback`
- Gitee OAuth コールバック：`https://your-domain/oauth/gitee/callback`（フロントエンドは `VITE_GITEE_ENABLED=true` でビルド）
- 詳細なデプロイ手順：[`deploy/production/README.md`](deploy/production/README.md)
- ローカル開発：[`.env.example`](.env.example) · [`backend/.env.example`](backend/.env.example) · [`frontend/.env.example`](frontend/.env.example)

## ドキュメント

[`deploy/production/README.md`](deploy/production/README.md) · [`docs/QUALITY-AUDIT.zh-CN.md`](docs/QUALITY-AUDIT.zh-CN.md) · [`docs/BACKLOG.zh-CN.md`](docs/BACKLOG.zh-CN.md) · [`docs/BENCHMARK-MATRIX.md`](docs/BENCHMARK-MATRIX.md) · [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) · [`docs/COMMUNITY_POLICY.md`](docs/COMMUNITY_POLICY.md) · [`android/README.md`](android/README.md) · [`desktop/README.md`](desktop/README.md)

## ライセンス

StarBridge は **GPL-3.0** ライセンスで公開しています。[FTLIKON/EachStar](https://github.com/FTLIKON/EachStar) をベースに再構築・改名したもので、`each-star.com` とは関係ありません。

<div align="center">
  <sub>
    <a href="https://github.com/badhope/starbridge">GitHub</a>
    · <a href="https://gitee.com/badhope/starbridge">Gitee</a>
    · <a href="https://gitcode.com/badhope/starbridge">GitCode</a>
    · <a href="https://starbridge.badhope.top">オンライン</a>
  </sub>
</div>

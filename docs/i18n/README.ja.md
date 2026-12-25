<p align="center">
  <a href="../../README.md">简体中文</a> &nbsp;|&nbsp;
  <a href="./README.en.md">English</a> &nbsp;|&nbsp;
  <a href="./README.de.md">Deutsch</a> &nbsp;|&nbsp;
  <a href="./README.ja.md"><strong>日本語</strong></a>
</p>

<p align="center">
  <img src="../assets/readme/hero-banner.svg" alt="Viikly Space — Clear-Sky Observatory & Daylight FUI Personal Matrix" width="100%" />
</p>

<h1 align="center">Viikly Space</h1>

<p align="center">
  <strong>澄みわたる青空と水鏡の下、コードと日々の記憶を収める白昼の観測ステーション。</strong><br />
  2つの <strong>Cloudflare Pages</strong>（<a href="https://viikly.com"><code>viikly.com</code></a> &amp; <a href="https://me.viikly.com"><code>me.viikly.com</code></a>）× 統合 <strong>Hono Edge Worker</strong> × <strong>D1</strong> × <strong>R2</strong> で構成されたエッジフルスタック空間。
</p>

<p align="center">
  <a href="https://github.com/Viikly/viikly-space/actions/workflows/ci.yml"><img src="https://github.com/Viikly/viikly-space/actions/workflows/ci.yml/badge.svg" alt="CI Quality & Security Gate" /></a>
  <a href="https://github.com/Viikly/viikly-space/releases/tag/v3.0.0"><img src="https://img.shields.io/badge/Release-v3.0.0-0EA5E9?style=flat-square&logo=github" alt="Release v3.0.0" /></a>
  <img src="https://img.shields.io/badge/Cloudflare-Edge%20Stack-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare Edge Stack" />
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/License-MIT-10B981?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="https://viikly.com">viikly.com</a> &nbsp;·&nbsp;
  <a href="https://me.viikly.com">me.viikly.com</a> &nbsp;·&nbsp;
  <a href="#%E5%AE%9F%E6%A9%9F%E3%82%B7%E3%83%A7%E3%83%BC%E3%82%B1%E3%83%BC%E3%82%B9">実機プレビュー</a> &nbsp;·&nbsp;
  <a href="#cloudflare-%E3%82%A8%E3%83%83%E3%82%B8%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3">エッジ構成</a> &nbsp;·&nbsp;
  <a href="../ROADMAP.md">ロードマップ</a>
</p>

---

## 実機ショーケース

**Viikly Space** は、晴れた昼間の光影と透明感を軸に、「新海誠風の晴空水鏡ポータル」と「日本の鉄道をモチーフにした白昼 FUI サイト『晴空線 · Seikū Line』」の2つの体験を一貫した世界観で設計しています。下図の `viikly.com` は **`v2.0.0` 本番環境の実機キャプチャ**、`me.viikly.com` は **OSS 初期状態の既定案内役（オリジナルの Observatory Companion プリズム）** を撮影したものです（制作者個人の本番サイト向けキャラクター立ち絵はプライベート R2 経由で配信し、リポジトリには同梱していません）：

### デスクトップ版 2サイト実機ビュー（`1440×900`）

<table>
  <tr>
    <td width="50%" align="center">
      <a href="https://viikly.com"><img src="../assets/readme/portal-clear.png" alt="Viikly Space 晴空モード 本番スクリーンショット" width="100%" /></a><br />
      <strong><code>viikly.com</code> — Viikly Space 晴空水鏡ポータル</strong><br />
      <sub>自作 WebGL フラグメントシェーダーによる空と水面反射・Kelvin 航跡波・リアルタイム稼働プローブ</sub>
    </td>
    <td width="50%" align="center">
      <a href="https://me.viikly.com"><img src="../assets/readme/me-hero.png" alt="Viikly // Me 晴空線 駅舎ホール（既定の Observatory Companion 案内役）" width="100%" /></a><br />
      <strong><code>me.viikly.com</code> — Viikly // Me 晴空線 · Seikū Line</strong><br />
      <sub>手描きの空イラスト4枚 × WebGL による色調・光芒 × 高架を走るイラスト新幹線 × 既定の Observatory Companion 案内役と車内放送バー</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="../assets/readme/portal-sunset-shutter.png" alt="夕暮れプリセットと2層スライドシャッターカード" width="100%" /><br />
      <strong>夕暮れプリセット × 静止2層スライドシャッター</strong><br />
      <sub>ホバー時に表面レイヤーが左へスライドし、カードの配置を揺らさず詳細・応答速度・タグを展開</sub>
    </td>
    <td width="50%" align="center">
      <a href="https://me.viikly.com/works"><img src="../assets/readme/me-works.png" alt="造物駅：新幹線塗装の作品車両編成" width="100%" /></a><br />
      <strong>造物駅 — 作品の車両編成</strong><br />
      <sub>作品ひとつが新幹線塗装の1両に。駅を移動すると列車が霧のベールを引いて画面を横切り、次の駅が現れます</sub>
    </td>
  </tr>
</table>

### モバイルレスポンシブ表示（`390×844`）

<p align="center">
  <a href="https://viikly.com"><img src="../assets/readme/portal-mobile.png" alt="viikly.com モバイル表示スクリーンショット" width="240" /></a>
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <a href="https://me.viikly.com"><img src="../assets/readme/me-mobile.png" alt="me.viikly.com モバイル表示スクリーンショット" width="240" /></a>
  <br /><br />
  <sub><strong><code>viikly.com</code> Mobile</strong>（整理された空プリセットUIとルートカード） &nbsp;·&nbsp; <strong><code>me.viikly.com</code> Mobile</strong>（案内役と車内放送バーを上部に配したレスポンシブなホーム）</sub>
</p>

---

## デザインシステム＆ブランド体系

| エリア / モジュール | 確定ネーミング | 現在の状態 | 設計コンセプトと境界 |
| :--- | :--- | :---: | :--- |
| **ポータル主サイト** | **Viikly Space** (`viikly.com`) | `v3.0.0 稼働中` | 澄み渡る晴空と水鏡の観測ポータル、白昼の透明感を重視 |
| **パーソナル空間** | **Viikly // Me** (`me.viikly.com`) | `v3.0.0 稼働中` | 日本の鉄道をモチーフにした白昼 FUI「晴空線」（`#F2F5F9` 基調 × `#FFFFFF` パネル × `#0EA5E9` スカイシアン） |
| **ステルス管理画面** | **Viikly // Control** (`/manage-portal`) | `v3.0.0 稼働中` | `React.lazy()` で完全分離＋Zero Trust Access 保護（公開バンドルから除外） |
| **記事＆ノート** | **观测手记 // FIELD NOTES** | `v3.0.0 稼働中` · `v3.1 拡張` | 記事閲覧・R2画像挿入・閲覧数/いいね・成長段階・`[[双方向リンク]]` は稼働中；v3.1 で独立URL・エッジSEOを追加 |
| **近況＆草グラフ** | **此刻状态 // NOW** | `v3.0.0 稼働中` | NOW ティッカー ＋ 6 時間ごとの GitHub GraphQL D1 スナップショットによるブルードットヒートマップ |
| **AI サイト案内役** | **晴空向导 // YUI GUIDE** | `v3.2 計画中` | バックエンド（公開 D1 情報＋Workers AI＋D1 日次上限）は準備済み・既定でオフ；対話 UI は v3.2 で公開 |
| **ゲストブック＆リンク** | **晴空留言 // GUESTBOOK** &amp; **星轨友链 // ORBITAL LINKS** | `v3.0.0 稼働中` | 事前承認制ゲストブック（Turnstile 保護・訪問者・管理者の返信）、厳選リンク集＆管理分析ダッシュボード |

---

## 主な機能（v3.0.0）

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>晴空水鏡ポータル · <code>apps/portal</code></h4>
      <ul>
        <li><strong>カスタム WebGL フラグメントシェーダー</strong>：水平線シャープネス補正、透視水面反射、Kelvin 航跡波 SDF ＋ FBM 波しぶき・4点星芒を軽量描画。</li>
        <li><strong>3つの空プリセット＆2タイムゾーン時計</strong>：Clear Sky / Sunset / Dawn の即時切替（<code>DPR ≤ 1.5</code>、バックグラウンドタブ時は自動停止）。</li>
        <li><strong>完全合成 Web Audio 環境音</strong>：外部音声ファイル不要で、湖畔のそよ風とテーマ連動ピアノ3曲をリアルタイム生成。</li>
        <li><strong>静止2層プリズムシャッターカード</strong>：ホバー時のレイアウト揺れを抑えたスライド展開＋リアルタイム稼働遅延表示＆<code>Ctrl/Cmd+K</code>検索。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h4>白昼 FUI パーソナル空間 · <code>apps/me</code></h4>
      <ul>
        <li><strong>晴空線 · Seikū Line（v3.0）</strong>：手描きの空イラスト4枚を現地時刻に合わせてクロスフェードし、WebGL シェーダーが色調・光芒・星空・流れ星を担当（ポインターには控えめな視差のみ）。高架をイラストの新幹線が定期的に走り、ポインター移動やクリックで小さな光片がはじけます。駅移動は列車とベールのトランジション。造物（車両編成）・手記（発車標）・星盤（路線図）・留言（駅ノート）・終点（沿線年表）の5駅構成。</li>
        <li><strong>沿線ライブ情報</strong>：NOW ティッカー、GitHub ブルードットヒートマップ、反転フラップ式発車標、実況天気カプセルと状況に応じたセリフ；事前承認制・Turnstile 保護の駅ノート；手記の閲覧数・いいね・成長段階・<code>[[双方向リンク]]</code> の被リンク表示；駅内の縦型スクロール案内バー。</li>
        <li><strong>カスタマイズ可能なマスコット／案内役モジュール</strong>：白昼 FUI のオリジナル <strong>Observatory Companion</strong> を既定の案内役として内蔵し、管理画面から表示 ON/OFF、R2 立ち絵のアップロード・差し替え・削除、名称とセリフ設定が可能。画像未設定や読込失敗時は既定の案内役へ自動フォールバックし、Phase 2 AI 案内役拡張に対応。</li>
        <li><strong>R2 画像ドラッグ＆貼り付け対応</strong>：記事エディタからクリップボード貼付・ドロップで直接 Cloudflare R2 へアップロード（ブラウザ側 WebP 最適化対応）。</li>
        <li><strong>セルフホストフォント</strong>：<code>Noto Sans SC</code> / <code>Noto Serif SC</code> / <code>Plus Jakarta Sans</code> / <code>JetBrains Mono</code> を同梱し外部 CDN 遅延を排除。</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <h4>エッジ API と多層防御 · <code>apps/server</code> + <code>packages/shared</code></h4>
      <ul>
        <li><strong>統合 Hono Edge Worker</strong>：単一 Worker で <code>viikly.com/api/*</code> と <code>me.viikly.com/api/*</code> を処理し、本番では <code>workers.dev</code> とプレビューURLを無効化。</li>
        <li><strong>D1 トランザクションと R2 整合性</strong>：べき等な初期データ投入、<code>db.batch()</code> によるアトミック JSON バックアップ／復元、マジックバイト検証＋D1 失敗時の R2 自動ロールバックと整合性チェックを搭載。</li>
        <li><strong>多層ホスト分離と防御境界</strong>：本番環境では Zone WAF が主ドメイン宛ての管理・アップロード探索をエッジで遮断（<code>403</code>）し、Worker アプリケーション層も主ドメインからの管理アクセスに <code>404</code> を返却して二重に分離。さらに Zero Trust Access、Host-only HMAC Cookie、厳格 CSRF、SSRF 対策プローブを併用しています（詳細は <a href="../../.github/SECURITY.md">SECURITY.md</a> を参照）。</li>
      </ul>
    </td>
  </tr>
</table>

---

## Cloudflare エッジアーキテクチャ

> 単一 ECS + SQLite 構成から **Cloudflare 無料枠フルスタック**（React 19 + WebGL + Hono + D1 + R2）へ移行し、グローバルエッジでの低遅延配信、サーバー保守ゼロ、そして Aliyun Enterprise Mail（`MX / SPF / DKIM / DMARC` の DNS Only 運用）との無停止共存を実現しました。

<p align="center">
  <img src="../assets/readme/architecture.svg" alt="Viikly Space v2.0.0 Cloudflare エッジ構成図" width="100%" />
</p>

- **厳格なドメイン統制**：フロント／バックエンド双方でデフォルト／プレビュー用ドメイン（`*.pages.dev`・`*.workers.dev`・`*.r2.dev`）のハードコードを完全禁止し、画像配信は独自ドメイン `assets.viikly.com` に統一しています（キャッシュ設計や無料枠上限は [docs/DEPLOY-CLOUDFLARE.md](../DEPLOY-CLOUDFLARE.md) を参照）。
- **確実なバックアップと復旧**：`Viikly // Control` からのワンクリック JSON バックアップ＆復元、`wrangler d1 export`、D1 標準の7日間 Time Travel、および `rclone` による R2 画像アセットの双方向同期に対応。

---

## ロードマップ（稼働中 vs 計画中）

> 本リポジトリでは **稼働中の `v3.0.0` 機能** と **Phase 1–3・将来構想** を明確に区別し、フェーズごとに独立ブランチで開発・検証します。詳細は [docs/ROADMAP.md](../ROADMAP.md) を参照してください。

<table>
  <thead>
    <tr>
      <th align="left" width="160">フェーズ</th>
      <th align="center" width="110">状態</th>
      <th align="left" width="742">範囲と設計方針</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Phase 0 (<code>v2.0.0</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/LIVE-10B981?style=flat-square" alt="LIVE" /></td>
      <td>Cloudflare フルスタック移行、両サイトのビジュアル磨き上げ、Zero Trust＆ドメイン分離、D1/R2 バックアップ基盤とリリース完了</td>
    </tr>
    <tr>
      <td><strong><code>v3.0.0</code> 晴空線</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/LIVE-10B981?style=flat-square" alt="LIVE" /></td>
      <td>晴空線ビジュアル再構築（手描きの空＋WebGL シェーダー、高架を走る新幹線、列車とベールの駅移動、ゲストブック駅 VK04 を含む6駅）に加え、v3.1–v3.3 のバックエンドと最初の UI を前倒し公開：NOW、ヒートマップ、発車標、実況天気、セリフ、ゲストブック、リンク集、手記の反応、管理統計</td>
    </tr>
    <tr>
      <td><strong>Phase 1 (<code>v3.1</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>稼働中：手記の閲覧数/いいねと RSS/Sitemap、<strong>NOW</strong> と GitHub ヒートマップ、発車標、CI ビジュアル回帰。残り：<code>/notes/:slug</code> とエッジ <code>HTMLRewriter</code> SEO、目次、切符シェアカード、スタンプラリー、ポータルからの乗換演出、Cloudflare Web Analytics</td>
    </tr>
    <tr>
      <td><strong>Phase 2 (<code>v3.2</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>稼働中：共通 Turnstile、実況天気、状況セリフ、サウンドスケープ（空の時間帯に合わせてクロスフェードする BGM、雨音・風音、列車の通過音。音源は管理画面からアップロード）；<strong>Yui // Guide</strong> バックエンド準備済み（既定でオフ）。残り：案内役の対話 UI、写真モード、発車メロディ</td>
    </tr>
    <tr>
      <td><strong>Phase 3 (<code>v3.3</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>稼働中：<strong>Guestbook</strong>、<strong>Orbital Links</strong>、<strong>Viikly // Control</strong> 統計、手記ネットワークと webring のバックエンド。残り：<code>/notes/map</code> 路線図、webring フロント、季節イベント</td>
    </tr>
    <tr>
      <td><strong>Future（将来計画）</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/BACKLOG-64748B?style=flat-square" alt="BACKLOG" /></td>
      <td><strong>Webサイト本体4言語対応（简体中文 / English / Deutsch / 日本語）</strong>（Phase 1–3 の順序は変更せず独立実施）およびサブドメイン拡張（<code>aster.viikly.com</code>、<code>kit.viikly.com</code>）</td>
    </tr>
  </tbody>
</table>

---

## クイックスタート＆検証

> 動作要件：**Node.js `>= 22.13.0`**（`24 LTS` 推奨）および **`pnpm 10+`**。

```bash
# 1. ローカル開発用シークレットの準備（Git 管理外）
cp apps/server/.dev.vars.example apps/server/.dev.vars

# 2. 依存関係のインストール・共有パッケージビルド・Wrangler 型生成
pnpm install
pnpm --filter @viikly/shared build
pnpm --filter @viikly/server run types

# 3. ローカル Wrangler D1 スキーマ＆べき等シード初期化
pnpm --filter @viikly/server run db:init:local

# 4. ローカル Worker API (8787) と 2つの Vite フロント (5173 / 5174) を起動
pnpm dev

# 5. 全パッケージ型チェック・本番ビルド・セキュリティ回帰・実 Wrangler E2E
pnpm -r typecheck && pnpm build
pnpm --filter @viikly/server run test:security
pnpm --filter @viikly/server run test:e2e
```

<details>
<summary><strong>セルフホスト＆看板娘カスタマイズガイド</strong></summary>

1. **ドメインと Wrangler 設定の置換**：フォーク後、[apps/server/wrangler.jsonc](../../apps/server/wrangler.jsonc) 内の `database_id`、`routes`、`R2_PUBLIC_BASE_URL`、`CORS_ORIGINS`、`ADMIN_ALLOWED_HOSTS` を独自ドメインへ書き換えてください（詳細は [docs/DEPLOY-CLOUDFLARE.md](../DEPLOY-CLOUDFLARE.md)）。
2. **マスコット画像とセリフのカスタマイズ**：`/manage-portal` の **プロフィール＆ライブ状態** からモジュールの有効／無効、表示名、セリフ一覧の設定および R2 への立ち絵アップロードが可能です。画像を削除した場合や読込エラー時は自動的に既定の **Observatory Companion** へ戻ります。
3. **OSS リポジトリリンクの表示切替**：**サイト基本情報＆ポータル文言** にてリポジトリ URL と表示切替スイッチ（初期値 OFF）を管理できます。

</details>

<details>
<summary><strong>Monorepo ディレクトリ構成を見る</strong></summary>

```text
viikly-space/
├── apps/
│   ├── portal/                 # viikly.com (Cloudflare Pages — 晴空水鏡ポータル)
│   ├── me/                     # me.viikly.com (Cloudflare Pages — パーソナル空間＆管理画面)
│   └── server/                 # Hono Cloudflare Worker API + schema.sql / seed.sql / E2E
├── packages/
│   └── shared/                 # 共通 TypeScript 型定義＆ Zod バリデーション契約
├── docs/
│   ├── i18n/                   # README 多言語版 (en / de / ja)
│   ├── assets/readme/          # 共通バナー・構成図・本番スクリーンショット
│   ├── DEPLOY-CLOUDFLARE.md    # Cloudflare 構築・DB移行・企業メール MX 保全ガイド
│   ├── ROADMAP.md              # Phase 0–3 技術決定・命名規則＆将来ロードマップ
│   └── CHANGELOG.md            # リリース変更履歴
├── archive/ecs-docker/         # 旧 Aliyun ECS (systemd / Nginx / node:sqlite) & Docker アーカイブ
├── .github/                    # GitHub Actions (ci.yml / deploy.yml)・SECURITY.md・テンプレート
└── AGENTS.md                   # AI エージェント向け実装ガードレール＆多言語 README 同期規約
```

</details>

---

## ドキュメント＆ガバナンス

| ドキュメント | 内容 |
| :--- | :--- |
| **[docs/DEPLOY-CLOUDFLARE.md](../DEPLOY-CLOUDFLARE.md)** | Pages + Workers + D1 + R2 デプロイ手順、無料枠上限、DB移行＆メール MX 保全ガイド |
| **[docs/ROADMAP.md](../ROADMAP.md)** | `Phase 0–3` 開発計画、確定ブランド命名一覧＆将来的なサイト多言語化計画 |
| **[AGENTS.md](../../AGENTS.md)** | 開発エージェント規約、デザイン／セキュリティ禁止事項＆多言語 README 同期ルール |
| **[.github/CONTRIBUTING.md](../../.github/CONTRIBUTING.md)** | ブランチ・コミット規約、ビジュアル原則＆ PR 受け入れ基準 |
| **[.github/SECURITY.md](../../.github/SECURITY.md)** | 脆弱性報告窓口、Zero Trust 分離、WAF 境界および多層防御アーキテクチャ概要 |
| **[ASSETS-LICENSE.md](../../ASSETS-LICENSE.md)** | ソースコード・SVG・AI 背景画像・ローカルフォントおよび第三者素材の権利境界 |
| **[docs/CHANGELOG.md](../CHANGELOG.md)** | `v3.0.0`・`v2.x`・`v1.0.0` の変更履歴 |
| **[archive/ecs-docker/](../../archive/ecs-docker/README.md)** | 旧 Aliyun ECS (`systemd` + Nginx + `node:sqlite`) と Docker 構成のアーカイブ |

---

## 謝辞

この小さなサイトは、ひとりの作者と疲れ知らずの仲間たちによって作られました。心より感謝します：

| 分野 | 感謝の対象 | 貢献 |
| :--- | :--- | :--- |
| AI 画像生成 | **Gemini Nano Banana 3** | 晴空と水鏡の背景イラスト、新幹線のイラスト、キャラクター補完と素材の修正 |
| AI プログラミング | **Claude Opus 5.5** · **Gemini 4 Neon** | アーキテクチャ設計、フロントエンド／バックエンド実装、コードレビュー、テスト、そして数え切れないリファクタリング |
| ホスティング＆エッジ | **[Cloudflare](https://www.cloudflare.com/)** | Pages / Workers / D1 / R2 の無料枠により、2 つのサイトと API をサーバー管理なしでグローバルエッジ上に運用 |
| フロントエンド | [React](https://react.dev/) · [Vite](https://vite.dev/) · [Tailwind CSS](https://tailwindcss.com/) · [Framer Motion](https://motion.dev/) · [Lucide](https://lucide.dev/) | UI、ビルド、スタイリング、アニメーション＆アイコン |
| バックエンド＆契約 | [Hono](https://hono.dev/) · [Zod](https://zod.dev/) · [Wrangler](https://developers.cloudflare.com/workers/wrangler/) | エッジ API ルーティング、共有スキーマ検証、ローカル／リモートのデプロイツール |
| テスト＆型 | [Playwright](https://playwright.dev/) · [TypeScript](https://www.typescriptlang.org/) | E2E ＆ビジュアル回帰テスト、リポジトリ全体の型安全 |
| オープンデータ | [Open-Meteo](https://open-meteo.com/) | API キー不要のオープン気象データ |
| フォント | `Noto Sans SC` / `Noto Serif SC` · `Plus Jakarta Sans` · `JetBrains Mono` · [Fontsource](https://fontsource.org/) | 和欧文フォント（`SIL OFL 1.1`）とそのセルフホスト配信 |

そして、すべてのオープンソースメンテナーの皆さんに感謝を。このサイトのすべての行は、皆さんの肩の上に立っています。

---

## ライセンス

本リポジトリのオリジナルソースコードおよび独自制作 SVG は **[MIT License](../../LICENSE)** の下で公開されています。

> **第三者素材・著作権に関する注記**：権利境界の詳細は **[ASSETS-LICENSE.md](../../ASSETS-LICENSE.md)** を参照してください。MIT ライセンスの適用対象は **本リポジトリ内のオリジナルソースコードとオリジナル SVG のみ** であり、第三者のアニメ・キャラクター画像は同梱していません（管理画面から R2 にアップロードするカスタム画像の権利処理は各サイト管理者の責任となります）。AI 生成背景イラスト（Google Gemini）および同梱フォント（`Noto Sans SC`・`Noto Serif SC`・`Plus Jakarta Sans`・`JetBrains Mono`、`SIL OFL 1.1`）は各原ライセンスに従います。

---

<p align="center">
  <strong>Designed &amp; built by Viikly.</strong><br />
  <sub>Clear skies, mirror water, and quiet builds at the edge.</sub><br /><br />
  <a href="https://viikly.com">viikly.com</a> &nbsp;·&nbsp;
  <a href="https://me.viikly.com">me.viikly.com</a><br />
  <sub>Copyright © 2026 Viikly</sub>
</p>

# Pomoya

気持ちに寄り添うポモドーロタイマー。C# と ASP.NET Core Razor Pages で作られた Web アプリのベースです。

## 必要なもの

- .NET 11 SDK

## 起動方法

```bash
dotnet run
```

表示されたローカル URL をブラウザーで開いてください。既定では集中 25 分、休憩 5 分のタイマーを使えます。

## 使い方

- **海辺の背景** — 参考写真の島、松、船、水面をSVGコードで描画します。写真ファイルは不要です。気分を選ぶと空の色が変わり、雲はゆっくり流れます。「視差効果を減らす」設定では雲が止まります。
- **YouTube** — 公開プレイリストのURLまたはIDを入力し、表示されたYouTubeプレイヤーで再生します。タイマーを一時停止したり、PiPで表示したりしても、音楽は元のタブで独立して再生されます。タブを閉じると停止し、バックグラウンド・画面ロック中の再生可否はブラウザーとYouTubeに依存します。
- **空の色** — 現在の動画IDから公開サムネイルを取得し、ブラウザーで代表色を計算します。曲の途中でスキップしても、その瞬間の空色から新しい色まで8秒かけて変化します。取得できない場合は直前の色を維持します。APIキーは不要ですが、YouTubeへの通信と、サーバーまたはCloudflare Pages Functionから `i.ytimg.com` への接続が必要です。
- **PiP** — `localhost` またはHTTPSで開き、「PiPで表示」を押すと、残り時間とモードを別ウィンドウに表示します。Document PiP対応ブラウザーではそのウィンドウから開始・一時停止でき、Video PiPのみの対応ブラウザーでは表示専用です。

## 構成

- `Program.cs` — ASP.NET Core の起動と Razor Pages の設定
- `Pages/` — Razor Pages の画面
- `wwwroot/css/site.css` — レスポンシブな画面スタイル
- `Pages/Shared/_Harbor.cshtml`、`wwwroot/images/harbor.svg` — 空、流れる雲と海辺の風景
- `wwwroot/js/` — タイマー、PiP、プレイリストと色の同期

## ビルド

```bash
dotnet build
```

Node.js 22.7 以降で `node --test tests/playlist-colors.test.mjs tests/harbor-playback.test.mjs` を実行すると、外部通信なしでURLの解析、代表色の抽出、曲を切り替えたときの8秒の遷移を確認できます。

## Cloudflare Pagesへのデプロイ

Cloudflare Pagesでは `wwwroot/` を静的サイトとして配信し、`functions/api/thumbnails/[videoId].js` がサムネイルAPIを処理します。Razor Pagesをビルド時に実行する必要はありません。

1. CloudflareでPagesプロジェクト `pomoya` を作成します。
2. Wranglerを実行できる環境で、リポジトリのルートからデプロイします。

```bash
npx wrangler pages deploy ./wwwroot --project-name pomoya
```

ローカルでPages Functionsを含む動作を確認するには次を実行します。

```bash
npx wrangler pages dev ./wwwroot
```

`wrangler.toml`にはPagesの出力ディレクトリと互換日を設定済みです。Git連携でデプロイする場合は、ビルドコマンドを空欄、出力ディレクトリを `wwwroot` に設定してください。

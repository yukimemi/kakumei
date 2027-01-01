<h1 align="center">
  <img src="assets/logo.svg" alt="革命 — みんなで大富豪" width="560">
</h1>

<p align="center">
  <img src="assets/demo.gif" alt="2台のスマホで遊ぶ様子。パパが4枚出しで革命を起こすと、両方の画面が同時に赤く染まり、カードの強さがひっくり返る。最後はパパが一抜けして大富豪になる。" width="792">
</p>

スマホを持ち寄って遊ぶ大富豪の PWA。1人が部屋をつくり、残りは QR コードか4桁の番号で参加する。

- 2〜8人。足りない席は CPU が座る
- 効果音も BGM も、全員の端末で同じ瞬間に鳴る。「合奏」にすると1台ずつ違う楽器を担当する
- 音がずれて聞こえるときは「自動で合わせる」。1台のマイクで全員の音を聞き比べて直す
- 途中で切れても同じ席に戻れる。1分戻らないときは CPU が代わりに打つ
- 勝負は中断できる。アプリを閉じても、3日以内なら続きから遊べる

## ルール

親がロビーで切り替える。

| 初期値 | ルール |
|---|---|
| オン | 革命、階段、階段革命、8切り、しばり、スペ3返し、都落ち、下剋上、カード交換、パスしたらお休み |
| オフ | 11バック、数しばり、5飛ばし、7渡し、9リバース、10捨て、反則上がり |

ジョーカーは 0〜2枚、持ち時間はなし・20秒・40秒。

## 遊ぶ

```sh
pnpm install
pnpm play      # ビルドして http://<PCのIP>:8787 で公開
```

同じ Wi-Fi のスマホから開ける。`http` では PWA のインストールと画面の消灯防止が効かないので、普段使いには公開する。

## 公開する

`main` に入ると GitHub Actions が https://kakumei.yukimemi.party に公開する(以前の https://kakumei.oshilink.workers.dev も使える)。リポジトリのシークレット `CLOUDFLARE_API_TOKEN` が必要。

Cloudflare Workers と Durable Objects で動く。手元から公開するなら:

```sh
pnpm exec wrangler login   # 初回だけ
pnpm release
```

## 開発

```sh
pnpm dev:worker   # 部屋サーバー
pnpm dev          # 画面 (/api は上に中継)
pnpm lint && pnpm build && pnpm test
```

上の GIF は `pnpm build && pnpm demo` で撮り直せる(ffmpeg が必要。ブラウザがなければ先に `pnpm exec playwright-core install chromium`)。`main` の画面やルールが変わると、GitHub Actions が撮り直して PR を出す。

| 場所 | 中身 |
|---|---|
| `src/game/` | ルール、合法手、CPU。画面とサーバーの両方が使う |
| `worker/room.ts` | 部屋の状態遷移。時刻と乱数は引数で受け取る |
| `worker/index.ts` | 通信、保存、アラーム |
| `src/net/` | 接続と時計合わせ |
| `src/audio/` | 合成音源、BGM、効果音 |
| `src/fx/` | 演出 |
| `scripts/demo/` | README の GIF の録画。`story.ts` が見せ場を決める |

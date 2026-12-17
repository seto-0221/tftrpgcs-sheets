# tftrpgcs-sheets
タクティカル祓魔師TRPGの非公式キャラクターシート作成サイト「人物照会DB」です。

- 公開URL: https://seto-0221.github.io/tftrpgcs-sheets/
- 画面: React + Vite（GitHub Pages に自動公開）
- データ・ログイン・立ち絵: Supabase（行単位の制限で、非公開シートと非公開の背景欄は持ち主だけが読める）

## 開発
```
npm install
npm run dev
```
`main` に push すると `.github/workflows/deploy.yml` で公開されます。
`keepalive.yml` は Supabase の無料プロジェクトが止まらないよう、毎日1回だけ軽く読みに行きます。

『タクティカル祓魔師TRPG』非公式ファンツールです。ロゴは公式の二次創作向け素材を使用しています。

# ログインメールの文面（Supabase Auth → Emails → Templates に貼る）

独自のメール送信（SMTP）をつないだあとでないと編集できない。
`{{ .ConfirmationURL }}` はSupabaseがリンクに置き換える部分なので、そのまま残すこと。

## Magic Link（2回目以降のログイン）

件名:

```
【人物照会DB】ログイン用のリンク
```

本文:

```html
<div style="font-family:'Hiragino Sans','Noto Sans JP',sans-serif;color:#16181d;max-width:520px;line-height:1.8">
  <p style="margin:0 0 4px;font-size:12px;color:#5c6070">環境庁 神祇部</p>
  <p style="margin:0 0 20px;font-size:20px;font-weight:700">人物照会DB</p>
  <p>タクティカル祓魔師TRPG 非公式キャラシサイト「人物照会DB」へのログインを受け付けました。下のボタンを押すとログインできます。</p>
  <p style="margin:24px 0"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#17181c;color:#fff;text-decoration:none;font-weight:700;padding:14px 28px">ログインする</a></p>
  <p style="font-size:13px;color:#5c6070">このリンクは一度だけ使えます。時間がたつと使えなくなるので、その場合はもう一度サイトからメールを送ってください。<br>心当たりがない場合は、このメールを無視してください。何も起こりません。</p>
  <hr style="border:0;border-top:1px solid #e1e3e8;margin:24px 0 12px">
  <p style="font-size:12px;color:#5c6070;margin:0">このメールは送信専用です。返信はできません。<br>https://env-zingidb.jp/</p>
</div>
```

## Confirm signup（はじめてのログイン＝新規登録）

件名:

```
【人物照会DB】登録の確認
```

本文:

```html
<div style="font-family:'Hiragino Sans','Noto Sans JP',sans-serif;color:#16181d;max-width:520px;line-height:1.8">
  <p style="margin:0 0 4px;font-size:12px;color:#5c6070">環境庁 神祇部</p>
  <p style="margin:0 0 20px;font-size:20px;font-weight:700">人物照会DB</p>
  <p>タクティカル祓魔師TRPG 非公式キャラシサイト「人物照会DB」へのご登録ありがとうございます。下のボタンを押すと登録が完了し、そのままログインします。</p>
  <p style="margin:24px 0"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#17181c;color:#fff;text-decoration:none;font-weight:700;padding:14px 28px">登録してログインする</a></p>
  <p style="font-size:13px;color:#5c6070">このリンクは一度だけ使えます。<br>心当たりがない場合は、このメールを無視してください。登録は行われません。</p>
  <hr style="border:0;border-top:1px solid #e1e3e8;margin:24px 0 12px">
  <p style="font-size:12px;color:#5c6070;margin:0">このメールは送信専用です。返信はできません。<br>https://env-zingidb.jp/</p>
</div>
```

## Change email address（メールアドレスの変更。使う場合のみ）

件名:

```
【人物照会DB】メールアドレス変更の確認
```

本文:

```html
<div style="font-family:'Hiragino Sans','Noto Sans JP',sans-serif;color:#16181d;max-width:520px;line-height:1.8">
  <p style="margin:0 0 20px;font-size:20px;font-weight:700">人物照会DB</p>
  <p>ログインに使うメールアドレスを {{ .NewEmail }} に変える手続きを受け付けました。下のボタンを押すと変更が完了します。</p>
  <p style="margin:24px 0"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#17181c;color:#fff;text-decoration:none;font-weight:700;padding:14px 28px">変更を確定する</a></p>
  <p style="font-size:13px;color:#5c6070">心当たりがない場合は、このメールを無視してください。</p>
</div>
```

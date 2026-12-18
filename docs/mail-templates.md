# ログインメールの文面（Supabase Auth → Emails → Templates に貼る）

- 差出人名（Sender name）: `環境庁神祇部人物照会DB`
- 差出人アドレス（Sender email）: `noreply@env-zingidb.jp`

独自のメール送信（SMTP）をつないだあとでないと編集できない。
`{{ .ConfirmationURL }}` `{{ .Email }}` `{{ .NewEmail }}` はSupabaseが置き換える部分なので、そのまま残すこと。
有効期限の「1時間」は、Supabaseの Email OTP Expiration（初期値3600秒）に合わせてある。変えたら文面も直す。

## Magic Link（ログイン）

件名: `【人物照会DB】照会端末への接続許可について（通知）`

```html
<div style="background:#ffffff;padding:0;margin:0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;font-family:'Hiragino Sans','Noto Sans JP','Yu Gothic',sans-serif;color:#16181d;border-collapse:collapse">
  <tr><td style="background:#17181c;padding:18px 24px 16px;border-bottom:3px solid #c8282e"><table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="padding:0 14px 0 0;vertical-align:middle"><img src="https://env-zingidb.jp/mail/emblem-w.png" width="42" height="45" alt="" style="display:block;border:0"></td><td style="vertical-align:middle">
    <div style="color:#9a9eaa;font-size:11px;letter-spacing:.12em;font-family:Menlo,Consolas,monospace">ENV-ZINGI DB</div>
    <div style="color:#ffffff;font-size:13px;margin-top:6px">環境庁 神祇部</div>
    <div style="color:#ffffff;font-size:22px;font-weight:700;letter-spacing:.04em">人物照会DB</div>
  </td></tr></table></td></tr>
  <tr><td style="padding:22px 24px 0">
    <div style="font-size:11px;color:#c8282e;letter-spacing:.14em;font-family:Menlo,Consolas,monospace">&#9632; ACCESS NOTICE</div>
    <div style="font-size:19px;font-weight:700;margin:6px 0 14px;line-height:1.5">照会端末への接続許可について（通知）</div>
    <div style="font-size:14px;line-height:1.9">標記について、下記の宛先より照会端末への接続申請がありましたので、通知します。<br>本人による申請であれば、下の「接続を許可する」を押してください。そのままログインが完了します。</div>
    <div style="text-align:center;font-size:13px;margin:18px 0 6px;color:#5c6070">記</div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="border-top:1px solid #16181d;border-bottom:1px solid #e1e3e8;width:100%"><tr><td style="padding:6px 12px 6px 0;color:#5c6070;font-size:12px;white-space:nowrap;vertical-align:top;font-family:Menlo,Consolas,monospace;letter-spacing:.04em">申請者</td><td style="padding:6px 0;font-size:14px">{{ .Email }}</td></tr><tr><td style="padding:6px 12px 6px 0;color:#5c6070;font-size:12px;white-space:nowrap;vertical-align:top;font-family:Menlo,Consolas,monospace;letter-spacing:.04em">用件</td><td style="padding:6px 0;font-size:14px">人物照会DBへのログイン</td></tr><tr><td style="padding:6px 12px 6px 0;color:#5c6070;font-size:12px;white-space:nowrap;vertical-align:top;font-family:Menlo,Consolas,monospace;letter-spacing:.04em">有効期限</td><td style="padding:6px 0;font-size:14px">本通知の送信から1時間・1回限り</td></tr></table>
    <div style="margin:24px 0 8px"><a href="{{ .ConfirmationURL }}" style="display:block;background:#17181c;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;text-align:center;padding:16px 12px;border-left:6px solid #c8282e">接続を許可する</a></div>
    <div style="font-size:12px;color:#5c6070;line-height:1.8">有効期限を過ぎた場合は、お手数ですがサイトから改めて申請してください。<br>本申請に心当たりがない場合は、本通知を破棄してください。何も起こりません。</div>
    <div style="text-align:right;font-size:13px;margin:16px 0 0">以上</div>
  </td></tr>
  <tr><td style="padding:20px 24px 28px">
    <div style="border-top:1px solid #e1e3e8;padding-top:12px;font-size:11px;color:#8a8e9a;line-height:1.8">
      本通知は送信専用です。返信には対応しておりません。<br>
      ※これは『タクティカル祓魔師TRPG』の非公式キャラクターシートサイト「人物照会DB」からのログイン用メールです。公式・実在の行政機関とは関係ありません。<br>
      https://env-zingidb.jp/
    </div>
  </td></tr>
</table></div>
```

## Confirm signup（はじめてのログイン＝新規登録）

件名: `【人物照会DB】照会端末の利用者登録について（通知）`

```html
<div style="background:#ffffff;padding:0;margin:0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;font-family:'Hiragino Sans','Noto Sans JP','Yu Gothic',sans-serif;color:#16181d;border-collapse:collapse">
  <tr><td style="background:#17181c;padding:18px 24px 16px;border-bottom:3px solid #c8282e"><table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="padding:0 14px 0 0;vertical-align:middle"><img src="https://env-zingidb.jp/mail/emblem-w.png" width="42" height="45" alt="" style="display:block;border:0"></td><td style="vertical-align:middle">
    <div style="color:#9a9eaa;font-size:11px;letter-spacing:.12em;font-family:Menlo,Consolas,monospace">ENV-ZINGI DB</div>
    <div style="color:#ffffff;font-size:13px;margin-top:6px">環境庁 神祇部</div>
    <div style="color:#ffffff;font-size:22px;font-weight:700;letter-spacing:.04em">人物照会DB</div>
  </td></tr></table></td></tr>
  <tr><td style="padding:22px 24px 0">
    <div style="font-size:11px;color:#c8282e;letter-spacing:.14em;font-family:Menlo,Consolas,monospace">&#9632; REGISTRATION NOTICE</div>
    <div style="font-size:19px;font-weight:700;margin:6px 0 14px;line-height:1.5">照会端末の利用者登録について（通知）</div>
    <div style="font-size:14px;line-height:1.9">標記について、下記の宛先より利用者登録の申請を受理しました。<br>下の「登録を確定する」を押すと登録が完了し、そのままログインします。</div>
    <div style="text-align:center;font-size:13px;margin:18px 0 6px;color:#5c6070">記</div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="border-top:1px solid #16181d;border-bottom:1px solid #e1e3e8;width:100%"><tr><td style="padding:6px 12px 6px 0;color:#5c6070;font-size:12px;white-space:nowrap;vertical-align:top;font-family:Menlo,Consolas,monospace;letter-spacing:.04em">申請者</td><td style="padding:6px 0;font-size:14px">{{ .Email }}</td></tr><tr><td style="padding:6px 12px 6px 0;color:#5c6070;font-size:12px;white-space:nowrap;vertical-align:top;font-family:Menlo,Consolas,monospace;letter-spacing:.04em">用件</td><td style="padding:6px 0;font-size:14px">人物照会DBへの利用者登録</td></tr><tr><td style="padding:6px 12px 6px 0;color:#5c6070;font-size:12px;white-space:nowrap;vertical-align:top;font-family:Menlo,Consolas,monospace;letter-spacing:.04em">有効期限</td><td style="padding:6px 0;font-size:14px">本通知の送信から1時間・1回限り</td></tr></table>
    <div style="margin:24px 0 8px"><a href="{{ .ConfirmationURL }}" style="display:block;background:#17181c;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;text-align:center;padding:16px 12px;border-left:6px solid #c8282e">登録を確定する</a></div>
    <div style="font-size:12px;color:#5c6070;line-height:1.8">本申請に心当たりがない場合は、本通知を破棄してください。登録は行われません。</div>
    <div style="text-align:right;font-size:13px;margin:16px 0 0">以上</div>
  </td></tr>
  <tr><td style="padding:20px 24px 28px">
    <div style="border-top:1px solid #e1e3e8;padding-top:12px;font-size:11px;color:#8a8e9a;line-height:1.8">
      本通知は送信専用です。返信には対応しておりません。<br>
      ※これは『タクティカル祓魔師TRPG』の非公式キャラクターシートサイト「人物照会DB」からのログイン用メールです。公式・実在の行政機関とは関係ありません。<br>
      https://env-zingidb.jp/
    </div>
  </td></tr>
</table></div>
```

## Change email address（メールアドレスの変更）

件名: `【人物照会DB】登録宛先の変更について（通知）`

```html
<div style="background:#ffffff;padding:0;margin:0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;font-family:'Hiragino Sans','Noto Sans JP','Yu Gothic',sans-serif;color:#16181d;border-collapse:collapse">
  <tr><td style="background:#17181c;padding:18px 24px 16px;border-bottom:3px solid #c8282e"><table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="padding:0 14px 0 0;vertical-align:middle"><img src="https://env-zingidb.jp/mail/emblem-w.png" width="42" height="45" alt="" style="display:block;border:0"></td><td style="vertical-align:middle">
    <div style="color:#9a9eaa;font-size:11px;letter-spacing:.12em;font-family:Menlo,Consolas,monospace">ENV-ZINGI DB</div>
    <div style="color:#ffffff;font-size:13px;margin-top:6px">環境庁 神祇部</div>
    <div style="color:#ffffff;font-size:22px;font-weight:700;letter-spacing:.04em">人物照会DB</div>
  </td></tr></table></td></tr>
  <tr><td style="padding:22px 24px 0">
    <div style="font-size:11px;color:#c8282e;letter-spacing:.14em;font-family:Menlo,Consolas,monospace">&#9632; AMENDMENT NOTICE</div>
    <div style="font-size:19px;font-weight:700;margin:6px 0 14px;line-height:1.5">登録宛先の変更について（通知）</div>
    <div style="font-size:14px;line-height:1.9">標記について、登録宛先の変更申請を受理しました。<br>下の「変更を確定する」を押すと、以後のログインには新しい宛先が使われます。</div>
    <div style="text-align:center;font-size:13px;margin:18px 0 6px;color:#5c6070">記</div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="border-top:1px solid #16181d;border-bottom:1px solid #e1e3e8;width:100%"><tr><td style="padding:6px 12px 6px 0;color:#5c6070;font-size:12px;white-space:nowrap;vertical-align:top;font-family:Menlo,Consolas,monospace;letter-spacing:.04em">旧宛先</td><td style="padding:6px 0;font-size:14px">{{ .Email }}</td></tr><tr><td style="padding:6px 12px 6px 0;color:#5c6070;font-size:12px;white-space:nowrap;vertical-align:top;font-family:Menlo,Consolas,monospace;letter-spacing:.04em">新宛先</td><td style="padding:6px 0;font-size:14px">{{ .NewEmail }}</td></tr><tr><td style="padding:6px 12px 6px 0;color:#5c6070;font-size:12px;white-space:nowrap;vertical-align:top;font-family:Menlo,Consolas,monospace;letter-spacing:.04em">有効期限</td><td style="padding:6px 0;font-size:14px">本通知の送信から1時間・1回限り</td></tr></table>
    <div style="margin:24px 0 8px"><a href="{{ .ConfirmationURL }}" style="display:block;background:#17181c;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;text-align:center;padding:16px 12px;border-left:6px solid #c8282e">変更を確定する</a></div>
    <div style="font-size:12px;color:#5c6070;line-height:1.8">本申請に心当たりがない場合は、本通知を破棄してください。宛先は変更されません。</div>
    <div style="text-align:right;font-size:13px;margin:16px 0 0">以上</div>
  </td></tr>
  <tr><td style="padding:20px 24px 28px">
    <div style="border-top:1px solid #e1e3e8;padding-top:12px;font-size:11px;color:#8a8e9a;line-height:1.8">
      本通知は送信専用です。返信には対応しておりません。<br>
      ※これは『タクティカル祓魔師TRPG』の非公式キャラクターシートサイト「人物照会DB」からのログイン用メールです。公式・実在の行政機関とは関係ありません。<br>
      https://env-zingidb.jp/
    </div>
  </td></tr>
</table></div>
```

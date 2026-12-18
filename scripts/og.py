# 共有カード（1200×630）をシートごとに描く。prerender.mjs から呼ばれる
# 使い方: python3 scripts/og.py <list.json> <出力フォルダ> <キャッシュフォルダ>
import hashlib, io, json, os, sys, urllib.request
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = os.path.join(ROOT, ".fonts")
W, H = 1200, 630
SUMI, SUMI2, SHU, WHITE, GRAY, DIM = (23, 24, 28), (36, 38, 44), (200, 40, 46), (255, 255, 255), (154, 158, 170), (92, 96, 112)


def jp(size, weight="Bold"):
    f = ImageFont.truetype(os.path.join(FONTS, "NotoSansJP[wght].ttf"), size)
    try:
        f.set_variation_by_name(weight)
    except Exception:
        pass
    return f


def mono(size):
    return ImageFont.truetype(os.path.join(FONTS, "ShareTechMono-Regular.ttf"), size)


def en(size):
    return ImageFont.truetype(os.path.join(FONTS, "ChakraPetch-SemiBold.ttf"), size)


EMBLEM = Image.open(os.path.join(ROOT, "public", "mail", "emblem-w.png")).convert("RGBA")


def tinted(im, alpha):
    a = im.getchannel("A").point(lambda v: int(v * alpha))
    out = Image.new("RGBA", im.size, (255, 255, 255, 0))
    out.putalpha(a)
    return out


def base():
    im = Image.new("RGB", (W, H), SUMI)
    d = ImageDraw.Draw(im, "RGBA")
    # 帯の中だけに入れる斜線と × の地紋（サイトの舞台と同じ作法）
    for x in range(-H, W, 22):
        d.line([(x, H), (x + H, 0)], fill=(255, 255, 255, 9), width=1)
    for y in range(36, H, 72):
        for x in range(36, W, 72):
            d.line([(x - 5, y - 5), (x + 5, y + 5)], fill=(255, 255, 255, 22), width=1)
            d.line([(x - 5, y + 5), (x + 5, y - 5)], fill=(255, 255, 255, 22), width=1)
    return im


Image.MAX_IMAGE_PIXELS = 40_000_000  # 巨大な画像（展開すると膨れる画像）で止まらないように
MAX_BYTES = 10 * 1024 * 1024


def fetch(url):
    # シートに書かれた外部URLを読むので、http(s) だけ・10MBまでに絞る
    if not url.startswith(("https://", "http://")):
        raise ValueError("not http(s)")
    with urllib.request.urlopen(url, timeout=30) as r:
        body = r.read(MAX_BYTES + 1)
    if len(body) > MAX_BYTES:
        raise ValueError("too large")
    return Image.open(io.BytesIO(body)).convert("RGBA")


def fit_text(d, text, font_fn, size, max_w, min_size):
    while size > min_size:
        f = font_fn(size)
        if d.textlength(text, font=f) <= max_w:
            return f
        size -= 2
    f = font_fn(min_size)
    while text and d.textlength(text + "…", font=f) > max_w:
        text = text[:-1]
    return f, text + "…" if text else ""


def card(e):
    im = base()
    d = ImageDraw.Draw(im, "RGBA")
    art_left = 700
    # 立ち絵：上半身が入るよう、横幅を合わせて上から切り出す。左端はぼかして地に溶かす
    if e.get("img"):
        try:
            a = fetch(e["img"])
            k = max(520 / a.width, 0)
            a = a.resize((max(1, int(a.width * k)), max(1, int(a.height * k))), Image.LANCZOS)
            if a.height < H:  # 横長の絵は高さに合わせる
                k = H / a.height
                a = a.resize((int(a.width * k), H), Image.LANCZOS)
            top = 0
            a = a.crop((0, top, min(a.width, 560), min(a.height, top + H)))
            x = W - a.width - 20 if a.width < 560 else W - a.width
            mask = Image.new("L", a.size, 255)
            md = ImageDraw.Draw(mask)
            for i in range(80):
                md.line([(i, 0), (i, a.height)], fill=int(255 * i / 80))
            alpha = Image.composite(a.getchannel("A"), Image.new("L", a.size, 0), mask)
            a.putalpha(alpha)
            im.paste(a, (x, 0), a)
            art_left = x
        except Exception as ex:  # 画像が取れなくても札は作る
            print("image failed", e["id"], ex, file=sys.stderr)
            e["img"] = None
    if not e.get("img"):
        big = tinted(EMBLEM.resize((300, 321), Image.LANCZOS), 0.10 if e["id"] != "default" else 0.9)
        im.paste(big, (W - 380, (H - 321) // 2), big)
        if e["id"] != "default":
            d.text((W - 230, H - 90), "NO IMAGE", font=en(22), fill=(255, 255, 255, 60), anchor="mm")

    # 上の欄：機関名
    small = tinted(EMBLEM.resize((34, 36), Image.LANCZOS), 1)
    im.paste(small, (64, 56), small)
    d.text((112, 56), "ENV-ZINGI DB", font=mono(18), fill=GRAY)
    d.text((112, 76), "環境庁 神祇部 人物照会DB", font=jp(18, "Medium"), fill=WHITE)

    # 台帳名
    y = 196
    d.rectangle([64, y + 6, 76, y + 18], fill=SHU)
    d.text((88, y), e["label"], font=jp(22, "Bold"), fill=WHITE)

    # 氏名：括弧で挟む。1行に入らなければ2行に折り、それでも入らなければ末尾を省く
    max_w = min(art_left - 64 - 40, 680) - 70
    lines, f = None, None
    for size in range(84, 54, -2):
        f = jp(size, "Black")
        if d.textlength(e["name"], font=f) <= max_w:
            lines = [e["name"]]
            break
    if not lines:
        name = e["name"]
        cut = next((i for i, ch in enumerate(name) if ch in "(（" and i > 0), None) or next((i for i, ch in enumerate(name) if ch in " 　" and i > 0), None)
        # まず読みや括弧の前で折る。だめなら文字単位で2行に詰める
        if cut:
            for size in range(56, 42, -2):
                f = jp(size, "Black")
                if d.textlength(name[:cut], font=f) <= max_w and d.textlength(name[cut:].strip(), font=f) <= max_w:
                    lines = [name[:cut], name[cut:].strip()]
                    break
        if not lines:
            for size in range(56, 38, -2):
                f = jp(size, "Black")
                a = ""
                for ch in name:
                    if d.textlength(a + ch, font=f) > max_w:
                        break
                    a += ch
                b = name[len(a):]
                if b and d.textlength(b, font=f) <= max_w:
                    lines = [a, b]
                    break
        if not lines:
            b = name[len(a):]
            while b and d.textlength(b + "…", font=f) > max_w:
                b = b[:-1]
            lines = [a, b + "…"]
    ny = 250 if len(lines) == 1 else 236
    lh = int(f.size * 1.25)
    br = jp(f.size, "Light")
    bottom = ny + lh * len(lines)
    d.text((64, ny), "[", font=br, fill=DIM)
    nx = 64 + d.textlength("[", font=br) + 10
    for i, t in enumerate(lines):
        d.text((nx, ny + i * lh), t, font=f, fill=WHITE)
    last_w = d.textlength(lines[-1], font=f)
    d.text((nx + last_w + 10, ny + lh * (len(lines) - 1)), "]", font=br, fill=DIM)
    ly = bottom + 20
    d.rectangle([64, ly, 64 + 120, ly + 4], fill=WHITE)
    d.rectangle([184, ly, 184 + 60, ly + 4], fill=SHU)
    d.rectangle([244, ly, min(art_left - 40, 760), ly + 1], fill=(255, 255, 255, 50))

    if e.get("line1"):
        r1 = fit_text(d, e["line1"], lambda s: jp(s, "Bold"), 30, art_left - 104, 20)
        f1, t1 = (r1 if isinstance(r1, tuple) else (r1, e["line1"]))
        d.text((64, ly + 28), t1, font=f1, fill=WHITE)
    if e.get("line2"):
        d.text((64, ly + 76), e["line2"], font=jp(24, "Medium"), fill=GRAY)

    # 下の欄：住所
    d.text((64, H - 66), e["domain"], font=mono(20), fill=GRAY)
    d.rectangle([0, H - 6, W, H], fill=SHU)
    return im


def main():
    items = json.load(open(sys.argv[1]))
    out, cache = sys.argv[2], sys.argv[3]
    os.makedirs(out, exist_ok=True)
    os.makedirs(cache, exist_ok=True)
    made = reused = 0
    for e in items:
        key = hashlib.sha1(json.dumps(e, sort_keys=True, ensure_ascii=False).encode() + b"v2").hexdigest()[:16]
        c = os.path.join(cache, f"{e['id']}-{key}.jpg")
        if not os.path.exists(c):
            for old in os.listdir(cache):
                if old.startswith(e["id"] + "-"):
                    os.remove(os.path.join(cache, old))
            card(e).save(c, "JPEG", quality=84, optimize=True, progressive=True)
            made += 1
        else:
            reused += 1
        with open(c, "rb") as src, open(os.path.join(out, f"{e['id']}.jpg"), "wb") as dst:
            dst.write(src.read())
        e["og"] = key
    json.dump(items, open(sys.argv[1], "w"), ensure_ascii=False)
    print(f"og: {made} made, {reused} reused", file=sys.stderr)


if __name__ == "__main__":
    main()

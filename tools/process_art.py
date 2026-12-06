"""assets/raw/*.png → 게임용 에셋으로 가공.

 - 캐릭터/적/아이콘: 테두리에서 이어진 흰 배경을 투명 처리, 외곽 반투명 보정, 여백 정리, 리사이즈
     → assets/chars/<id>.png (320px), assets/icons/<id>.png (128px)
 - 배경(bg_*): 1280px JPG → assets/bg/<id>.jpg
 - 결과 목록을 js/asset-manifest.js 로 기록 (art.js가 이 목록에 있는 것만 이미지로 사용)
사용법: python tools/process_art.py [id ...]
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "assets", "raw")
KEY = (255, 0, 255)


def dilate(mask, r):
    out = mask.copy()
    for _ in range(r):
        m = out.copy()
        m[1:, :] |= out[:-1, :]; m[:-1, :] |= out[1:, :]
        m[:, 1:] |= out[:, :-1]; m[:, :-1] |= out[:, 1:]
        out = m
    return out


def cutout(img):
    rgb = img.convert("RGB")
    w, h = rgb.size
    filled = rgb.copy()
    # 테두리 여러 지점에서 플러드필 (흰 배경만, 외곽선에서 멈춤)
    pts = [(x, 0) for x in range(0, w, 16)] + [(x, h - 1) for x in range(0, w, 16)] + \
          [(0, y) for y in range(0, h, 16)] + [(w - 1, y) for y in range(0, h, 16)]
    arr0 = np.asarray(rgb)
    for p in pts:
        px = arr0[p[1], p[0]]
        if px.min() > 225 and filled.getpixel(p) != KEY:
            ImageDraw.floodfill(filled, p, KEY, thresh=60)
    f = np.asarray(filled)
    bg = (f[:, :, 0] == 255) & (f[:, :, 1] == 0) & (f[:, :, 2] == 255)
    a = np.asarray(rgb).astype(np.float32)
    alpha = np.where(bg, 0.0, 1.0)
    # 배경과 맞닿은 가장자리: 흰색과 섞인 정도로 알파 추정 후 색 복원
    edge = dilate(bg, 3) & ~bg
    lum = a.min(axis=2)
    ea = np.clip((255.0 - lum) / 170.0, 0.0, 1.0)
    alpha = np.where(edge, ea, alpha)
    safe = np.maximum(alpha, 1e-3)[..., None]
    col = np.where(edge[..., None], np.clip((a - (1 - alpha[..., None]) * 255.0) / safe, 0, 255), a)
    out = np.dstack([col, alpha * 255.0]).astype(np.uint8)
    leak = bg.mean()
    return Image.fromarray(out, "RGBA"), leak


def fit(img, size, pad=0.04):
    bbox = img.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox()
    if bbox:
        img = img.crop(bbox)
    w, h = img.size
    side = int(max(w, h) * (1 + pad * 2))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(img, ((side - w) // 2, side - h - int(side * pad)))  # 바닥 정렬
    return canvas.resize((size, size), Image.LANCZOS)


def main():
    only = set(sys.argv[1:])
    for d in ("chars", "icons", "bg"):
        os.makedirs(os.path.join(ROOT, "assets", d), exist_ok=True)
    manifest = {"chars": [], "icons": [], "bg": []}
    for fn in sorted(os.listdir(RAW)):
        if not fn.endswith(".png"):
            continue
        id_ = fn[:-4]
        src = os.path.join(RAW, fn)
        if id_.startswith("bg_"):
            dst = os.path.join(ROOT, "assets", "bg", id_ + ".jpg")
            if not only or id_ in only:
                im = Image.open(src).convert("RGB")
                im.thumbnail((1280, 1280), Image.LANCZOS)
                im.save(dst, "JPEG", quality=84, optimize=True, progressive=True)
            manifest["bg"].append(id_)
            continue
        kind = "icons" if id_.startswith("icon_") else "chars"
        dst = os.path.join(ROOT, "assets", kind, id_ + ".png")
        if not only or id_ in only:
            cut, leak = cutout(Image.open(src))
            out = fit(cut, 128 if kind == "icons" else 320)
            out.save(dst, optimize=True)
            warn = "  ⚠ 배경 비율이 높음(외곽선 틈으로 몸까지 지워졌을 수 있음)" if leak > 0.85 else ""
            print(f"{id_:<16} bg {leak:5.1%} → {os.path.relpath(dst, ROOT)} {os.path.getsize(dst)//1024}KB{warn}")
        manifest[kind].append(id_)
    with open(os.path.join(ROOT, "js", "asset-manifest.js"), "w", encoding="utf-8") as f:
        f.write("/* tools/process_art.py 가 자동 생성 — 직접 수정하지 마세요 */\n")
        f.write("window.ASSET_MANIFEST = " + json.dumps(manifest, ensure_ascii=False) + ";\n")
    print("manifest:", {k: len(v) for k, v in manifest.items()})


if __name__ == "__main__":
    main()

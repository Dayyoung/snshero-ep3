"""Generate high-contrast English YouTube thumbnails (16:9 and 9:16) using Playwright."""
import asyncio
import base64
from pathlib import Path
from playwright.async_api import async_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "output" / "promo_video_en"
SHARED = OUT / "shared_assets"
VERIFY = OUT / "raw_clips" / "verify"


def b64(path: Path) -> str:
    mime = "image/png" if path.suffix.lower() == ".png" else "image/jpeg"
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


async def render_thumb(browser, width, height, html, png_path: Path, jpg_path: Path):
    ctx = await browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=1)
    pg = await ctx.new_page()
    await pg.set_content(html, wait_until="load")
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=str(png_path))
    await ctx.close()
    Image.open(png_path).convert("RGB").save(jpg_path, "JPEG", quality=92, optimize=True)
    print(f"Saved thumbnail {jpg_path} ({jpg_path.stat().st_size // 1024} KB)")


async def main():
    bg_16 = b64(VERIFY / "16x9_worldboss.png")
    bg_card = b64(VERIFY / "16x9_card.png")
    kadan = b64(SHARED / "kadan.png")
    celia = b64(SHARED / "celia.png")
    logo = b64(SHARED / "logo-en.png")

    html_16x9 = f"""<!doctype html><html><head><meta charset="utf-8"><style>
      *{{margin:0;padding:0;box-sizing:border-box;}}
      body{{width:1280px;height:720px;overflow:hidden;position:relative;background:#14110e;font-family:system-ui,-apple-system,sans-serif;}}
      .bg{{position:absolute;inset:0;width:1280px;height:720px;object-fit:cover;filter:brightness(0.76) contrast(1.08);}}
      .vignette{{position:absolute;inset:0;background:radial-gradient(circle at 50% 44%,rgba(15,12,9,0.12) 0%,rgba(15,12,9,0.78) 100%);}}
      .frame{{position:absolute;inset:14px;border:5px solid #e5b94c;pointer-events:none;z-index:8;}}
      .kadan{{position:absolute;left:-20px;bottom:-10px;height:520px;width:auto;z-index:4;filter:drop-shadow(8px 0 18px rgba(0,0,0,0.85));}}
      .celia{{position:absolute;right:-20px;bottom:-10px;height:520px;width:auto;z-index:4;filter:drop-shadow(-8px 0 18px rgba(0,0,0,0.85));}}
      .center{{position:absolute;left:220px;right:220px;top:36px;display:flex;flex-direction:column;align-items:center;gap:14px;z-index:6;text-align:center;}}
      .logo{{height:165px;width:auto;filter:drop-shadow(0 8px 20px rgba(0,0,0,0.9));}}
      .headline{{background:#9f1d20;color:#fdfcfc;border:4px solid #fdfcfc;box-shadow:8px 8px 0 #231e19;padding:12px 34px;font-size:44px;font-weight:900;letter-spacing:0.03em;text-transform:uppercase;}}
      .sub{{background:#ddd7c2;color:#231e19;border:4px solid #231e19;box-shadow:6px 6px 0 #231e19;padding:10px 28px;font-size:28px;font-weight:900;}}
      .pip{{position:absolute;left:50%;transform:translateX(-50%);bottom:26px;width:380px;height:190px;border:4px solid #e5b94c;box-shadow:0 12px 28px rgba(0,0,0,0.85);overflow:hidden;z-index:5;background:#111;}}
      .pip img{{width:100%;height:100%;object-fit:cover;}}
      .pip-lbl{{position:absolute;top:8px;left:8px;background:#231e19;color:#e5b94c;font-size:14px;font-weight:900;padding:3px 10px;border:2px solid #e5b94c;}}
    </style></head><body>
      <img class="bg" src="{bg_16}">
      <div class="vignette"></div>
      <div class="frame"></div>
      <img class="kadan" src="{kadan}">
      <img class="celia" src="{celia}">
      <div class="center">
        <img class="logo" src="{logo}">
        <div class="headline">11 MODES · FREE BROWSER RPG</div>
        <div class="sub">OPEN WORLD · BOSS RAIDS · CARD DUELS</div>
      </div>
      <div class="pip">
        <img src="{bg_card}">
        <div class="pip-lbl">+ STRATEGY CARD BATTLES</div>
      </div>
    </body></html>"""

    html_9x16 = f"""<!doctype html><html><head><meta charset="utf-8"><style>
      *{{margin:0;padding:0;box-sizing:border-box;}}
      body{{width:1080px;height:1920px;overflow:hidden;position:relative;background:#14110e;font-family:system-ui,-apple-system,sans-serif;}}
      .bg{{position:absolute;inset:0;width:1080px;height:1920px;object-fit:cover;filter:brightness(0.75) contrast(1.08);}}
      .vignette{{position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,12,9,0.78) 0%,rgba(15,12,9,0.18) 48%,rgba(15,12,9,0.85) 100%);}}
      .top{{position:absolute;top:140px;left:48px;right:48px;display:flex;flex-direction:column;align-items:center;gap:22px;z-index:6;text-align:center;}}
      .logo{{width:660px;height:auto;filter:drop-shadow(0 8px 24px rgba(0,0,0,0.9));}}
      .headline{{background:#9f1d20;color:#fdfcfc;border:5px solid #fdfcfc;box-shadow:8px 8px 0 #231e19;padding:18px 36px;font-size:56px;font-weight:900;letter-spacing:0.03em;}}
      .sub{{background:#ddd7c2;color:#231e19;border:5px solid #231e19;box-shadow:7px 7px 0 #231e19;padding:14px 30px;font-size:36px;font-weight:900;}}
      .kadan{{position:absolute;left:-20px;bottom:0;height:700px;width:auto;z-index:5;}}
      .celia{{position:absolute;right:-20px;bottom:0;height:700px;width:auto;z-index:5;}}
    </style></head><body>
      <img class="bg" src="{bg_16}">
      <div class="vignette"></div>
      <div class="top">
        <img class="logo" src="{logo}">
        <div class="headline">11 MODES IN 1 RPG!</div>
        <div class="sub">PLAY FREE · NO DOWNLOAD</div>
      </div>
      <img class="kadan" src="{kadan}">
      <img class="celia" src="{celia}">
    </body></html>"""

    async with async_playwright() as p:
        b = await p.chromium.launch()
        await render_thumb(b, 1280, 720, html_16x9, OUT / "_tmp_thumb_16x9.png", OUT / "thumb_16x9.jpg")
        await render_thumb(b, 1080, 1920, html_9x16, OUT / "_tmp_thumb_9x16.png", OUT / "thumb_9x16.jpg")
        await b.close()


if __name__ == "__main__":
    asyncio.run(main())

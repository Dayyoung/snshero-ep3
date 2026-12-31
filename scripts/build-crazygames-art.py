#!/usr/bin/env python3
"""
Generates CrazyGames submission art & live gameplay preview videos for `/game`:
  1. cover-landscape-1920x1080.png (16:9, <= 10 MB)
  2. cover-portrait-800x1200.png   (2:3, <= 10 MB)
  3. cover-square-800x800.png      (1:1, <= 10 MB)
  4. preview-landscape-16x9.mp4    (1920x1080, 16s, silent, opening frame = static landscape cover)
  5. preview-portrait-2x3.mp4      (1080x1620, 16s, silent, opening frame = static portrait cover)
"""
import base64
import http.server
import json
import os
import shutil
import socketserver
import subprocess
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path.cwd()
UPLOAD_DIR = ROOT / "dist-portals" / "crazygames-upload"
ART_DIR = ROOT / "dist-portals" / "crazygames-art"
ART_DIR.mkdir(parents=True, exist_ok=True)


def data_uri(rel_path: str) -> str:
    p = ROOT / rel_path
    ext = p.suffix.lower().lstrip(".")
    mime = "image/webp" if ext == "webp" else f"image/{ext}"
    b64 = base64.b64encode(p.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def build_cover_html(variant: str, bg_uri: str, logo_uri: str, kadan_uri: str, celia_uri: str, ignis_uri: str) -> str:
    if variant == "landscape":
        w, h = 1920, 1080
        layout_css = """
          .bg { background-position: center 45%; }
          .hero-ignis { left: 4%; bottom: -4%; height: 74%; opacity: 0.94; }
          .hero-celia { right: 5%; bottom: -3%; height: 72%; opacity: 0.95; }
          .hero-kadan { left: 50%; transform: translateX(-50%); bottom: -5%; height: 84%; z-index: 4; }
          .title-wrap { top: 44px; left: 50%; transform: translateX(-50%); width: 82%; }
          .logo { height: 225px; }
          .subtitle { font-size: 56px; letter-spacing: 0.16em; margin-top: -12px; }
        """
    elif variant == "portrait":
        w, h = 800, 1200
        layout_css = """
          .bg { background-position: 62% center; }
          .hero-ignis { left: -12%; bottom: 13%; height: 47%; opacity: 0.94; }
          .hero-celia { right: -10%; bottom: 15%; height: 47%; opacity: 0.95; }
          .hero-kadan { left: 50%; transform: translateX(-50%); bottom: -4%; height: 55%; z-index: 4; }
          .title-wrap { top: 48px; left: 50%; transform: translateX(-50%); width: 92%; }
          .logo { height: 220px; }
          .subtitle { font-size: 40px; letter-spacing: 0.14em; margin-top: -8px; }
        """
    else:  # square
        w, h = 800, 800
        layout_css = """
          .bg { background-position: 58% 45%; }
          .hero-ignis { left: -8%; bottom: 6%; height: 58%; opacity: 0.94; }
          .hero-celia { right: -8%; bottom: 8%; height: 58%; opacity: 0.95; }
          .hero-kadan { left: 50%; transform: translateX(-50%); bottom: -6%; height: 68%; z-index: 4; }
          .title-wrap { top: 24px; left: 50%; transform: translateX(-50%); width: 92%; }
          .logo { height: 174px; }
          .subtitle { font-size: 36px; letter-spacing: 0.14em; margin-top: -8px; }
        """

    return f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{ width: {w}px; height: {h}px; overflow: hidden; background: #14100d; }}
  .stage {{
    position: relative;
    width: {w}px;
    height: {h}px;
    overflow: hidden;
    font-family: Georgia, "Times New Roman", serif;
  }}
  .bg {{
    position: absolute;
    inset: 0;
    background-image: url("{bg_uri}");
    background-size: cover;
    filter: saturate(1.12) contrast(1.04);
  }}
  .vignette {{
    position: absolute;
    inset: 0;
    background:
      linear-gradient(180deg, rgba(16,12,8,0.58) 0%, rgba(16,12,8,0.08) 38%, rgba(16,12,8,0.12) 64%, rgba(14,10,7,0.72) 100%),
      radial-gradient(circle at 50% 48%, rgba(255,214,120,0.14) 0%, rgba(0,0,0,0.28) 100%);
    z-index: 2;
  }}
  .hero {{
    position: absolute;
    object-fit: contain;
    z-index: 3;
    filter: drop-shadow(0 18px 26px rgba(10,7,4,0.78)) drop-shadow(0 0 18px rgba(255,210,120,0.22));
  }}
  .title-wrap {{
    position: absolute;
    z-index: 10;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }}
  .logo {{
    width: auto;
    max-width: 92%;
    object-fit: contain;
    filter: drop-shadow(0 10px 20px rgba(0,0,0,0.82)) drop-shadow(0 0 24px rgba(255,196,74,0.45));
  }}
  .subtitle {{
    font-weight: 900;
    color: #fff6dc;
    text-transform: uppercase;
    -webkit-text-stroke: 2px #3b2209;
    text-shadow:
      0 4px 0 #3b2209,
      0 8px 22px rgba(0,0,0,0.92),
      0 0 18px rgba(255,198,84,0.55);
    white-space: nowrap;
  }}
  {layout_css}
</style>
</head>
<body>
  <div class="stage">
    <div class="bg"></div>
    <div class="vignette"></div>
    <img class="hero hero-ignis" src="{ignis_uri}" />
    <img class="hero hero-celia" src="{celia_uri}" />
    <img class="hero hero-kadan" src="{kadan_uri}" />
    <div class="title-wrap">
      <img class="logo" src="{logo_uri}" />
      <div class="subtitle">Kadan's Journey</div>
    </div>
  </div>
</body>
</html>"""


class SubpathHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        path = path.split("?", 1)[0].split("#", 1)[0]
        rel = path[len("/cg-rec/"):] if path.startswith("/cg-rec/") else path.lstrip("/")
        return str(UPLOAD_DIR / (rel or "index.html"))

    def log_message(self, *args):
        pass


class ThreadedServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def record_preview(playwright, port: int, cover_path: Path, out_mp4: Path, vp_w: int, vp_h: int, out_w: int, out_h: int):
    tmp_dir = Path(tempfile.mkdtemp(prefix="cg_rec_"))
    try:
        browser = playwright.chromium.launch()
        ctx = browser.new_context(
            viewport={"width": vp_w, "height": vp_h},
            record_video_dir=str(tmp_dir),
            record_video_size={"width": vp_w, "height": vp_h},
        )
        page = ctx.new_page()
        page.route("https://sdk.crazygames.com/**", lambda route: route.fulfill(
            status=200,
            content_type="application/javascript",
            body="""
            window.CrazyGames = { SDK: {
              init: () => Promise.resolve(),
              game: {
                loadingStart: () => {}, loadingStop: () => {},
                gameplayStart: () => {}, gameplayStop: () => {}, happytime: () => {},
                settings: { muteAudio: true },
                addSettingsChangeListener: () => {}, removeSettingsChangeListener: () => {},
              }
            }};
            """
        ))
        page.goto(f"http://127.0.0.1:{port}/cg-rec/index.html", wait_until="domcontentloaded", timeout=30000)
        page.wait_for_selector('canvas[data-testid="quest-canvas"]', timeout=20000)
        page.wait_for_timeout(3500)
        # Hide any cursor & trigger active AUTO combat across a couple of scenic episodes
        page.evaluate("""() => {
            document.documentElement.style.cursor = 'none';
            if (window.__QUEST_DEBUG__) {
              window.__QUEST_DEBUG__.setAutoPlay(true);
            }
        }""")
        # Dismiss any tutorial overlay if present so pure gameplay is shown
        for sel in ['[data-testid="tutorial-skip-btn"]', '[data-testid="quest-tutorial-skip"]']:
            try:
                btn = page.locator(sel).first
                if btn.is_visible(timeout=500):
                    btn.click()
            except Exception:
                pass
        page.wait_for_timeout(7500)
        # Jump to an exciting action stage for variety in the second half
        page.evaluate("""() => {
            if (window.__QUEST_DEBUG__) {
              window.__QUEST_DEBUG__.loadStage(3);
              window.__QUEST_DEBUG__.setAutoPlay(true);
            }
        }""")
        page.wait_for_timeout(8500)
        video_path = Path(page.video.path())
        ctx.close()
        browser.close()

        # Compose 16.0s silent H.264 MP4: 0.7s static cover opening frame + 15.3s live gameplay (trimmed after boot)
        cmd = [
            "ffmpeg", "-y",
            "-loop", "1", "-t", "0.7", "-i", str(cover_path),
            "-ss", "4.0", "-t", "15.3", "-i", str(video_path),
            "-filter_complex",
            f"[0:v]scale={out_w}:{out_h}:force_original_aspect_ratio=increase,crop={out_w}:{out_h},fps=30,format=yuv420p,setsar=1[v0];"
            f"[1:v]scale={out_w}:{out_h}:force_original_aspect_ratio=increase,crop={out_w}:{out_h},fps=30,format=yuv420p,setsar=1[v1];"
            f"[v0][v1]concat=n=2:v=1:a=0[vout]",
            "-map", "[vout]",
            "-an",
            "-c:v", "libx264", "-preset", "medium", "-crf", "22",
            "-movflags", "+faststart",
            str(out_mp4),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def main():
    bg_uri = data_uri("public/dia-assets/ui-vfx/bg_elwin_title_keyart.webp")
    logo_uri = data_uri("public/hs-assets/brand/logo-en.webp")
    kadan_uri = data_uri("public/hs-assets/upper-hd/041_Kadan.webp")
    celia_uri = data_uri("public/hs-assets/upper-hd/062_Celia.webp")
    ignis_uri = data_uri("public/hs-assets/upper-hd/011_Ignis.webp")

    covers = [
        ("landscape", 1920, 1080, ART_DIR / "cover-landscape-1920x1080.png"),
        ("portrait", 800, 1200, ART_DIR / "cover-portrait-800x1200.png"),
        ("square", 800, 800, ART_DIR / "cover-square-800x800.png"),
    ]

    with sync_playwright() as p:
        browser = p.chromium.launch()
        for variant, w, h, out_path in covers:
            page = browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=1)
            html = build_cover_html(variant, bg_uri, logo_uri, kadan_uri, celia_uri, ignis_uri)
            page.set_content(html, wait_until="load")
            page.wait_for_timeout(300)
            page.screenshot(path=str(out_path), type="png")
            page.close()
        browser.close()

        httpd = ThreadedServer(("127.0.0.1", 4181), SubpathHandler)
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        try:
            record_preview(
                p, 4181,
                ART_DIR / "cover-landscape-1920x1080.png",
                ART_DIR / "preview-landscape-16x9.mp4",
                1280, 720, 1920, 1080,
            )
            record_preview(
                p, 4181,
                ART_DIR / "cover-portrait-800x1200.png",
                ART_DIR / "preview-portrait-2x3.mp4",
                540, 810, 1080, 1620,
            )
        finally:
            httpd.shutdown()

    summary = {}
    for f in sorted(ART_DIR.iterdir()):
        summary[f.name] = f"{round(f.stat().st_size / 1048576, 2)} MB"
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()

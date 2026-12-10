"""Record real moving English gameplay clips (?lang=en) for SNSHero promo videos.

Usage:
  python3 scripts/promo_video/record_gameplay.py 16x9 [scene ...]
  python3 scripts/promo_video/record_gameplay.py 9x16 [scene ...]
  python3 scripts/promo_video/record_gameplay.py all

Outputs trimmed 30fps H.264 MP4s (no audio) into:
  output/promo_video_en/raw_clips/16x9/<scene>.mp4
  output/promo_video_en/raw_clips/9x16/<scene>.mp4
and midpoint PNG frames into:
  output/promo_video_en/raw_clips/verify/<mode>_<scene>.png
"""
import asyncio
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
BASE = os.environ.get("PROMO_BASE", "http://127.0.0.1:3000")
OUT_ROOT = ROOT / "output" / "promo_video_en" / "raw_clips"
TMP_VID = OUT_ROOT / "_tmp_webm"
VERIFY_DIR = OUT_ROOT / "verify"
FIND_ENGINE = (ROOT / "scripts" / "promo_landing" / "find_engine.js").read_text()

INIT_SCRIPT = """
(() => {
  try {
    localStorage.setItem('hero_hs_ad_removed', 'true');
    localStorage.setItem('hero_ad_removed', 'true');
    localStorage.setItem('snshero_quest_tut_field_v1', 'done');
    localStorage.setItem('snshero_quest_tut_tower_v1', 'done');
    localStorage.setItem('snshero_quest_tut_village_v1', 'done');
    localStorage.setItem('hero_language', 'en');
    localStorage.setItem('snshero_lang', 'en');
  } catch (e) {}
})();
"""

GOD = "E.player.maxHp = 99999999; E.player.hp = 99999999; "
NOCHOICE = (
    "E.activeChoice = null; E.activeNpcId = null; "
    "try { E.dismissBossCutin(); E.dismissStageClearBanner(); } catch (e) {} "
)
HIDE_CHAT = (
    "[...document.querySelectorAll('button')]"
    ".filter(b => /^(Hide|숨기기|접기|닫기)$/.test(b.innerText.trim()))"
    ".forEach(b => b.click()); "
)
PICK_SKILL = (
    "const bs = [...document.querySelectorAll('button')]"
    ".filter(b => /NEW (PASSIVE|TIER)|TIER \\d|신규|패시브|티어/.test(b.innerText)); "
    "if (bs[0]) bs[0].click(); return bs.length;"
)


async def wait_for_engine(pg):
    for _ in range(30):
        try:
            if await pg.evaluate(FIND_ENGINE):
                return True
        except Exception:
            pass
        await pg.wait_for_timeout(400)
    return False


async def run_js(pg, code):
    await wait_for_engine(pg)
    try:
        return await pg.evaluate(f"() => {{ const E = window.__promoEngine; {code} }}")
    except Exception as e:
        print(f"    [js warn] {str(e)[:160]}")
        return None


async def setup_game(pg):
    await pg.add_style_tag(
        content='[data-testid="quest-story-narration"]{display:none !important}'
    )
    await wait_for_engine(pg)
    await pg.wait_for_timeout(5500)  # let intro episode banner fade out


# ---------------------------------------------------------------------------
# Scene runners: return (rec_start_sec, rec_duration_sec) after setup settles
# ---------------------------------------------------------------------------

async def scene_openworld(pg, t0):
    await run_js(pg, GOD + f"E.teleportTo(70, 130); {NOCHOICE} {HIDE_CHAT}")
    await setup_game(pg)
    await run_js(pg, NOCHOICE + HIDE_CHAT)
    await pg.wait_for_timeout(400)
    start = time.monotonic() - t0
    await run_js(pg, "E.setJoystickVector(1, 0.2);")
    await pg.wait_for_timeout(3200)
    await run_js(pg, f"E.setJoystickVector(0, 0); {NOCHOICE} E.enterWorldMapOverview();")
    await pg.wait_for_timeout(3800)
    return start, 6.8


async def scene_village(pg, t0):
    await run_js(pg, GOD + "E.unlockElwinHubForTest(); E.enterElwinHub();")
    await setup_game(pg)
    await run_js(pg, f"{NOCHOICE} {HIDE_CHAT} E.setZoom(E.getZoom()*0.78);")
    await pg.wait_for_timeout(600)
    start = time.monotonic() - t0
    await run_js(pg, "E.setJoystickVector(0.95, 0.25);")
    await pg.wait_for_timeout(2400)
    await run_js(pg, "E.setJoystickVector(0.1, 0.95);")
    await pg.wait_for_timeout(2200)
    await run_js(pg, "E.setJoystickVector(-0.9, 0.05);")
    await pg.wait_for_timeout(2400)
    await run_js(pg, "E.setJoystickVector(0, 0);")
    return start, 6.8


async def scene_tower(pg, t0):
    await run_js(pg, GOD + "E.resolveChoice('close');")
    await setup_game(pg)
    await run_js(pg, NOCHOICE + HIDE_CHAT)
    start = time.monotonic() - t0
    vecs = [(0.7, 0.2), (-0.7, 0.2), (0.2, -0.7), (0.6, -0.4), (-0.5, 0.5)]
    for dx, dy in vecs:
        await run_js(pg, PICK_SKILL)
        await run_js(pg, f"E.setJoystickVector({dx}, {dy});")
        await pg.wait_for_timeout(1450)
    await run_js(pg, "E.setJoystickVector(0, 0);")
    return start, 6.8


async def scene_party(pg, t0):
    await run_js(pg, GOD + "E.unlockAllCompanionsForTest(); E.teleportTo(112, 150);" + NOCHOICE)
    await setup_game(pg)
    await run_js(pg, f"{NOCHOICE} {HIDE_CHAT} E.setAutoPlay(true);")
    await pg.wait_for_timeout(400)
    start = time.monotonic() - t0
    await pg.wait_for_timeout(7200)
    return start, 6.8


async def scene_story(pg, t0):
    await pg.add_style_tag(
        content='[data-testid="quest-story-narration"]{display:none !important}'
    )
    await wait_for_engine(pg)
    await pg.wait_for_timeout(3800)
    await run_js(pg, f"{GOD} {NOCHOICE} {HIDE_CHAT} E.unlockAllCompanionsForTest();")
    # Trigger Episode 5 story intro card + live movement + NPC dialog
    start = time.monotonic() - t0
    await pg.evaluate("() => window.__QUEST_DEBUG__?.loadStage?.(5)")
    await pg.wait_for_timeout(800)
    await run_js(pg, f"{HIDE_CHAT} E.setAutoPlay(true);")
    await pg.wait_for_timeout(3200)
    await pg.evaluate("() => window.__QUEST_DEBUG__?.triggerNpcDialog?.()")
    await pg.wait_for_timeout(3200)
    return start, 6.8


async def scene_mounts(pg, t0):
    await run_js(pg, GOD + f"E.teleportTo(218, 156); E.mountVehicle('horse'); {NOCHOICE}")
    await setup_game(pg)
    await run_js(pg, NOCHOICE + HIDE_CHAT)
    await pg.wait_for_timeout(300)
    start = time.monotonic() - t0
    await run_js(pg, "E.setJoystickVector(1, -0.15);")
    await pg.wait_for_timeout(3400)
    await run_js(
        pg,
        f"E.setJoystickVector(0,0); E.teleportTo(242, 139); "
        f"const s=E.getNearVehicleSpot(); E.mountVehicle('paraglider', s||undefined); {NOCHOICE} {HIDE_CHAT}",
    )
    await pg.wait_for_timeout(3800)
    return start, 6.8


async def scene_fishing(pg, t0):
    await run_js(pg, GOD + f"E.teleportTo(269, 137); {NOCHOICE}")
    await setup_game(pg)
    await run_js(
        pg,
        f"const s=E.getNearVehicleSpot(); E.mountVehicle('ship', s||undefined); {NOCHOICE} {HIDE_CHAT}",
    )
    await pg.wait_for_timeout(600)
    start = time.monotonic() - t0
    await run_js(pg, "E.setJoystickVector(0.85, 0.25);")
    await pg.wait_for_timeout(2400)
    await run_js(pg, "E.setJoystickVector(0, 0);")
    try:
        await pg.click("[data-testid=quest-boat-fish-btn]", timeout=3000)
    except Exception as e:
        print(f"    [fishing click warn] {str(e)[:120]}")
    await pg.wait_for_timeout(4600)
    return start, 6.8


async def scene_worldboss(pg, t0):
    await run_js(
        pg,
        GOD + "E.unlockAllCompanionsForTest(); E.forceSpawnWorldRaid('flame_dragon'); return E.jumpToWorldRaid();",
    )
    await setup_game(pg)
    await run_js(pg, f"{GOD} {NOCHOICE} {HIDE_CHAT} E.setAutoPlay(true);")
    await pg.wait_for_timeout(500)
    start = time.monotonic() - t0
    for _ in range(15):
        await run_js(pg, GOD + NOCHOICE)
        await pg.wait_for_timeout(500)
    return start, 6.8


async def scene_siege(pg, t0):
    await setup_game(pg)
    await run_js(pg, f"{GOD} {NOCHOICE} {HIDE_CHAT} E.requestEnterSiegeCastle();")
    await pg.wait_for_timeout(2000)
    await run_js(pg, f"{NOCHOICE} {HIDE_CHAT} E.setAutoPlay(true);")
    start = time.monotonic() - t0
    for _ in range(5):
        await run_js(pg, PICK_SKILL)
        await pg.wait_for_timeout(1450)
    return start, 6.8


async def scene_arcade(pg, t0):
    # Slime Race live canvas racing in English
    await pg.wait_for_timeout(1500)
    try:
        await pg.click("[data-testid=slime-start-race-btn]", timeout=4000)
    except Exception:
        # fallback: refill then start
        try:
            await pg.click("[data-testid=slime-free-refill-btn]", timeout=2000)
            await pg.wait_for_timeout(300)
            await pg.click("[data-testid=slime-start-race-btn]", timeout=3000)
        except Exception as e:
            print(f"    [arcade warn] {str(e)[:120]}")
    await pg.wait_for_timeout(400)
    start = time.monotonic() - t0
    await pg.wait_for_timeout(7200)
    return start, 6.8


async def scene_card(pg, t0):
    # /card?lang=en: Enter Story/AI battle -> Enable Auto-Play -> Confirm Mulligan -> Live Combat
    await pg.wait_for_timeout(2000)
    for sel in [
        "[data-testid=hub-mode-story]",
        "[data-testid=hub-mode-ranked]",
    ]:
        try:
            loc = pg.locator(sel).first
            if await loc.is_visible(timeout=2000):
                await loc.click()
                await pg.wait_for_timeout(1200)
                break
        except Exception:
            pass

    for sel in [
        "[data-testid=bogart-narration-skip-btn]",
        "[data-testid=bogart-narration-confirm-btn]",
        "[data-testid=deck-select-play-btn]",
        "[data-testid=deck-select-play-mobile-btn]",
    ]:
        try:
            loc = pg.locator(sel).first
            if await loc.is_visible(timeout=2000):
                await loc.click()
                await pg.wait_for_timeout(1000)
        except Exception:
            pass

    # Wait up to 25s for mulligan confirm button during VS intro
    for _ in range(50):
        try:
            mbtn = pg.locator("[data-testid=mulligan-confirm-btn]").first
            if await mbtn.is_visible(timeout=400):
                try:
                    ap_mull = pg.locator("button:has-text('Auto-Play OFF')").first
                    if await ap_mull.is_visible(timeout=400):
                        await ap_mull.click()
                        await pg.wait_for_timeout(300)
                except Exception:
                    pass
                await mbtn.click()
                await pg.wait_for_timeout(1500)
                break
        except Exception:
            pass
        await pg.wait_for_timeout(500)

    # Ensure autoplay toggle is active in battle screen
    for sel in ["[data-testid=autoplay-toggle-desktop]", "[data-testid=autoplay-toggle-mobile]"]:
        try:
            loc = pg.locator(sel).first
            if await loc.is_visible(timeout=1000):
                txt = (await loc.inner_text()).upper()
                if "OFF" in txt:
                    await loc.click()
                break
        except Exception:
            pass

    await pg.wait_for_timeout(1800)
    start = time.monotonic() - t0
    await pg.wait_for_timeout(7200)
    return start, 6.8


SCENE_CONFIG = {
    "openworld": ("/game", scene_openworld),
    "village": ("/game", scene_village),
    "tower": ("/game", scene_tower),
    "party": ("/game", scene_party),
    "story": ("/game", scene_story),
    "mounts": ("/game", scene_mounts),
    "fishing": ("/game", scene_fishing),
    "worldboss": ("/game", scene_worldboss),
    "siege": ("/game", scene_siege),
    "arcade": ("/quest-slime-race.html", scene_arcade),
    "card": ("/card", scene_card),
}

SHORTS_SCENES = ["openworld", "tower", "mounts", "fishing", "worldboss", "siege", "arcade", "card"]


async def record_one(browser, mode, name):
    path, fn = SCENE_CONFIG[name]
    is_vert = mode == "9x16"
    vp = {"width": 540, "height": 960} if is_vert else {"width": 1280, "height": 720}
    vid_size = {"width": 540, "height": 960} if is_vert else {"width": 1280, "height": 720}
    out_dir = OUT_ROOT / mode
    out_dir.mkdir(parents=True, exist_ok=True)
    tmp_dir = TMP_VID / f"{mode}_{name}"
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True, exist_ok=True)

    ctx = await browser.new_context(
        viewport=vp,
        device_scale_factor=1.0 if is_vert else 1.5,
        locale="en-US",
        record_video_dir=str(tmp_dir),
        record_video_size=vid_size,
    )
    await ctx.add_init_script(INIT_SCRIPT)
    pg = await ctx.new_page()
    t0 = time.monotonic()
    sep = "&" if "?" in path else "?"
    url = f"{BASE}{path}{sep}lang=en"
    print(f"[{mode}/{name}] Navigating -> {url}")
    await pg.goto(url, wait_until="domcontentloaded")

    rec_start, rec_dur = await fn(pg, t0)
    rec_start = max(0.0, rec_start)

    # Save video path and close context to flush webm
    video = pg.video
    await ctx.close()
    raw_webm = await video.path()

    # Probe total duration so trim never exceeds file end
    probe = subprocess.run(
        [
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", str(raw_webm),
        ],
        capture_output=True, text=True, check=True,
    )
    total_dur = float(probe.stdout.strip() or "0")
    if rec_start + rec_dur > total_dur - 0.15:
        rec_start = max(0.0, total_dur - rec_dur - 0.1)
    if total_dur < rec_dur:
        rec_dur = max(1.0, total_dur - 0.1)

    out_mp4 = out_dir / f"{name}.mp4"
    target_w, target_h = (1080, 1920) if is_vert else (1920, 1080)
    vf = f"scale={target_w}:{target_h}:flags=lanczos,fps=30,format=yuv420p"
    cmd = [
        "ffmpeg", "-y", "-ss", f"{rec_start:.2f}", "-i", str(raw_webm),
        "-t", f"{rec_dur:.2f}", "-vf", vf,
        "-c:v", "libx264", "-g", "30", "-preset", "medium", "-crf", "17", "-an",
        str(out_mp4),
    ]
    subprocess.run(cmd, check=True, capture_output=True)

    # Extract midpoint verification PNG
    VERIFY_DIR.mkdir(parents=True, exist_ok=True)
    verify_png = VERIFY_DIR / f"{mode}_{name}.png"
    mid = rec_dur / 2.0
    subprocess.run(
        [
            "ffmpeg", "-y", "-ss", f"{mid:.2f}", "-i", str(out_mp4),
            "-frames:v", "1", str(verify_png),
        ],
        check=True, capture_output=True,
    )
    print(f"[{mode}/{name}] Saved {out_mp4} (raw={total_dur:.2f}s, trim={rec_start:.2f}s+{rec_dur:.2f}s)")


async def main():
    args = sys.argv[1:]
    if not args:
        print("Usage: record_gameplay.py <16x9|9x16|all> [scene ...]")
        sys.exit(1)

    jobs = []
    if args[0] == "all":
        for s in SCENE_CONFIG:
            jobs.append(("16x9", s))
        for s in SHORTS_SCENES:
            jobs.append(("9x16", s))
    else:
        mode = args[0]
        scenes = args[1:] or (SHORTS_SCENES if mode == "9x16" else list(SCENE_CONFIG.keys()))
        for s in scenes:
            jobs.append((mode, s))

    async with async_playwright() as p:
        browser = await p.chromium.launch(
            args=["--autoplay-policy=no-user-gesture-required", "--mute-audio"]
        )
        for mode, s in jobs:
            await record_one(browser, mode, s)
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())

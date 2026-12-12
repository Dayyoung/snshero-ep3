"""Promo landing screenshot capture (SNSHero quest /game + /card).

Usage: python3 scripts/promo_landing/capture.py <lang> [scene ...]
Writes PNG to /tmp/promo_cap/<scene>_<lang>.png (converted to WebP later).
Engine is reached read-only via React fiber (no game code modification).
"""
import asyncio, sys, os, json
from playwright.async_api import async_playwright

BASE = os.environ.get("PROMO_BASE", "http://127.0.0.1:3011")
OUT = "/tmp/promo_cap"
os.makedirs(OUT, exist_ok=True)

FIND_ENGINE = open(os.path.join(os.path.dirname(__file__), "find_engine.js")).read()

INIT = """
(lang) => {
  try {
    localStorage.setItem('hero_hs_ad_removed', 'true');
    localStorage.setItem('hero_ad_removed', 'true');
    localStorage.setItem('snshero_quest_tut_field_v1', 'done');
    localStorage.setItem('snshero_quest_tut_tower_v1', 'done');
    localStorage.setItem('snshero_quest_tut_village_v1', 'done');
    localStorage.setItem('hero_language', lang);
    localStorage.setItem('snshero_lang', lang);
    localStorage.setItem('quest_story_save_v2', JSON.stringify({
      version: 2,
      playerName: lang === 'ko' ? '카단' : 'Kadan',
      currentStage: 4,
      highestUnlockedStage: 4,
      clearedStages: [1, 2, 3],
      level: 15,
      gold: 1200,
      blessingLevel: 5,
      blessings: {
        atkSpeedBonus: 20,
        moveSpeedBonus: 15,
        bonusMaxHp: 800,
        dmgReductionPct: 25,
      },
      selectedHero: 'kadan',
    }));
  } catch (e) {}
}
"""

# each scene: (path, list of steps). step = ("js", code) | ("wait", ms) | ("click", selector) | ("key", key)
SCENES = {
    "probe": ("/game", [("wait", 5000)]),
}

async def run_scene(b, lang, name, path, steps, vp):
    ctx = await b.new_context(
        viewport=vp,
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        locale="ko-KR" if lang == "ko" else "en-US",
    )
    await ctx.add_init_script(f"({INIT})({json.dumps(lang)})")
    pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    sep = "&" if "?" in path else "?"
    await pg.goto(f"{BASE}{path}{sep}lang={lang}", wait_until="domcontentloaded")
    await pg.wait_for_timeout(4500)
    # Hide the rotating story narration ticker (it can show untranslated KO synopsis in EN mode).
    await pg.add_style_tag(content='[data-testid="quest-story-narration"]{display:none !important}')
    for st in steps:
        kind, arg = st
        try:
            if kind == "wait":
                await pg.wait_for_timeout(arg)
            elif kind == "js":
                for _ in range(20):
                    if await pg.evaluate(FIND_ENGINE):
                        break
                    await pg.wait_for_timeout(500)
                r = await pg.evaluate(f"() => {{ const E = window.__promoEngine; {arg} }}")
                if r is not None:
                    print(f"  [{name}] js ->", str(r)[:4000])
            elif kind == "click":
                await pg.click(arg, timeout=4000)
            elif kind == "key":
                await pg.keyboard.press(arg)
        except Exception as e:
            print(f"  [{name}] step {kind} failed: {str(e)[:200]}")
    out = f"{OUT}/{name}_{lang}.png"
    await pg.screenshot(path=out)
    print("saved", out, "errors:", errs[:3])
    await ctx.close()

async def main():
    lang = sys.argv[1]
    from scenes import SCENES as S2
    SCENES.update(S2)
    names = sys.argv[2:] or [k for k in SCENES if k != "probe"]
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required", "--mute-audio"])
        for n in names:
            path, steps, *rest = SCENES[n]
            vp = rest[0] if rest else {"width": 800, "height": 450}
            await run_scene(b, lang, n, path, steps, vp)
        await b.close()

sys.path.insert(0, os.path.dirname(__file__))
asyncio.run(main())

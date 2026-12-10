"""Regression checks for the two game-side fixes found during landing capture.

1) /game EN mode: story narration ticker must not show Korean (ko synopsis fallback).
2) /card lobby: no 'nickname' pageerror from live-network subscribers.
Usage: python3 scripts/promo_landing/verify_game_fixes.py [base_url]
"""
import asyncio, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3000"
DEV = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:3011"
FIND_ENGINE = open(__file__.replace("verify_game_fixes.py", "find_engine.js")).read()


async def main():
    fails = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # 1) EN narration data for all 40 episodes (module-level, via Vite dev server)
        ctx = await b.new_context()
        pg = await ctx.new_page()
        await pg.goto(f"{DEV}/game?lang=en", wait_until="domcontentloaded")
        res = await pg.evaluate("""async () => {
          const m = await import('/src/quest/storyNarrative.ts');
          const bad = []; let sample = '';
          for (let ep = 1; ep <= 40; ep++) {
            const b = m.getEpisodeStoryBrief(ep, 'en');
            const all = [b.synopsis, b.prevContext, b.oneLine, ...b.synopsisLines].join(' ');
            if (/[\uac00-\ud7a3]/.test(all)) bad.push(ep);
            if (ep === 12) sample = b.synopsisLines[0];
          }
          const ko = m.getEpisodeStoryBrief(12, 'ko').synopsisLines[0];
          const recap = m.getPrologueRecapSlides('en').map(s => s.summary).join(' ');
          return { bad, sample, ko, recapHasKo: /[\uac00-\ud7a3]/.test(recap) };
        }""")
        print("EN narration:", res)
        if res["bad"] or res["recapHasKo"]:
            fails.append(f"EN narration shows Korean: {res}")
        if not any('\uac00' <= ch <= '\ud7a3' for ch in res["ko"]):
            fails.append(f"KO narration lost Korean text: {res['ko']}")
        await ctx.close()

        # 2) /card nickname pageerror
        for lang in ("en", "ko"):
            ctx = await b.new_context(viewport={"width": 1280, "height": 800})
            pg = await ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
            await pg.goto(f"{BASE}/card?lang={lang}", wait_until="domcontentloaded")
            await pg.wait_for_timeout(8000)
            nick = [e for e in errs if "nickname" in e]
            print(f"/card {lang}: pageerrors={len(errs)} nickname_errors={len(nick)}")
            if nick:
                fails.append(f"/card {lang}: {nick[:2]}")
            await ctx.close()
        await b.close()
    print("FAILURES:" if fails else "GAME FIX CHECKS PASSED", *fails, sep="\n")
    sys.exit(1 if fails else 0)

asyncio.run(main())

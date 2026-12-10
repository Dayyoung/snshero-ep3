"""E2E verification for /, /webtoon, /book, /license:
- Unified warm-cream landing design, header & footer
- Game-identical Google AdSense placement:
    * width > height (desktop 1280x800, compact landscape 900x600) -> left & right wings
    * height >= width (mobile 390x844) -> top 52px banner + 32px safezone
- EN & KO language switching, zero horizontal scroll, zero console/page errors
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3000"
OUT = "/tmp/promo_all_verify"
os.makedirs(OUT, exist_ok=True)

PAGES = [
    ("promo", "/"),
    ("webtoon", "/webtoon"),
    ("book", "/book"),
    ("license", "/license"),
]

VIEWPORTS = [
    ("desktop_land", {"width": 1280, "height": 800}, "landscape-wings"),
    ("compact_land", {"width": 900, "height": 600}, "landscape-wings"),
    ("mobile_port", {"width": 390, "height": 844}, "portrait-top"),
]

CHECK_JS = r"""
() => {
  const shell = document.querySelector('[data-ad-mode]');
  const left = document.getElementById('adsense-desktop-left');
  const right = document.getElementById('adsense-desktop-right');
  const top = document.getElementById('adsense-mobile-top');
  const safe = document.querySelector('[data-testid="site-ad-top-safezone"]');
  const vis = (el) => {
    if (!el) return false;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  return {
    adMode: shell?.getAttribute('data-ad-mode') || null,
    leftVis: vis(left),
    rightVis: vis(right),
    topVis: vis(top),
    safeH: safe ? Math.round(safe.getBoundingClientRect().height) : 0,
    leftW: left ? Math.round(left.getBoundingClientRect().width) : 0,
    bg: getComputedStyle(document.body).backgroundColor,
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
    hasHeader: !!document.querySelector('header'),
    hasFooter: !!document.querySelector('footer'),
    hasLangSwitch: !!document.querySelector('[data-testid="promo-lang-switch"]'),
    h1: document.querySelector('h1')?.innerText?.slice(0, 60) || '',
    htmlLang: document.documentElement.lang,
  };
}
"""


async def run():
    failures = []
    summary = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for key, path in PAGES:
            for vname, vp, expect_mode in VIEWPORTS:
                langs = ("en", "ko") if vname != "compact_land" else ("en",)
                for lang in langs:
                    ctx = await b.new_context(
                        viewport=vp,
                        is_mobile=(vname == "mobile_port"),
                        has_touch=(vname == "mobile_port"),
                        locale="ko-KR" if lang == "ko" else "en-US",
                        reduced_motion="reduce",
                    )
                    pg = await ctx.new_page()
                    errs = []
                    pg.on("console", lambda m: errs.append(m.text[:180]) if m.type == "error" else None)
                    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:180]))
                    await pg.goto(f"{BASE}{path}?lang={lang}", wait_until="domcontentloaded")
                    await pg.wait_for_timeout(1200)
                    r = await pg.evaluate(CHECK_JS)
                    tag = f"{key}/{vname}/{lang}"
                    if r["adMode"] != expect_mode:
                        failures.append(f"{tag}: expected adMode={expect_mode}, got {r['adMode']}")
                    if expect_mode == "landscape-wings":
                        if not (r["leftVis"] and r["rightVis"]) or r["topVis"]:
                            failures.append(f"{tag}: wings check failed {r}")
                    else:
                        if not r["topVis"] or r["leftVis"] or r["rightVis"] or r["safeH"] < 32:
                            failures.append(f"{tag}: portrait top ad check failed {r}")
                    if r["scrollW"] > r["clientW"]:
                        failures.append(f"{tag}: horizontal scroll {r['scrollW']}>{r['clientW']}")
                    if not (r["hasHeader"] and r["hasFooter"] and r["hasLangSwitch"]):
                        failures.append(f"{tag}: missing chrome {r}")
                    if r["bg"] != "rgb(250, 247, 240)":
                        failures.append(f"{tag}: expected cream bg rgb(250, 247, 240), got {r['bg']}")
                    if errs:
                        failures.append(f"{tag}: console/page errors {errs[:3]}")

                    if vname in ("desktop_land", "mobile_port") and lang == "ko":
                        await pg.screenshot(path=f"{OUT}/{key}_{vname}_ko.png", full_page=False)

                    summary.append({
                        "case": tag,
                        "adMode": r["adMode"],
                        "leftW": r["leftW"],
                        "topVis": r["topVis"],
                        "scroll": f"{r['scrollW']}/{r['clientW']}",
                        "errors": len(errs),
                    })
                    await ctx.close()
        await b.close()

    print(json.dumps(summary, ensure_ascii=False, indent=1))
    print("FAILURES:" if failures else "ALL 4 PAGES + ADSENSE E2E PASSED", *failures, sep="\n")
    sys.exit(1 if failures else 0)


asyncio.run(run())

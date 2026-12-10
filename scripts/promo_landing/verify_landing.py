"""E2E verification for the commercial landing page (/).

Usage: python3 scripts/promo_landing/verify_landing.py [base_url]
Checks desktop 1280x800 + mobile 390x844 in en/ko:
  screenshots loaded & language-matched, language toggle, CTA links,
  zero horizontal scroll, zero console errors, no Hangul on EN page,
  44px touch targets. Saves full-page screenshots to /tmp/promo_verify/.
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3011"
OUT = "/tmp/promo_verify"
os.makedirs(OUT, exist_ok=True)

VIEWPORTS = {"desktop": {"width": 1280, "height": 800}, "mobile": {"width": 390, "height": 844}}

CHECK_JS = r"""
async (lang) => {
  // scroll through the page so lazy images load
  for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
  window.scrollTo(0, document.body.scrollHeight);
  await new Promise(r => setTimeout(r, 400));
  const imgs = [...document.querySelectorAll('img.promo-shot')];
  await Promise.all(imgs.map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 5000); })));
  const shots = imgs.map(i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 }));
  const allImgs = [...document.images].map(i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 }));
  const clone = document.body.cloneNode(true);
  clone.querySelectorAll('[data-testid="promo-lang-switch"]').forEach(n => n.remove());
  clone.querySelectorAll('script,style,noscript').forEach(n => n.remove());
  const text = clone.innerText || clone.textContent || '';
  const hangul = (text.match(/[가-힣]+/g) || []).slice(0, 10);
  const smallTargets = [...document.querySelectorAll('a,button')].filter(el => {
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (r.width === 0 || r.height === 0 || cs.visibility === 'hidden' || cs.display === 'none') return false;
    return r.height < 44 || r.width < 44;
  }).map(el => (el.getAttribute('data-testid') || el.textContent.trim().slice(0, 30)) + ` ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
  return {
    h1: document.querySelector('h1')?.innerText,
    htmlLang: document.documentElement.lang,
    scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth,
    shots, brokenImgs: allImgs.filter(i => !i.ok).map(i => i.src),
    wrongLangShots: shots.filter(s => !s.src.includes(`_${lang}.webp`)).map(s => s.src),
    hangul, smallTargets: smallTargets.slice(0, 15),
    playHref: document.querySelector('[data-testid="promo-hero-play"]')?.getAttribute('href'),
    externalLinks: [...document.querySelectorAll('[data-testid="promo-external-links"] a')].map(a => a.href),
  };
}
"""


async def run():
    results, failures = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vname, vp in VIEWPORTS.items():
            for lang in ("default", "en", "ko"):
                ctx = await b.new_context(viewport=vp, is_mobile=(vname == "mobile"), has_touch=(vname == "mobile"),
                                          locale="ko-KR" if lang == "ko" else "en-US",
                                          reduced_motion="reduce")  # freeze slider autoplay for deterministic nav checks
                pg = await ctx.new_page()
                errors = []
                pg.on("console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None)
                pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:200]))
                url = f"{BASE}/" + ("" if lang == "default" else f"?lang={lang}")
                await pg.goto(url, wait_until="networkidle")
                expect = "en" if lang == "default" else lang
                r = await pg.evaluate(CHECK_JS, expect)
                await pg.screenshot(path=f"{OUT}/{vname}_{lang}.png", full_page=True)
                tag = f"{vname}/{lang}"
                if r["scrollW"] > r["clientW"]: failures.append(f"{tag}: horizontal scroll {r['scrollW']}>{r['clientW']}")
                if any(not s["ok"] for s in r["shots"]) or len(r["shots"]) < 15: failures.append(f"{tag}: screenshots not loaded {r['shots']}")
                if r["brokenImgs"]: failures.append(f"{tag}: broken images {r['brokenImgs']}")
                if r["wrongLangShots"]: failures.append(f"{tag}: wrong-language shots {r['wrongLangShots']}")
                if expect == "en" and r["hangul"]: failures.append(f"{tag}: Hangul on EN page {r['hangul']}")
                if r["smallTargets"]: failures.append(f"{tag}: small touch targets {r['smallTargets']}")
                if not (r["playHref"] or "").startswith("/game"): failures.append(f"{tag}: bad Play href {r['playHref']}")
                if errors: failures.append(f"{tag}: console errors {errors[:5]}")
                # hero tower slider: next button + dot change the visible slide
                await pg.evaluate("window.scrollTo(0,0)")
                await pg.hover('[data-testid="promo-hero-slider"]')  # hover pauses autoplay
                await pg.wait_for_timeout(200)
                cap0 = await pg.inner_text('[data-testid="promo-hero-slide-caption"]')
                await pg.click('[data-testid="promo-hero-next"]')
                await pg.wait_for_timeout(300)
                cap1 = await pg.inner_text('[data-testid="promo-hero-slide-caption"]')
                await pg.click('[data-testid="promo-hero-dot-1"]')
                await pg.wait_for_timeout(300)
                cap2 = await pg.inner_text('[data-testid="promo-hero-slide-caption"]')
                if cap0 == cap1 or cap2 != cap0:
                    failures.append(f"{tag}: hero slider not navigating {cap0!r} {cap1!r} {cap2!r}")
                # language toggle round-trip
                other = "ko" if expect == "en" else "en"
                await pg.evaluate("window.scrollTo(0,0)")
                await pg.click(f'[data-testid="promo-lang-{other}"]')
                await pg.wait_for_timeout(400)
                t = await pg.evaluate("""() => ({ h1: document.querySelector('h1').innerText, src: document.querySelector('[data-testid=promo-shot-hero]').getAttribute('src'), url: location.search, ls: localStorage.getItem('hero_language') })""")
                if f"_{other}.webp" not in t["src"] or t["ls"] != other or f"lang={other}" not in t["url"]:
                    failures.append(f"{tag}: language toggle failed {t}")
                results.append({"case": tag, "h1": r["h1"], "htmlLang": r["htmlLang"], "shots": len(r["shots"]),
                                "scroll": f"{r['scrollW']}/{r['clientW']}", "errors": len(errors), "toggle": t})
                await ctx.close()
        # slider autoplay (normal motion): caption must advance by itself within ~5s
        ctx = await b.new_context(viewport=VIEWPORTS["desktop"])
        pg = await ctx.new_page()
        await pg.goto(f"{BASE}/?lang=en", wait_until="networkidle")
        a = await pg.inner_text('[data-testid="promo-hero-slide-caption"]')
        await pg.mouse.move(5, 790)
        await pg.wait_for_timeout(5200)
        z = await pg.inner_text('[data-testid="promo-hero-slide-caption"]')
        print("slider autoplay:", a, "->", z)
        if a == z:
            failures.append(f"hero slider autoplay did not advance ({a})")
        await ctx.close()
        await b.close()
    print(json.dumps(results, ensure_ascii=False, indent=1))
    print("FAILURES:" if failures else "ALL CHECKS PASSED", *failures, sep="\n")
    sys.exit(1 if failures else 0)

asyncio.run(run())

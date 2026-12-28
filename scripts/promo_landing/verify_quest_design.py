"""Browser smoke checks for the Quest entry, HUD, overlays, and facility chrome."""

import asyncio
import mimetypes
import os
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.async_api import async_playwright, expect

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:3000'
SCREENSHOTS = os.environ.get('QUEST_SCREENSHOTS')
STATIC_ROOT = os.environ.get('QUEST_STATIC_ROOT')
SIZES = ((1280, 800), (390, 844), (360, 740))
FACILITIES = ('library', 'cinema', 'slot', 'lastwar', 'slime-race')


async def check_target(element, container, minimum=44):
    await expect(element).to_be_visible()
    rect = await element.bounding_box()
    bounds = await container.bounding_box()
    assert rect['width'] >= minimum - 0.5 and rect['height'] >= minimum - 0.5, rect
    assert rect['x'] >= bounds['x'] - 2 and rect['y'] >= bounds['y'] - 2, (rect, bounds)
    assert rect['x'] + rect['width'] <= bounds['x'] + bounds['width'] + 2, (rect, bounds)
    assert rect['y'] + rect['height'] <= bounds['y'] + bounds['height'] + 2, (rect, bounds)


async def screenshot(page, name):
    if SCREENSHOTS:
        out_dir = Path(SCREENSHOTS)
        out_dir.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=out_dir / f'{name}.png', animations='disabled')


def make_route_handler(base_netloc, static_root):
    root = os.path.abspath(static_root) if static_root else None

    async def handle(route):
        parsed = urlsplit(route.request.url)
        if parsed.netloc != base_netloc:
            await route.abort()
            return
        if not root:
            await route.continue_()
            return
        clean = unquote(parsed.path)
        norm = clean.rstrip('/') or '/'
        query = f'?{parsed.query}' if parsed.query else ''
        if norm in ('/dia', '/dia.html') or norm.startswith('/dia/'):
            await route.fulfill(status=301, headers={'Location': f'{BASE}/game{query}'}, body=b'')
            return
        rel = clean.lstrip('/')
        fs = os.path.join(root, rel)
        if os.path.isdir(fs) and os.path.isfile(os.path.join(fs, 'index.html')):
            fs = os.path.join(fs, 'index.html')
        elif not os.path.exists(fs) and os.path.isfile(fs.rstrip('/') + '.html'):
            fs = fs.rstrip('/') + '.html'
        if os.path.isfile(fs):
            ctype, _ = mimetypes.guess_type(fs)
            if fs.endswith(('.js', '.mjs')):
                ctype = 'application/javascript'
            elif fs.endswith('.wasm'):
                ctype = 'application/wasm'
            elif fs.endswith('.webp'):
                ctype = 'image/webp'
            with open(fs, 'rb') as fh:
                body = fh.read()
            await route.fulfill(status=200, content_type=ctype or 'application/octet-stream', body=body)
        elif clean.endswith(('.mp3', '.ogg', '.wav', '.mp4', '.webm')):
            await route.fulfill(status=204, body=b'')
        else:
            await route.fulfill(status=404, content_type='text/plain', body=b'Not Found')

    return handle


async def dismiss_startup_overlays(page):
    test = page.get_by_test_id
    for _ in range(5):
        progressed = False
        for overlay in (
            'santa-event-confirm-btn',
            'santa-event-close-btn',
            'scarecrow-tutorial-skip',
            'quest-story-intro-skip',
            'quest-prologue-skip',
        ):
            btn = test(overlay)
            if await btn.count() > 0 and await btn.first.is_visible():
                await btn.first.click()
                progressed = True
                await page.wait_for_timeout(200)
        if not progressed:
            break


async def wait_for_hud_ready(page, timeout_ms=45_000):
    test = page.get_by_test_id
    hud = test('quest-hud')
    loops = max(1, timeout_ms // 500)
    for _ in range(loops):
        await dismiss_startup_overlays(page)
        if await hud.count() > 0 and await hud.is_visible():
            return
        await page.wait_for_timeout(500)
    await expect(hud).to_be_visible(timeout=5_000)


async def verify_quest(page, lang, width):
    test = page.get_by_test_id
    await page.goto(f'{BASE}/game?lang={lang}', wait_until='domcontentloaded')
    await wait_for_hud_ready(page)

    npc_dialog = test('quest-npc-dialog')
    if await npc_dialog.count() > 0 and await npc_dialog.is_visible():
        await check_target(test('quest-npc-close'), npc_dialog)
        await screenshot(page, f'entry-{lang}-{width}')
        await test('quest-npc-close').click()
    else:
        await screenshot(page, f'entry-{lang}-{width}')

    # Use the hub return route for stable Elwin Village HUD checks across all viewports.
    await page.goto(f'{BASE}/game?return=hub&lang={lang}', wait_until='domcontentloaded')
    await wait_for_hud_ready(page)
    if await npc_dialog.count() > 0 and await npc_dialog.is_visible():
        await test('quest-npc-close').click()

    viewport = test('quest-game-viewport')
    for target in (
        'quest-auto-toggle',
        'quest-hamburger-btn',
        'quest-unified-topleft-hud',
        'hud-hp-potion-btn',
        'hud-mp-potion-btn',
        'hud-dash-btn',
        'hud-skill-slot-0',
    ):
        await check_target(test(target), viewport)
    await screenshot(page, f'hud-{lang}-{width}')

    # Settings modal
    await test('quest-hamburger-btn').click()
    await expect(test('quest-hamburger-btn')).to_have_attribute('aria-expanded', 'true')
    await test('quest-settings-btn').click()
    await expect(test('quest-settings-modal').get_by_role('dialog')).to_be_visible()
    await test('settings-sfx-toggle').click()
    await page.keyboard.press('Escape')
    await expect(test('quest-settings-modal')).to_be_hidden()

    # Interactive World Map Overview & Quick Travel bar
    await test('quest-hamburger-btn').click()
    await test('quest-map-btn').click()
    map_bar = test('quest-world-map-overview-bar')
    await expect(map_bar).to_be_visible()
    await expect(test('quest-world-map-quick-travel')).to_be_visible()
    await check_target(test('quest-world-map-close-btn'), viewport)
    await test('quest-world-map-close-btn').click()
    await expect(map_bar).to_be_hidden()

    # Unified Top-Left HUD -> Mobile detail popover (< 640px) vs Desktop direct inventory (>= 640px)
    await test('quest-unified-topleft-hud').click()
    if width < 640:
        popover = test('quest-hud-detail-popover')
        await expect(popover).to_be_visible()
        await check_target(test('quest-hud-detail-close'), popover)
        await check_target(test('quest-hud-detail-inventory-btn'), popover)
        await screenshot(page, f'popover-{lang}-{width}')
        await test('quest-hud-detail-inventory-btn').click()

    inv_modal = test('dia-inventory-modal')
    await expect(inv_modal).to_be_visible()
    tabs = inv_modal.get_by_role('tab')
    assert await tabs.count() == 3
    await tabs.nth(1).click()
    await expect(tabs.nth(1)).to_have_attribute('aria-selected', 'true')
    await screenshot(page, f'inventory-{lang}-{width}')
    await page.keyboard.press('Escape')
    await expect(inv_modal).to_be_hidden()

    # Supply Shop modal
    await test('quest-hamburger-btn').click()
    await test('menu-supply-shop-btn').click()
    await expect(test('quest-supply-shop-modal')).to_be_visible()
    await test('supply-shop-close-btn').click()
    await expect(test('quest-supply-shop-modal')).to_be_hidden()


async def verify_facilities(page, lang):
    for slug in FACILITIES:
        await page.goto(f'{BASE}/game/{slug}?lang={lang}', wait_until='domcontentloaded')
        facility = page.get_by_test_id(f'standalone-{slug}-page')
        await expect(facility.get_by_role('heading', level=1)).to_be_visible()
        await check_target(page.get_by_test_id('standalone-close-btn'), facility)
        await check_target(page.get_by_test_id('standalone-lang-toggle'), facility)
        async with page.expect_request(
            lambda request, s=slug: request.is_navigation_request() and f'/game?from={s}&lang={lang}' in request.url
        ):
            await page.get_by_test_id('standalone-close-btn').click()
        await wait_for_hud_ready(page)


async def main():
    async with async_playwright() as playwright:
        channel = os.environ.get('PLAYWRIGHT_CHROMIUM_CHANNEL')
        exec_path = os.environ.get('PLAYWRIGHT_EXECUTABLE_PATH')
        launch_kwargs = {}
        if exec_path:
            launch_kwargs['executable_path'] = exec_path
            launch_kwargs['args'] = ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
        elif channel:
            launch_kwargs['channel'] = channel
        browser = await playwright.chromium.launch(**launch_kwargs)
        base_netloc = urlsplit(BASE).netloc
        route_handler = make_route_handler(base_netloc, STATIC_ROOT)
        for width, height in SIZES:
            for lang in ('en', 'ko'):
                context = await browser.new_context(
                    viewport={'width': width, 'height': height},
                    has_touch=width < 640,
                    locale='ko-KR' if lang == 'ko' else 'en-US',
                    reduced_motion='reduce',
                )
                await context.route('**/*', route_handler)
                await context.add_init_script(
                    "for (const mode of ['field', 'village']) localStorage.setItem(`snshero_quest_tut_${mode}_v1`, 'done');"
                    "localStorage.setItem('snshero_santa_goblin_event_dismissed_v1', '1');"
                )
                page = await context.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                await verify_quest(page, lang, width)
                if width in (1280, 390):
                    await verify_facilities(page, lang)
                assert not errors, errors
                print(f'PASS {lang} {width}×{height}', flush=True)
                await context.close()
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())

"""Browser smoke checks for the Quest entry, HUD, overlays, and facility chrome."""

import asyncio
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.async_api import async_playwright, expect

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:3000'
SCREENSHOTS = os.environ.get('QUEST_SCREENSHOTS')
SIZES = ((1280, 800), (390, 844), (360, 740))
FACILITIES = ('library', 'cinema', 'slot', 'lastwar', 'slime-race')


async def check_target(element, container, minimum=44):
    await expect(element).to_be_visible()
    rect = await element.bounding_box()
    bounds = await container.bounding_box()
    assert rect['width'] >= minimum and rect['height'] >= minimum, rect
    assert rect['x'] >= bounds['x'] - 1 and rect['y'] >= bounds['y'] - 1, (rect, bounds)
    assert rect['x'] + rect['width'] <= bounds['x'] + bounds['width'] + 1, (rect, bounds)
    assert rect['y'] + rect['height'] <= bounds['y'] + bounds['height'] + 1, (rect, bounds)


async def screenshot(page, name):
    if SCREENSHOTS:
        await page.screenshot(path=Path(SCREENSHOTS) / f'{name}.png', animations='disabled')


async def verify_quest(page, lang, width):
    test = page.get_by_test_id
    await page.goto(f'{BASE}/game?lang={lang}', wait_until='domcontentloaded')
    title = test('quest-title-screen')
    await title.wait_for(timeout=90_000)
    await expect(title.get_by_role('heading', level=1)).to_have_text('엘윈마을과 카단의 여정' if lang == 'ko' else 'Kadan’s Journey')
    await page.wait_for_function("[...document.querySelectorAll('[data-testid=quest-title-screen] img')].every(i => i.complete && i.naturalWidth > 0)")
    for target in ('quest-play-btn', 'quest-title-chapters-btn', 'quest-lang-toggle-title', 'quest-license-btn-title', 'quest-name-input'):
        await check_target(test(target), title)
    if width < 640:
        ad = await test('quest-ad-top-banner').bounding_box()
        play = await test('quest-play-btn').bounding_box()
        assert play['y'] - (ad['y'] + ad['height']) >= 32, (ad, play)
    await screenshot(page, f'entry-{lang}-{width}')

    await test('quest-lang-toggle-title').click()
    await expect(title.get_by_role('heading', level=1)).to_have_text('Kadan’s Journey' if lang == 'ko' else '엘윈마을과 카단의 여정')
    await test('quest-lang-toggle-title').click()
    await test('quest-license-btn-title').click()
    credits = test('quest-license-modal')
    await expect(credits).to_be_visible()
    await credits.get_by_role('button').click()
    await test('quest-title-chapters-btn').click()
    map_modal = test('quest-campaign-modal')
    await expect(map_modal.get_by_role('dialog')).to_be_visible()
    await test('quest-chapter-tab-all').click()
    await expect(test('quest-all-quests-view')).to_be_visible()
    await page.keyboard.press('Escape')
    await expect(map_modal).to_be_hidden()
    await expect(test('quest-title-chapters-btn')).to_be_focused()

    await test('quest-name-input').fill('테스트' if lang == 'ko' else 'Test Hero')
    await test('quest-play-btn').click()
    hud = test('quest-hud')
    await expect(hud).to_be_visible(timeout=30_000)
    for overlay in ('scarecrow-tutorial-skip', 'quest-story-intro-skip', 'quest-prologue-skip'):
        if await test(overlay).is_visible():
            await test(overlay).click()
    await expect(test('quest-npc-close')).to_be_visible()
    await page.reload(wait_until='domcontentloaded')
    continue_label = '이어하기' if lang == 'ko' else 'Continue'
    await expect(test('quest-play-btn')).to_contain_text(continue_label, timeout=30_000)
    await expect(test('quest-name-input')).to_have_value('테스트' if lang == 'ko' else 'Test Hero')
    await test('quest-reset-btn').click()
    await title.get_by_role('button', name='취소' if lang == 'ko' else 'Cancel', exact=True).click()
    await expect(test('quest-play-btn')).to_contain_text(continue_label)
    # The first NPC's exit leads into combat; use the hub return route for stable HUD checks.
    await page.goto(f'{BASE}/game?return=hub&lang={lang}', wait_until='domcontentloaded')
    await expect(hud).to_be_visible(timeout=30_000)
    viewport = test('quest-game-viewport')
    for target in ('quest-auto-toggle', 'quest-hamburger-btn', 'quest-unified-topleft-hud', 'hud-hp-potion-btn', 'hud-mp-potion-btn', 'hud-dash-btn'):
        await check_target(test(target), viewport)
    await screenshot(page, f'hud-{lang}-{width}')
    await test('quest-hamburger-btn').click()
    await expect(test('quest-hamburger-btn')).to_have_attribute('aria-expanded', 'true')
    await test('quest-settings-btn').click()
    await expect(test('quest-settings-modal').get_by_role('dialog')).to_be_visible()
    await test('settings-sfx-toggle').click()
    await page.keyboard.press('Escape')
    await expect(test('quest-settings-modal')).to_be_hidden()
    await test('quest-unified-topleft-hud').click()
    await expect(test('inventory-modal').get_by_role('dialog')).to_be_visible()
    await test('inv-tab-runes').click()
    await expect(test('inv-tab-runes')).to_have_attribute('aria-pressed', 'true')
    await test('inventory-modal-close').click()
    await expect(test('inventory-modal')).to_be_hidden()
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
        async with page.expect_request(lambda request: request.is_navigation_request() and f'/game?from={slug}&lang={lang}' in request.url):
            await page.get_by_test_id('standalone-close-btn').click()
        await expect(page.get_by_test_id('quest-hud')).to_be_visible(timeout=30_000)


async def main():
    async with async_playwright() as playwright:
        channel = os.environ.get('PLAYWRIGHT_CHROMIUM_CHANNEL')
        browser = await playwright.chromium.launch(channel=channel)
        for width, height in SIZES:
            for lang in ('en', 'ko'):
                context = await browser.new_context(viewport={'width': width, 'height': height}, has_touch=width < 640, locale='ko-KR' if lang == 'ko' else 'en-US', reduced_motion='reduce')
                # Keep ads/network services from mutating the viewport during local layout checks.
                await context.route('**/*', lambda route: route.continue_() if urlsplit(route.request.url).netloc == urlsplit(BASE).netloc else route.abort())
                await context.add_init_script("for (const mode of ['field', 'village']) localStorage.setItem(`snshero_quest_tut_${mode}_v1`, 'done');")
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

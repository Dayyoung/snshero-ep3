"""Capture latest 2026-12-28 SNSHero (/game) promo landing screenshots (KO & EN).

Usage:
  /opt/homebrew/opt/python@3.14/bin/python3.14 capture_promo_v2.py <ko|en> [scene ...]
"""
import asyncio
import json
import os
import sys
from PIL import Image
from playwright.async_api import async_playwright

BASE = os.environ.get("PROMO_BASE", "http://127.0.0.1:3000")
OUT_PNG = "/tmp/promo_cap_v2"
OUT_WEBP = "/Users/dayyoung/project/snshero/public/promo-assets/screenshots"
os.makedirs(OUT_PNG, exist_ok=True)
os.makedirs(OUT_WEBP, exist_ok=True)

INIT_SCRIPT = """
(cfg) => {
  const { lang, graphics } = cfg;
  try {
    localStorage.setItem('hero_hs_ad_removed', 'true');
    localStorage.setItem('hero_ad_removed', 'true');
    localStorage.setItem('snshero_santa_goblin_event_dismissed_v1', '1');
    localStorage.setItem('snshero_act1_banner_seen_v1', '1');
    localStorage.setItem('snshero_quest_tut_field_v1', 'done');
    localStorage.setItem('snshero_quest_tut_tower_v1', 'done');
    localStorage.setItem('snshero_quest_tut_village_v1', 'done');
    localStorage.setItem('hero_language', lang);
    localStorage.setItem('snshero_lang', lang);
    localStorage.setItem('snshero_graphics_mode_v1', graphics || 'original');
    localStorage.setItem('snshero_dia_view_mode_v1', '3d');
    localStorage.setItem('snshero_colosseum_state_v1', JSON.stringify({
      aiKillStreak: 7,
      bestKillStreak: 14,
      totalAiKills: 42,
      pvpWins: 5,
      pvpLosses: 1,
      updatedAt: Date.now(),
    }));
    const cleared = Array.from({ length: 39 }, (_, i) => i + 1);
    localStorage.setItem('quest_story_save_v2', JSON.stringify({
      version: 2,
      playerName: lang === 'ko' ? '카단' : 'Kadan',
      currentStage: 4,
      highestUnlockedStage: 40,
      clearedStages: cleared,
      level: 55,
      gold: 185400,
      blessingLevel: 8,
      blessings: {
        atkSpeedBonus: 30,
        moveSpeedBonus: 20,
        bonusMaxHp: 1800,
        dmgReductionPct: 30,
      },
      selectedHero: 'kadan',
    }));
  } catch (e) {}
}
"""

CLEAN_CSS = """
[data-testid="quest-story-narration"] { display: none !important; }
"""


async def boot_game(pg, lang: str, graphics: str = "original", path: str = "/game"):
    sep = "&" if "?" in path else "?"
    url = f"{BASE}{path}{sep}lang={lang}&graphics={graphics}"
    await pg.goto(url, wait_until="domcontentloaded")
    await pg.wait_for_timeout(2500)
    await pg.add_style_tag(content=CLEAN_CSS)

    # Dismiss QuestStartScreen if shown
    play_btn = pg.locator('[data-testid="quest-play-btn"]')
    if await play_btn.count() > 0 and await play_btn.first.is_visible():
        await play_btn.first.click()
        await pg.wait_for_timeout(1500)

    # Dismiss Santa Goblin modal if somehow opened
    santa_close = pg.locator('[data-testid="santa-event-close-btn"]')
    if await santa_close.count() > 0 and await santa_close.first.is_visible():
        await santa_close.first.click()
        await pg.wait_for_timeout(400)

    # Wait for __QUEST_DEBUG__ to exist
    for _ in range(30):
        ok = await pg.evaluate("() => Boolean(window.__QUEST_DEBUG__)")
        if ok:
            break
        await pg.wait_for_timeout(300)

    # Dismiss campfire class modal if it auto-popped on ep4
    await pg.wait_for_timeout(600)


async def dismiss_dia_popups(pg):
    """Dismiss any Dia quick build picker or campfire modal blocking clicks."""
    for _ in range(4):
        closed = False
        for sel in [
            '[data-testid="dia-build-quick-picker-modal"] button[aria-label="닫기"]',
            '[data-testid="dia-build-quick-picker-modal"] button[aria-label="Close"]',
            '[data-testid="dia-campfire-start-btn"]',
        ]:
            loc = pg.locator(sel)
            if await loc.count() > 0 and await loc.first.is_visible():
                await loc.first.click(force=True, timeout=2000)
                await pg.wait_for_timeout(200)
                closed = True
        if await pg.locator('[data-testid="dia-build-quick-picker-modal"]').count() > 0:
            await pg.keyboard.press("Escape")
            await pg.wait_for_timeout(200)
            closed = True
        if not closed:
            break


async def run_chat_cmds(pg, cmds):
    """Send /test chat commands via LiveChatPanel and close chat cleanly."""
    await dismiss_dia_popups(pg)

    # Ensure chat toggle is visible (bossCutin on field hides LiveChatPanel, so enter Elwin Hub briefly if needed)
    inp = pg.locator('[data-testid="quest-chat-input"]')
    tog = pg.locator('[data-testid="quest-chat-toggle-btn"]')
    if (await inp.count() == 0 or not await inp.first.is_visible()) and (
        await tog.count() == 0 or not await tog.first.is_visible()
    ):
        await pg.evaluate("""() => {
          const D = window.__QUEST_DEBUG__;
          if (D) {
            D.unlockElwinHub?.();
            D.enterElwinHub?.();
          }
        }""")
        await pg.wait_for_timeout(700)
        await dismiss_dia_popups(pg)

    for cmd in cmds:
        await dismiss_dia_popups(pg)
        if await inp.count() == 0 or not await inp.first.is_visible():
            if await tog.count() > 0 and await tog.first.is_visible():
                await tog.first.click(timeout=6000)
                await pg.wait_for_timeout(300)
        await dismiss_dia_popups(pg)
        cur_inp = pg.locator('[data-testid="quest-chat-input"]').first
        await cur_inp.fill(cmd, timeout=6000)
        await pg.locator('[data-testid="quest-chat-send-btn"]').first.click(timeout=6000)
        await pg.wait_for_timeout(300)
        await dismiss_dia_popups(pg)

    # Close chat
    await dismiss_dia_popups(pg)
    close_btn = pg.locator('[data-testid="quest-chat-close-btn"]')
    if await close_btn.count() > 0 and await close_btn.first.is_visible():
        await close_btn.first.click(timeout=4000)
        await pg.wait_for_timeout(250)


async def hide_test_toasts(pg, hide_santa_toast=True):
    """Ensure no [TEST] toast or stray popup toast leaks into commercial screenshots."""
    await pg.evaluate("""(hideSanta) => {
      document.querySelectorAll('div, span, p').forEach(el => {
        const t = (el.textContent || '').trim();
        const isTest = t.startsWith('[TEST') || t.startsWith('[테스트') || t.startsWith('[전체 아이템') || t.startsWith('[아이템 목록');
        const isSanta = hideSanta && (t.includes('산타 고블린이 나타났습니다') || t.includes('Santa Goblin appeared'));
        if ((isTest || isSanta) && el.children.length <= 1) {
          const box = el.closest('.fixed') || el.closest('[role="status"]') || el;
          if (box && box !== document.body && !box.querySelector('canvas')) {
            box.style.opacity = '0';
          }
        }
      });
    }""", hide_santa_toast)


async def setup_hero(pg, cls="paladin", level=55, build=True, items=True):
    cmds = [f"/test {cls} {level}"]
    if items:
        cmds += ["/test item all", "/test autogear"]
    if build:
        cmds += ["/test build"]
    cmds += ["/test time day"]
    await run_chat_cmds(pg, cmds)
    await pg.wait_for_timeout(800)
    # Close any modal that might have popped (build picker, class select, etc.)
    for _ in range(3):
        if await pg.locator('[data-testid="dia-build-quick-picker-modal"]').count() > 0:
            await pg.keyboard.press("Escape")
            await pg.wait_for_timeout(250)
        if await pg.locator('[data-testid="dia-campfire-select-modal"]').count() > 0:
            await pg.keyboard.press("Escape")
            await pg.wait_for_timeout(250)
    # Ensure chat is closed and companions unlocked
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      if (D) {
        D.unlockElwinHub?.();
        D.unlockAllCompanions?.();
        D.setTimeOfDay?.('day');
        D.setWeather?.('clear');
      }
    }""")
    await pg.wait_for_timeout(500)


async def dismiss_arena_banners(pg):
    for sel in ['[data-testid="arena-act-boss-entrance-close"]', '[data-testid="quest-choice-close"]']:
        loc = pg.locator(sel)
        if await loc.count() > 0 and await loc.first.is_visible():
            await loc.first.click()
            await pg.wait_for_timeout(250)


async def scene_hero_tower_1(pg, lang):
    """3D Quarter-View Tower Boss Combat (Sorceress Blizzard/Frozen Orb + Obsidian HUD + 2K Orb Bezels + Spinning AI Auto)."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="sorceress", level=58)
    await run_chat_cmds(pg, ["/test auto on"])
    await pg.evaluate("() => window.__launchTestActBossBattle?.(20)")
    await pg.wait_for_timeout(2400)
    await dismiss_arena_banners(pg)
    await pg.evaluate("""() => {
      const A = window.__QUEST_ARENA_DEBUG__;
      if (A && A.setZoom) A.setZoom(1.32);
    }""")
    for k in ["1", "2", "3"]:
        await pg.keyboard.press(k)
        await pg.wait_for_timeout(320)
    await pg.wait_for_timeout(850)
    await dismiss_arena_banners(pg)
    await hide_test_toasts(pg)


async def scene_hero_tower_2(pg, lang):
    """Open-World 2.5D Action & Unified Obsidian HUD (Paladin Hammerdin with rotating underfoot rune aura + companions)."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=55)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.loadStage(4);
      D.teleportTo(72, 62);
      D.unlockAllCompanions();
      D.setTimeOfDay('day');
      D.setWeather('clear');
      D.setZoom(2.05);
    }""")
    await pg.wait_for_timeout(1600)
    for _ in range(3):
        for sel in ['[data-testid="quest-npc-close"]', '[data-testid="quest-npc-close-btn"]', '[data-testid="quest-choice-close"]']:
            loc = pg.locator(sel)
            if await loc.count() > 0 and await loc.first.is_visible():
                await loc.first.click()
                await pg.wait_for_timeout(200)
    await pg.evaluate("() => window.__QUEST_DEBUG__?.setAutoPlay?.(true)")
    await pg.wait_for_timeout(1000)
    for k in ["1", "2"]:
        await pg.keyboard.press(k)
        await pg.wait_for_timeout(350)
    await pg.wait_for_timeout(600)
    for sel in ['[data-testid="quest-npc-close"]', '[data-testid="quest-npc-close-btn"]', '[data-testid="quest-choice-close"]']:
        loc = pg.locator(sel)
        if await loc.count() > 0 and await loc.first.is_visible():
            await loc.first.click()
            await pg.wait_for_timeout(150)
    await hide_test_toasts(pg)


async def scene_hero_tower_3(pg, lang):
    """8 Classes Campfire Stage (Sorceress highlighted + 50 Build Preset cards)."""
    await boot_game(pg, lang)
    await pg.wait_for_timeout(1400)
    pick = pg.locator('[data-testid="dia-class-pick-sorceress"]')
    if await pick.count() > 0 and await pick.first.is_visible():
        await pick.first.click()
        await pg.wait_for_timeout(700)
    await hide_test_toasts(pg)


async def scene_hero_tower_4(pg, lang):
    """Endgame Act Boss Battle (Paladin Hammerdin vs Special Act 3 Boss with VFX & 2-row Boss HP bar)."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=62)
    await run_chat_cmds(pg, ["/test auto on"])
    await pg.evaluate("() => window.__launchTestActBossBattle?.(30)")
    await pg.wait_for_timeout(2400)
    await dismiss_arena_banners(pg)
    await pg.evaluate("""() => {
      const A = window.__QUEST_ARENA_DEBUG__;
      if (A && A.setZoom) A.setZoom(1.32);
    }""")
    for k in ["1", "2", "4"]:
        await pg.keyboard.press(k)
        await pg.wait_for_timeout(320)
    await pg.wait_for_timeout(850)
    await dismiss_arena_banners(pg)
    await hide_test_toasts(pg)


async def scene_classes(pg, lang):
    """8 Classes Campfire Stage (Paladin highlighted + 50 Build Presets)."""
    await boot_game(pg, lang)
    await pg.wait_for_timeout(1400)
    pick = pg.locator('[data-testid="dia-class-pick-paladin"]')
    if await pick.count() > 0 and await pick.first.is_visible():
        await pick.first.click()
        await pg.wait_for_timeout(700)
    await hide_test_toasts(pg)


async def scene_skilltree(pg, lang):
    """3-Branch Skill Tree with invested skills, glowing arrows & Build Presets button."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="sorceress", level=58)
    await pg.keyboard.press("k")
    await pg.wait_for_timeout(900)
    await hide_test_toasts(pg)


async def scene_loot(pg, lang):
    """D2 Inventory packed with 133 remastered NB3 icons, Uniques/Sets/Runewords & Potion Belt."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=65)
    await pg.evaluate("() => window.__QUEST_DEBUG__?.openInventory?.()")
    await pg.wait_for_timeout(900)
    await hide_test_toasts(pg)


async def scene_openworld(pg, lang):
    """3D Quarter-View Open-World Field Exploration (EP 4 lush 2K meadow + companions + HD world props + Obsidian HUD)."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=48)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.loadStage(4);
      D.unlockAllCompanions();
      D.setTimeOfDay('day');
      D.setWeather('clear');
      D.setZoom(2.0);
    }""")
    await pg.wait_for_timeout(2400)
    # Close any intro dialog/choice so bottom Obsidian HUD + 2K Orb Bezels are 100% visible
    for _ in range(3):
        for sel in ['[data-testid="quest-npc-close"]', '[data-testid="quest-npc-close-btn"]', '[data-testid="quest-choice-close"]']:
            loc = pg.locator(sel)
            if await loc.count() > 0 and await loc.first.is_visible():
                await loc.first.click()
                await pg.wait_for_timeout(250)
    await pg.evaluate("() => window.__QUEST_DEBUG__?.setAutoPlay?.(true)")
    await pg.wait_for_timeout(1600)
    for sel in ['[data-testid="quest-npc-close"]', '[data-testid="quest-npc-close-btn"]', '[data-testid="quest-choice-close"]']:
        loc = pg.locator(sel)
        if await loc.count() > 0 and await loc.first.is_visible():
            await loc.first.click()
            await pg.wait_for_timeout(200)
    await hide_test_toasts(pg)


async def scene_pixelmode(pg, lang):
    """Retro 32x32 Pixel Art Graphics Mode (?graphics=pixel) live in Elwin / Open World."""
    await boot_game(pg, lang, graphics="pixel")
    await setup_hero(pg, cls="paladin", level=52)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.enterElwinHub();
      D.unlockAllCompanions();
      D.setTimeOfDay('day');
      D.setWeather('clear');
      D.setZoom(2.15);
    }""")
    await pg.wait_for_timeout(2800)
    await hide_test_toasts(pg)


async def scene_village(pg, lang):
    """Elwin Base Village (16 HD Nano Banana 3 buildings, Plaza Fountain, Class Altar, Obsidian HUD)."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=55)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.enterElwinHub();
      D.unlockAllCompanions();
      D.setTimeOfDay('day');
      D.setWeather('clear');
      D.setZoom(1.75);
    }""")
    await pg.wait_for_timeout(3000)
    await hide_test_toasts(pg)


async def scene_tower(pg, lang):
    """Tower Mode & Infinite Tower Boss Wave (Barbarian Whirlwind vs Act 1 Special Boss Chancellor Lucian)."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="barbarian", level=60)
    await run_chat_cmds(pg, ["/test auto on"])
    await pg.evaluate("() => window.__launchTestActBossBattle?.(10)")
    await pg.wait_for_timeout(2400)
    await dismiss_arena_banners(pg)
    await pg.evaluate("""() => {
      const A = window.__QUEST_ARENA_DEBUG__;
      if (A && A.setZoom) A.setZoom(1.32);
    }""")
    for k in ["1", "2", "3"]:
        await pg.keyboard.press(k)
        await pg.wait_for_timeout(320)
    await pg.wait_for_timeout(800)
    await dismiss_arena_banners(pg)
    await hide_test_toasts(pg)


async def scene_colosseum(pg, lang):
    """Endless Colosseum Arena active champion duel."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=55)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.enterElwinHub();
    }""")
    await pg.wait_for_timeout(1200)
    await pg.evaluate("() => window.__QUEST_DEBUG__.openFacility('colosseum')")
    await pg.wait_for_timeout(1200)
    start_btn = pg.locator('[data-testid="colosseum-start-ai-btn"]')
    if await start_btn.count() > 0 and await start_btn.first.is_visible():
        await start_btn.first.click()
        await pg.wait_for_timeout(900)
        atk = pg.locator('[data-testid="colosseum-heavy-btn"]')
        if await atk.count() > 0 and await atk.first.is_visible():
            await atk.first.click()
            await pg.wait_for_timeout(500)
    await hide_test_toasts(pg)


async def scene_mounts(pg, lang):
    """4 Mounts: Horse riding across 2K seamless Elwin Village meadow in 3D Quarter-View."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=50)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.setAutoPlay(false);
      D.enterElwinHub();
      D.setTimeOfDay('day');
      D.setWeather('clear');
      D.setZoom(2.15);
    }""")
    await pg.wait_for_timeout(1200)
    await pg.evaluate("() => window.__QUEST_DEBUG__?.mountVehicle?.('horse')")
    await pg.wait_for_timeout(1000)
    await hide_test_toasts(pg)


async def scene_fishing(pg, lang):
    """Set Sail & Sea Fishing aboard Ship at Siren Strait Dock in 3D Quarter-View."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=50)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.loadStage(4);
      D.teleportTo(194, 130);
      D.setTimeOfDay('day');
      D.setWeather('clear');
      D.setZoom(1.95);
    }""")
    await pg.wait_for_timeout(1200)
    await pg.evaluate("() => window.__QUEST_DEBUG__?.mountVehicle?.('ship')")
    await pg.wait_for_timeout(1200)
    fish_btn = pg.locator('[data-testid="quest-boat-fish-btn"]')
    if await fish_btn.count() > 0 and await fish_btn.first.is_visible():
        await fish_btn.first.click()
        await pg.wait_for_timeout(900)
    await hide_test_toasts(pg)


async def scene_worldboss(pg, lang):
    """Giant World Raid (Ancient Flame Dragon) with multi-class allies."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=58)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.setTimeOfDay('day');
      D.setWeather('clear');
      D.forceSpawnWorldRaid('flame_dragon');
      D.jumpToWorldRaid();
      D.setZoom(1.55);
      D.setAutoPlay(true);
    }""")
    await pg.wait_for_timeout(1600)
    await hide_test_toasts(pg)


async def scene_siege(pg, lang):
    """30-Minute Castle Siege with Vanguard Heroes & 2K Flame Cannonballs."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=58)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.testEvent2();
    }""")
    await pg.wait_for_timeout(3200)
    await dismiss_arena_banners(pg)
    await pg.evaluate("""() => {
      const A = window.__QUEST_ARENA_DEBUG__;
      if (A && A.setZoom) A.setZoom(1.25);
    }""")
    await pg.wait_for_timeout(1200)
    await hide_test_toasts(pg)


async def scene_whimsydale(pg, lang):
    """Santa Goblin & Secret Whimsydale Rainbow Dungeon (2K Whimsydale floor + 2x Drops)."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="sorceress", level=58)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.enterWhimsydale();
      D.setAutoPlay(true);
    }""")
    await pg.wait_for_timeout(3200)
    await dismiss_arena_banners(pg)
    await pg.evaluate("""() => {
      const A = window.__QUEST_ARENA_DEBUG__;
      if (A && A.setZoom) A.setZoom(1.3);
    }""")
    for k in ["1", "2"]:
        await pg.keyboard.press(k)
        await pg.wait_for_timeout(350)
    await pg.wait_for_timeout(700)
    await hide_test_toasts(pg)


async def scene_kingsmarch(pg, lang):
    """Elwin Town Hall Management (Kingsmarch: Hall, Frost Mine, Harvest Farm, Harbor Trade along south coast)."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=55)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.loadStage(4);
      D.teleportTo(146, 212);
      D.setTimeOfDay('day');
      D.setWeather('clear');
      D.setZoom(1.55);
    }""")
    await pg.wait_for_timeout(1800)
    # Click one of the 4 Kingsmarch town buildings on the canvas to open the live mini management bar
    rects = await pg.evaluate("() => window.__QUEST_DEBUG__?.getWorldMapTownHouseHitRects?.() || []")
    target = next((r for r in rects if r.get("id") in ("hall", "mine", "farm", "trade")), None)
    if target:
        cx = target["x"] + target["w"] / 2
        cy = target["y"] + target["h"] / 2
        await pg.mouse.click(cx, cy)
        await pg.wait_for_timeout(900)
    await hide_test_toasts(pg)


async def scene_worldmap(pg, lang):
    """Remodeled Official Novel 280x228 World Map Cartographer Atlas."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=55, items=False)
    # Open hamburger menu -> World Map (or press M)
    hb = pg.locator('[data-testid="quest-hamburger-btn"]')
    if await hb.count() > 0:
        await hb.first.click()
        await pg.wait_for_timeout(400)
    wm = pg.locator('[data-testid="quest-map-btn"]')
    if await wm.count() > 0 and await wm.first.is_visible():
        await wm.first.click()
        await pg.wait_for_timeout(1400)
    await hide_test_toasts(pg)


async def scene_story(pg, lang):
    """40-EP Playable Web Novel Saga with Eager Character Portrait & 2K Seamless Ground."""
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=45, items=False)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.loadStage(1);
      D.setTimeOfDay('day');
      D.setWeather('clear');
      D.setZoom(2.15);
    }""")
    await pg.wait_for_timeout(1800)
    await pg.evaluate("() => window.__QUEST_DEBUG__?.triggerNpcDialog?.()")
    await pg.wait_for_timeout(1000)
    await hide_test_toasts(pg)


async def scene_diorama_tavern(pg, lang):
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=55, items=False)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.enterTavern();
      D.setZoom(1.95);
    }""")
    await pg.wait_for_timeout(2200)
    # Hide entrance toast & HUD chrome slightly so room diorama shines in side-by-side collage
    await pg.evaluate("""() => {
      document.querySelectorAll('.fixed').forEach(el => {
        const t = (el.textContent || '');
        if (t.includes('크리스마스 축제') || t.includes('Tavern') || t.includes('선술집')) {
          if (!el.querySelector('canvas')) el.style.opacity = '0';
        }
      });
    }""")
    await hide_test_toasts(pg)


async def scene_diorama_library(pg, lang):
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=55, items=False)
    await pg.evaluate("""() => {
      const D = window.__QUEST_DEBUG__;
      D.enterLibrary();
      D.setZoom(1.95);
    }""")
    await pg.wait_for_timeout(2200)
    await pg.evaluate("""() => {
      document.querySelectorAll('.fixed').forEach(el => {
        const t = (el.textContent || '');
        if (t.includes('대도서관') || t.includes('Grand Library')) {
          if (!el.querySelector('canvas')) el.style.opacity = '0';
        }
      });
    }""")
    await hide_test_toasts(pg)


async def scene_arcade_othello(pg, lang):
    await boot_game(pg, lang)
    await setup_hero(pg, cls="paladin", level=55, items=False)
    await pg.evaluate("() => { window.__QUEST_DEBUG__.enterElwinHub(); }")
    await pg.wait_for_timeout(1200)
    await pg.evaluate("() => { window.__QUEST_DEBUG__.openFacility('arcade'); }")
    await pg.wait_for_timeout(800)
    btn = pg.locator('[data-testid="arcade-launch-othello"]')
    if await btn.count() > 0:
        await btn.first.click()
        await pg.wait_for_timeout(1600)


async def scene_arcade_slot(pg, lang):
    await pg.goto(f"{BASE}/quest-slot.html?lang={lang}", wait_until="domcontentloaded")
    await pg.wait_for_timeout(2600)


async def scene_arcade_lastwar(pg, lang):
    await pg.goto(f"{BASE}/quest-lastwar.html?lang={lang}", wait_until="domcontentloaded")
    await pg.wait_for_timeout(2200)
    start_btn = pg.locator('[data-testid="lastwar-start-btn"]')
    if await start_btn.count() > 0 and await start_btn.first.is_visible():
        await start_btn.first.click()
        await pg.wait_for_timeout(1800)


async def scene_arcade_slime(pg, lang):
    await pg.goto(f"{BASE}/quest-slime-race.html?lang={lang}", wait_until="domcontentloaded")
    await pg.wait_for_timeout(2600)


SCENES = {
    "hero_tower_1": (scene_hero_tower_1, (1600, 900)),
    "hero_tower_2": (scene_hero_tower_2, (1600, 900)),
    "hero_tower_3": (scene_hero_tower_3, (1600, 900)),
    "hero_tower_4": (scene_hero_tower_4, (1600, 900)),
    "classes": (scene_classes, (1280, 720)),
    "skilltree": (scene_skilltree, (1280, 720)),
    "loot": (scene_loot, (1280, 720)),
    "openworld": (scene_openworld, (1280, 720)),
    "pixelmode": (scene_pixelmode, (1280, 720)),
    "village": (scene_village, (1280, 720)),
    "tower": (scene_tower, (1280, 720)),
    "colosseum": (scene_colosseum, (1280, 720)),
    "mounts": (scene_mounts, (1280, 720)),
    "fishing": (scene_fishing, (1280, 720)),
    "worldboss": (scene_worldboss, (1280, 720)),
    "siege": (scene_siege, (1280, 720)),
    "whimsydale": (scene_whimsydale, (1280, 720)),
    "kingsmarch": (scene_kingsmarch, (1280, 720)),
    "worldmap": (scene_worldmap, (1280, 720)),
    "story": (scene_story, (1280, 720)),
    "diorama_tavern": (scene_diorama_tavern, None),
    "diorama_library": (scene_diorama_library, None),
    "arcade_othello": (scene_arcade_othello, None),
    "arcade_slot": (scene_arcade_slot, None),
    "arcade_lastwar": (scene_arcade_lastwar, None),
    "arcade_slime": (scene_arcade_slime, None),
}


def save_webp(png_path: str, out_key: str, lang: str, size: tuple[int, int]):
    im = Image.open(png_path).convert("RGB").resize(size, Image.LANCZOS)
    out = os.path.join(OUT_WEBP, f"{out_key}_{lang}.webp")
    im.save(out, "WEBP", quality=84, method=6)
    print(f"  [WEBP] {out} ({os.path.getsize(out)//1024} KB)")


def build_collages(lang: str):
    # 2x2 Arcade collage
    arcade_parts = ["arcade_othello", "arcade_slot", "arcade_lastwar", "arcade_slime"]
    if all(os.path.exists(f"{OUT_PNG}/{p}_{lang}.png") for p in arcade_parts):
        W, H, G = 1920, 1080, 6
        canvas = Image.new("RGB", (W, H), (35, 30, 25))
        cw, ch = (W - G) // 2, (H - G) // 2
        for i, p in enumerate(arcade_parts):
            im = Image.open(f"{OUT_PNG}/{p}_{lang}.png").convert("RGB").resize((cw, ch), Image.LANCZOS)
            canvas.paste(im, ((i % 2) * (cw + G), (i // 2) * (ch + G)))
        out = os.path.join(OUT_WEBP, f"arcade_{lang}.webp")
        canvas.resize((1280, 720), Image.LANCZOS).save(out, "WEBP", quality=84, method=6)
        print(f"  [COLLAGE] {out} ({os.path.getsize(out)//1024} KB)")

    # Side-by-side 2K Dioramas (Tavern + Grand Library) — crop upper-middle room cleanly above bottom HUD
    diorama_parts = ["diorama_tavern", "diorama_library"]
    if all(os.path.exists(f"{OUT_PNG}/{p}_{lang}.png") for p in diorama_parts):
        W, H, G = 1920, 1080, 6
        canvas = Image.new("RGB", (W, H), (22, 18, 16))
        cw = (W - G) // 2
        for i, p in enumerate(diorama_parts):
            im = Image.open(f"{OUT_PNG}/{p}_{lang}.png").convert("RGB")
            iw, ih = im.size
            # Exclude bottom 16% HUD & top 10% HUD so clean isometric diorama room fills each half
            top = int(ih * 0.08)
            bottom = int(ih * 0.84)
            crop_h = bottom - top
            crop_w = int(crop_h * (cw / H))
            cx = int(iw * (0.43 if i == 0 else 0.56))
            left = max(0, min(iw - crop_w, cx - crop_w // 2))
            crop = im.crop((left, top, left + crop_w, bottom)).resize((cw, H), Image.LANCZOS)
            canvas.paste(crop, (i * (cw + G), 0))
        out = os.path.join(OUT_WEBP, f"diorama_{lang}.webp")
        canvas.resize((1280, 720), Image.LANCZOS).save(out, "WEBP", quality=84, method=6)
        print(f"  [COLLAGE] {out} ({os.path.getsize(out)//1024} KB)")


async def run_all(lang: str, names: list[str], export: bool = False):
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            args=["--autoplay-policy=no-user-gesture-required", "--mute-audio"]
        )
        for name in names:
            fn, webp_size = SCENES[name]
            graphics = "pixel" if name == "pixelmode" else "original"
            ctx = await browser.new_context(
                viewport={"width": 1280, "height": 720},
                device_scale_factor=2,
                locale="ko-KR" if lang == "ko" else "en-US",
            )
            await ctx.add_init_script(
                f"({INIT_SCRIPT})({json.dumps({'lang': lang, 'graphics': graphics})})"
            )
            pg = await ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:180]))
            print(f"[CAPTURE] {name} ({lang}) ...")
            try:
                await fn(pg, lang)
                png_path = f"{OUT_PNG}/{name}_{lang}.png"
                await pg.screenshot(path=png_path)
                print(f"  saved {png_path} | pageerrors={len(errs)}")
                if errs:
                    print("   errs:", errs[:2])
                if export and webp_size:
                    save_webp(png_path, name, lang, webp_size)
            except Exception as e:
                print(f"  FAILED {name}: {e}")
            finally:
                await ctx.close()
        await browser.close()
    if export:
        build_collages(lang)


if __name__ == "__main__":
    lang = sys.argv[1]
    args = sys.argv[2:]
    export = False
    if "--export" in args:
        export = True
        args.remove("--export")
    names = args or list(SCENES.keys())
    asyncio.run(run_all(lang, names, export=export))

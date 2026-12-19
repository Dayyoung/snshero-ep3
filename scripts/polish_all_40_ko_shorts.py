#!/usr/bin/env python3
"""
1. Deletes duplicate KO_SHORTS EP12 (`OH2ttrOynHo`, keeping `P1Y0kCGZzpE`).
2. Polishes all 12 recently published/draft KO_SHORTS (`14, 15, 18, 20, 23, 24, 28, 32, 33, 35, 37, 38`):
   - Ensures bilingual Title & 12-language Description (matching `PLVch67W9z4TA`)
   - Ensures 1st Cover Thumbnail (`public/webtoon-assets/episode_XX/scene_00.webp`)
   - Ensures playlist `PLBmhdute5Irg` is selected
   - Ensures visibility is `PUBLIC` (whether Draft or Private)
3. Sorts `PLBmhdute5Irg` into exact `01화 -> 40화` order (`맨 아래로 이동`).
4. Verifies all 4 playlists (160/160 videos) via YouTube Data API v3.
"""

import asyncio
import json
import re
import shutil
import urllib.request
from pathlib import Path
from PIL import Image
from playwright.async_api import async_playwright

PROJECT_ROOT = Path("/Users/dayyoung/project/snshero")
THUMB_DIR = Path("/tmp/webtoon_cover_thumbs")
TMP_CHROME_DIR = Path("/tmp/yt_studio_chrome_profile6")
PROFILE_DIR_NAME = "Profile 6"
API_KEY = "AIzaSyBa9TidLv_iwMyB-9VSrVGWEVUr0WyjiQU"
CHANNEL_ID = "UCA6QmKiPstbiyBUHtnSMxyA"
KO_FULL_PL = "PLVch67W9z4TA"
KO_SHORTS_PL = "PLBmhdute5Irg"
KO_SHORTS_PL_TITLE = "눈히어로.com - 카단의 여정 | 공식 웹툰 쇼츠 (한국어 · 전 40화)"

TARGET_12 = [
    (14, "rTqhOeRfQyc"),
    (15, "6qkq7g0H7Vo"),
    (18, "gv8P4aGQrfs"),
    (20, "ocks9orBnD4"),
    (23, "6Mll0i1h20M"),
    (24, "hvfQVH0ze6Y"),
    (28, "6mZOBTj1abs"),
    (32, "ErLZqhEUaU4"),
    (33, "f8Yn25C7zUQ"),
    (35, "1a6GYGt5mc0"),
    (37, "4Fzp4pqKl9o"),
    (38, "Lf2ZI9KrhHY"),
]


def ensure_chrome_profile():
    src_root = Path("/Users/dayyoung/Library/Application Support/Google/Chrome")
    if not TMP_CHROME_DIR.exists() or not (TMP_CHROME_DIR / PROFILE_DIR_NAME).exists():
        TMP_CHROME_DIR.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src_root / "Local State", TMP_CHROME_DIR / "Local State")
        shutil.copytree(
            src_root / PROFILE_DIR_NAME,
            TMP_CHROME_DIR / PROFILE_DIR_NAME,
            symlinks=True,
            ignore=shutil.ignore_patterns(
                "Cache*", "Code Cache*", "GPUCache*", "Service Worker*", "Singleton*", "Sessions*"
            ),
        )
    for sf in TMP_CHROME_DIR.glob("Singleton*"):
        sf.unlink(missing_ok=True)


def ensure_cover_thumbnails():
    THUMB_DIR.mkdir(parents=True, exist_ok=True)
    for ep, _ in TARGET_12:
        src = PROJECT_ROOT / f"public/webtoon-assets/episode_{ep:02d}/scene_00.webp"
        dst = THUMB_DIR / f"ep_{ep:02d}_cover_thumb.jpg"
        if not dst.exists() or dst.stat().st_size < 10000:
            with Image.open(src) as im:
                im.convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS).save(dst, "JPEG", quality=92)


def fetch_episode_metadata_from_ko_full() -> dict[int, dict[str, str]]:
    url = f"https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId={KO_FULL_PL}&maxResults=50&key={API_KEY}"
    with urllib.request.urlopen(url, timeout=20) as r:
        data = json.loads(r.read().decode("utf-8"))
    meta: dict[int, dict[str, str]] = {}
    for it in data.get("items", []):
        sn = it["snippet"]
        title = sn.get("title", "")
        desc = sn.get("description", "")
        m_ep = re.search(r"웹툰\s*(\d+)화:\s*([^|]+)\|\s*SNSHero EP\d+:\s*(.+?)\s*\(KR Dub\)", title)
        if not m_ep:
            continue
        ep = int(m_ep.group(1))
        t_ko = m_ep.group(2).strip()
        t_en = m_ep.group(3).strip()
        m_ja = re.search(r"第\d+話:\s*([^\n]+)", desc)
        t_ja = m_ja.group(1).strip() if m_ja else f"第{ep}話"
        m_arc = re.search(r"^\((Act [^)]+)\)", desc, re.MULTILINE)
        arc_en = m_arc.group(1).strip() if m_arc else "SNSHero.com Official Dark Fantasy Saga"
        m_sen = re.search(r"🌐 \[ENGLISH\] Episode \d+: [^\n]+\n([^\n]+)", desc)
        s_en = m_sen.group(1).strip() if m_sen else ""
        m_sko = re.search(r"🇰🇷 \[한국어\] 제\d+화: [^\n]+\n([^\n]+)", desc)
        s_ko = m_sko.group(1).strip() if m_sko else ""
        meta[ep] = {
            "titleKo": t_ko, "titleEn": t_en, "titleJa": t_ja,
            "arcEn": arc_en, "synopsisEn": s_en, "synopsisKo": s_ko,
        }
    return meta


def build_shorts_metadata(ep: int, m: dict[str, str]) -> tuple[str, str]:
    t_en = m.get("titleEn", f"Episode {ep}")
    t_ko = m.get("titleKo", f"제{ep}화")
    t_ja = m.get("titleJa", f"第{ep}話")
    arc_en = m.get("arcEn", "SNSHero.com Official Dark Fantasy Saga")
    s_en = m.get("synopsisEn", "")
    s_ko = m.get("synopsisKo", "")
    cand = f"눈히어로 쇼츠 {ep:02d}화: {t_ko} | SNSHero EP{ep:02d}: {t_en} #Shorts"
    if len(cand) > 100:
        cand = f"눈히어로 쇼츠 {ep:02d}화: {t_ko} | SNSHero EP{ep:02d} #Shorts"
    yt_title = cand[:100]
    yt_desc = (
        f"⚔️ SNSHero.com (눈히어로.com) — Kadan's Journey | Episode {ep:02d}: {t_en} / 제{ep:02d}화: {t_ko} / 第{ep:02d}話: {t_ja}\n"
        f"({arc_en})\n"
        f"👉 Play Free Card RPG & Read Full Webtoon: https://snshero.com | https://snshero.com/#webtoon\n\n"
        f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
        f"🌐 [ENGLISH] Episode {ep:02d}: {t_en}\n"
        f"{s_en}\n"
        f"🎮 Play the 3x3 Tactical Card Battle RPG & 110 Mission Games free in your browser: https://snshero.com\n\n"
        f"🇰🇷 [한국어] 제{ep:02d}화: {t_ko}\n"
        f"{s_ko}\n"
        f"🎮 웹툰 원작 3x3 전략 카드배틀 RPG & 110종 미션 게임 무료 플레이: https://snshero.com (눈히어로.com)\n\n"
        f"🇯🇵 [日本語] 第{ep:02d}話: {t_ja}\n"
        f"🎮 ウェブトゥーン原作の3x3戦略カードバトルRPGをブラウザで無料プレイ: https://snshero.com\n\n"
        f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
        f"🌍 [12-LANGUAGE GLOBAL OFFICIAL GUIDE]\n"
        f"• 🇨🇳 [简体中文] 《SNSHero：卡丹的旅程》第{ep:02d}话 — 立即免费畅玩暗黑奇幻3x3卡牌对战网页游戏与全40话有声漫画：https://snshero.com\n"
        f"• 🇹🇼 [繁體中文] 《SNSHero：卡丹的旅程》第{ep:02d}话 — 立即免費暢玩暗黑奇幻3x3卡牌對戰網頁遊戲與全40話有声漫畫：https://snshero.com\n"
        f"• 🇩🇪 [Deutsch] SNSHero: Kadans Reise (Folge {ep:02d}) — Spiele das kostenlose Dark-Fantasy 3x3-Karten-RPG im Browser: https://snshero.com\n"
        f"• 🇪🇸 [Español] SNSHero: El Viaje de Kadan (Episodio {ep:02d}) — Juega gratis al RPG de cartas táctico 3x3 y lee el webtoon: https://snshero.com\n"
        f"• 🇫🇷 [Français] SNSHero : Le Voyage de Kadan (Épisode {ep:02d}) — Jouez gratuitement au RPG de cartes tactique 3x3 sur navigateur : https://snshero.com\n"
        f"• 🇮🇩 [Bahasa Indonesia] SNSHero: Perjalanan Kadan (Episode {ep:02d}) — Mainkan game kartu RPG taktis 3x3 & baca webtoon gratis: https://snshero.com\n"
        f"• 🇷🇺 [Русский] SNSHero: Путешествие Кадана (Эпизод {ep:02d}) — Играйте бесплатно в тактическую карточную RPG 3x3 в браузере: https://snshero.com\n"
        f"• 🇹🇭 [ภาษาไทย] SNSHero: การเดินทางของคาดัน (ตอนที่ {ep:02d}) — เล่นเกมการ์ดแบทเทิล RPG 3x3 และอ่านเว็บตูนฟรี: https://snshero.com\n"
        f"• 🇻🇳 [Tiếng Việt] SNSHero: Hành Trình Của Kadan (Tập {ep:02d}) — Chơi miễn phí game thẻ bài chiến thuật 3x3 và đọc webtoon: https://snshero.com\n\n"
        f"#Shorts #SNSHero #눈히어로 #Webtoon #웹툰 #DarkFantasy #CardBattleGame #RPG"
    )
    return yt_title, yt_desc


async def delete_duplicate_ep12(page):
    url = f"https://studio.youtube.com/video/OH2ttrOynHo/edit"
    await page.goto(url, wait_until="domcontentloaded", timeout=45000)
    await asyncio.sleep(3.5)
    more_btn = page.locator("ytcp-button#overflow-menu-button, #overflow-menu-button").first
    if await more_btn.count() > 0 and await more_btn.is_visible():
        await more_btn.click(force=True)
        await asyncio.sleep(1.0)
        del_opt = page.locator('tp-yt-paper-item:has-text("완전삭제"), tp-yt-paper-item:has-text("완전히 삭제"), tp-yt-paper-item:has-text("삭제"), tp-yt-paper-item:has-text("Delete forever")').first
        if await del_opt.count() > 0 and await del_opt.is_visible():
            await del_opt.click(force=True)
            await asyncio.sleep(1.5)
            chk = page.locator("ytcp-confirmation-dialog ytcp-checkbox-lit#confirm-checkbox, ytcp-confirmation-dialog #confirm-checkbox").first
            if await chk.count() > 0:
                await chk.click(force=True)
                await asyncio.sleep(0.5)
            btn = page.locator("ytcp-confirmation-dialog ytcp-button#confirm-button").first
            if await btn.count() > 0:
                await btn.click(force=True)
                await asyncio.sleep(4.0)
                print("🗑️ Deleted duplicate EP12 (OH2ttrOynHo)!", flush=True)


async def polish_one(sem: asyncio.Semaphore, ctx, ep: int, video_id: str, meta: dict[str, str]):
    async with sem:
        page = await ctx.new_page()
        yt_title, yt_desc = build_shorts_metadata(ep, meta)
        thumb_path = str(THUMB_DIR / f"ep_{ep:02d}_cover_thumb.jpg")
        try:
            await page.goto(f"https://studio.youtube.com/video/{video_id}/edit", wait_until="domcontentloaded", timeout=45000)
            title_box = page.locator("#title-textarea #textbox").first
            await title_box.wait_for(state="visible", timeout=25000)
            await asyncio.sleep(2.0)

            # 1. Title
            await title_box.click(force=True)
            await page.keyboard.press("Meta+A")
            await page.keyboard.press("Backspace")
            await title_box.fill(yt_title)
            await page.keyboard.press("Escape")
            await asyncio.sleep(0.3)

            # 2. Description
            desc_box = page.locator("#description-textarea #textbox").first
            if await desc_box.count() > 0:
                await desc_box.click(force=True)
                await page.keyboard.press("Meta+A")
                await page.keyboard.press("Backspace")
                await desc_box.fill(yt_desc)
                await page.keyboard.press("Escape")
                await asyncio.sleep(0.3)

            # 3. Thumbnail
            fi = page.locator("input#file-loader").first
            if await fi.count() > 0:
                await fi.set_input_files(thumb_path)
                await asyncio.sleep(1.2)

            # 4. Playlist
            pl_trigger = page.locator("ytcp-video-metadata-playlists ytcp-text-dropdown-trigger, ytcp-video-metadata-playlists").first
            if await pl_trigger.count() > 0:
                await pl_trigger.scroll_into_view_if_needed()
                await pl_trigger.click(force=True)
                await asyncio.sleep(1.5)
                lbl = page.locator(f'ytcp-playlist-dialog label:has-text("{KO_SHORTS_PL_TITLE}")').first
                if await lbl.count() > 0:
                    chk = lbl.locator("ytcp-checkbox-lit, tp-yt-paper-checkbox").first
                    is_chk = False
                    if await chk.count() > 0:
                        is_chk = (await chk.get_attribute("aria-checked") == "true") or (await chk.get_attribute("checked") is not None)
                    if not is_chk:
                        await lbl.click(force=True)
                        await asyncio.sleep(0.4)
                done_pl = page.locator("ytcp-playlist-dialog ytcp-button.done-button").first
                if await done_pl.count() > 0 and await done_pl.is_visible():
                    await done_pl.click(force=True)
                    await asyncio.sleep(0.8)

            # 5. Visibility (if Private -> Public via right-panel dropdown)
            vis_trigger = page.locator("ytcp-video-metadata-visibility ytcp-text-dropdown-trigger, ytcp-video-metadata-visibility-select ytcp-text-dropdown-trigger").first
            if await vis_trigger.count() > 0 and await vis_trigger.is_visible():
                vis_txt = (await vis_trigger.inner_text()).strip()
                if "공개" not in vis_txt or "비공개" in vis_txt:
                    await vis_trigger.click(force=True)
                    await asyncio.sleep(1.2)
                    pub_radio = page.locator('tp-yt-paper-radio-button[name="PUBLIC"]').first
                    if await pub_radio.count() > 0:
                        await pub_radio.click(force=True)
                        await asyncio.sleep(0.5)
                    vis_done = page.locator("ytcp-video-visibility-edit-popup ytcp-button#save-button, ytcp-video-visibility-edit-popup ytcp-button:has-text('완료'), ytcp-video-visibility-edit-popup ytcp-button:has-text('저장')").first
                    if await vis_done.count() > 0 and await vis_done.is_visible():
                        await vis_done.click(force=True)
                        await asyncio.sleep(0.8)

            # 6. Save
            save_btn = page.locator("ytcp-button#save").first
            for _ in range(15):
                if await save_btn.get_attribute("disabled") is None and await save_btn.get_attribute("aria-disabled") != "true":
                    await save_btn.click(force=True)
                    break
                await asyncio.sleep(0.5)
            for _ in range(25):
                await asyncio.sleep(0.5)
                if await save_btn.get_attribute("disabled") is not None or await save_btn.get_attribute("aria-disabled") == "true":
                    break

            print(f"✅ Polished [KO_SHORTS EP{ep:02d}] -> https://youtu.be/{video_id}", flush=True)
        except Exception as e:
            print(f"⚠️ Error polishing [KO_SHORTS EP{ep:02d}] ({video_id}): {e}", flush=True)
        finally:
            await page.close()


async def sort_ko_shorts_playlist(page):
    url = f"https://www.youtube.com/playlist?list={KO_SHORTS_PL}"
    print(f"[ko_shorts] Sorting {url} in exact 01..40 order...", flush=True)
    await page.goto(url, wait_until="domcontentloaded", timeout=45000)
    await page.locator("ytm-shorts-lockup-view-model").first.wait_for(state="visible", timeout=25000)
    await asyncio.sleep(2.5)
    total = await page.locator("ytm-shorts-lockup-view-model").count()
    for ep in range(1, total + 1):
        pat = f"{ep:02d}화:"
        row = page.locator(f'ytm-shorts-lockup-view-model:has-text("{pat}")').first
        if await row.count() == 0:
            continue
        await row.scroll_into_view_if_needed()
        await asyncio.sleep(0.15)
        await row.locator("button").first.click(force=True)
        await asyncio.sleep(0.55)
        mv = page.locator('tp-yt-iron-dropdown yt-list-item-view-model:has-text("맨 아래로 이동")').first
        await mv.wait_for(state="visible", timeout=5000)
        await mv.click(force=True)
        await asyncio.sleep(0.95)
        if ep % 10 == 0 or ep == total:
            print(f"[ko_shorts] Moved EP01..EP{ep:02d} to bottom.", flush=True)


async def main():
    ensure_cover_thumbnails()
    ensure_chrome_profile()
    ep_meta = fetch_episode_metadata_from_ko_full()

    async with async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(
            user_data_dir=str(TMP_CHROME_DIR),
            channel="chrome",
            headless=True,
            user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36",
            ignore_default_args=["--use-mock-keychain", "--password-store=basic"],
            args=[f"--profile-directory={PROFILE_DIR_NAME}", "--disable-blink-features=AutomationControlled"],
            viewport={"width": 1440, "height": 900},
        )
        init_page = ctx.pages[0] if ctx.pages else await ctx.new_page()
        await init_page.goto(f"https://studio.youtube.com/channel/{CHANNEL_ID}", wait_until="domcontentloaded", timeout=45000)
        await asyncio.sleep(3.5)
        skip_btn = init_page.locator('a:has-text("YOUTUBE 스튜디오로 건너뛰기"), a:has-text("Skip to YouTube Studio"), :text("YOUTUBE 스튜디오로 건너뛰기")').first
        if await skip_btn.count() > 0 and await skip_btn.is_visible():
            await skip_btn.click(force=True)
            await asyncio.sleep(3.0)

        await delete_duplicate_ep12(init_page)

        sem = asyncio.Semaphore(4)
        await asyncio.gather(*(polish_one(sem, ctx, ep, vid, ep_meta.get(ep, {})) for ep, vid in TARGET_12))

        await sort_ko_shorts_playlist(init_page)
        await ctx.close()

    print("\n=== FINAL VERIFICATION VIA YOUTUBE API v3 ===")
    for name, pid in [
        ("en_full", "PLFvV2raCoFww"),
        ("en_shorts", "PLR3ZkIX_CTNA"),
        ("ko_full", "PLVch67W9z4TA"),
        ("ko_shorts", "PLBmhdute5Irg"),
    ]:
        u = f"https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId={pid}&maxResults=50&key={API_KEY}"
        with urllib.request.urlopen(u, timeout=20) as r:
            d = json.loads(r.read().decode("utf-8"))
        items = d.get("items", [])
        eps = []
        for it in items:
            m = re.search(r"(?:EP|웹툰 |쇼츠 )(\d+)", it["snippet"]["title"])
            eps.append(int(m.group(1)) if m else -1)
        print(f"  • {name} ({pid}): count={len(items)}/40 | exact_1_to_40_order={eps == list(range(1, 41))}")


if __name__ == "__main__":
    asyncio.run(main())

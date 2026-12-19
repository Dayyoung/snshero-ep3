#!/usr/bin/env python3
"""
Uploads the remaining Korean Shorts (EP12..40, 29 videos) from ~/Downloads/웹툰슬라이드쇼_동영상/shorts_ko/
to `@snshero` (`UCA6QmKiPstbiyBUHtnSMxyA`), assigns each to `PLBmhdute5Irg`,
applies `public/webtoon-assets/episode_XX/scene_00.webp` cover thumbnails,
and saves bilingual titles + 12-language descriptions matching `PLVch67W9z4TA`.
"""

import json
import re
import shutil
import time
import urllib.request
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

PROJECT_ROOT = Path("/Users/dayyoung/project/snshero")
SHORTS_KO_DIR = Path("/Users/dayyoung/Downloads/웹툰슬라이드쇼_동영상/shorts_ko")
THUMB_DIR = Path("/tmp/webtoon_cover_thumbs")
TMP_CHROME_DIR = Path("/tmp/yt_studio_chrome_profile6")
PROFILE_DIR_NAME = "Profile 6"

YOUTUBE_API_KEY = "AIzaSyBa9TidLv_iwMyB-9VSrVGWEVUr0WyjiQU"
CHANNEL_ID = "UCA6QmKiPstbiyBUHtnSMxyA"
KO_FULL_PL = "PLVch67W9z4TA"
KO_SHORTS_PL = "PLBmhdute5Irg"
KO_SHORTS_PL_TITLE = "눈히어로.com - 카단의 여정 | 공식 웹툰 쇼츠 (한국어 · 전 40화)"


def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def ensure_chrome_profile() -> None:
    src_root = Path("/Users/dayyoung/Library/Application Support/Google/Chrome")
    if not TMP_CHROME_DIR.exists() or not (TMP_CHROME_DIR / PROFILE_DIR_NAME).exists():
        log(f"Copying Chrome {PROFILE_DIR_NAME} to {TMP_CHROME_DIR} ...")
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


def ensure_cover_thumbnails() -> None:
    THUMB_DIR.mkdir(parents=True, exist_ok=True)
    for ep in range(1, 41):
        src = PROJECT_ROOT / f"public/webtoon-assets/episode_{ep:02d}/scene_00.webp"
        dst = THUMB_DIR / f"ep_{ep:02d}_cover_thumb.jpg"
        if not dst.exists() or dst.stat().st_size < 10000:
            with Image.open(src) as im:
                im.convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS).save(dst, "JPEG", quality=92)


def fetch_ko_shorts_existing_eps() -> set[int]:
    url = f"https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId={KO_SHORTS_PL}&maxResults=50&key={YOUTUBE_API_KEY}"
    with urllib.request.urlopen(url, timeout=20) as r:
        data = json.loads(r.read().decode("utf-8"))
    eps = set()
    for it in data.get("items", []):
        m = re.search(r"쇼츠\s*(\d+)화", it["snippet"]["title"])
        if m:
            eps.add(int(m.group(1)))
    return eps


def fetch_episode_metadata_from_ko_full() -> dict[int, dict[str, str]]:
    url = f"https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId={KO_FULL_PL}&maxResults=50&key={YOUTUBE_API_KEY}"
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
            "titleKo": t_ko,
            "titleEn": t_en,
            "titleJa": t_ja,
            "arcEn": arc_en,
            "synopsisEn": s_en,
            "synopsisKo": s_ko,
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
        f"• 🇹🇼 [繁體中文] 《SNSHero：卡丹的旅程》第{ep:02d}話 — 立即免費暢玩暗黑奇幻3x3卡牌對戰網頁遊戲與全40話有声漫畫：https://snshero.com\n"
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


def bypass_studio_interstitials(page) -> None:
    try:
        skip_btn = page.locator(
            'a:has-text("YOUTUBE 스튜디오로 건너뛰기"), '
            'a:has-text("Skip to YouTube Studio"), '
            ':text("YOUTUBE 스튜디오로 건너뛰기")'
        ).first
        if skip_btn.count() > 0 and skip_btn.is_visible():
            skip_btn.click(force=True)
            time.sleep(3.5)
    except Exception:
        pass


def upload_one_short(page, ep: int, mp4_path: Path, yt_title: str, yt_desc: str) -> tuple[bool, bool]:
    upload_url = f"https://studio.youtube.com/channel/{CHANNEL_ID}/content?d=ud"
    log(f"--- Uploading [KO_SHORTS EP{ep:02d}/40]: {mp4_path.name} ---")
    page.goto(upload_url, wait_until="domcontentloaded", timeout=45000)
    time.sleep(3.5)
    bypass_studio_interstitials(page)

    file_input = page.locator("input[type=file]").first
    if file_input.count() == 0:
        create_btn = page.locator("ytcp-button#create-icon, #create-icon").first
        if create_btn.count() > 0:
            create_btn.click(force=True)
            time.sleep(1.5)
            page.locator("tp-yt-paper-item#text-item-0").first.click(force=True)
            time.sleep(2.0)

    page.locator("input[type=file]").first.set_input_files(str(mp4_path))

    dialog = page.locator("ytcp-uploads-dialog")
    video_id = None
    limit_hit = False
    for _ in range(45):
        time.sleep(1.0)
        body_txt = dialog.inner_text() if dialog.count() > 0 else page.inner_text("body")
        if "일일 업로드 한도" in body_txt or "Daily upload limit" in body_txt:
            log(f"[KO_SHORTS EP{ep:02d}] Daily upload limit reached!")
            limit_hit = True
            break
        links = dialog.locator("a[href*='youtu.be'], a[href*='youtube.com/shorts/']")
        if links.count() > 0:
            href = links.first.get_attribute("href") or ""
            if "youtu.be/" in href:
                video_id = href.split("youtu.be/")[-1].split("?")[0].strip()
            elif "/shorts/" in href:
                video_id = href.split("/shorts/")[-1].split("?")[0].strip()
            if video_id:
                break

    if limit_hit:
        return False, True
    if not video_id:
        log(f"[KO_SHORTS EP{ep:02d}] Failed to detect video_id.")
        return False, False

    log(f"[KO_SHORTS EP{ep:02d}] Assigned Video ID: {video_id}")

    title_box = dialog.locator("#title-textarea #textbox").first
    title_box.wait_for(state="visible", timeout=15000)
    title_box.click(force=True)
    page.keyboard.press("Meta+A")
    page.keyboard.press("Backspace")
    title_box.fill(yt_title)
    time.sleep(0.3)

    desc_box = dialog.locator("#description-textarea #textbox").first
    if desc_box.count() > 0:
        desc_box.click(force=True)
        page.keyboard.press("Meta+A")
        page.keyboard.press("Backspace")
        desc_box.fill(yt_desc)
        time.sleep(0.3)

    thumb_path = THUMB_DIR / f"ep_{ep:02d}_cover_thumb.jpg"
    if thumb_path.exists():
        thumb_in = dialog.locator("input#file-loader").first
        if thumb_in.count() > 0:
            thumb_in.set_input_files(str(thumb_path))
            time.sleep(1.0)

    # Set NOT_MFK first (before opening playlist dialog) so it's never blocked by an open dialog
    not_mfk = dialog.locator('tp-yt-paper-radio-button[name="VIDEO_MADE_FOR_KIDS_NOT_MFK"]').first
    not_mfk.scroll_into_view_if_needed()
    not_mfk.click(force=True)
    time.sleep(0.4)
    if not_mfk.get_attribute("aria-checked") != "true":
        not_mfk.click(force=True)
        time.sleep(0.4)

    # Select Korean Shorts playlist
    pl_trigger = dialog.locator("ytcp-video-metadata-playlists ytcp-text-dropdown-trigger, ytcp-video-metadata-playlists").first
    if pl_trigger.count() > 0:
        pl_trigger.scroll_into_view_if_needed()
        pl_trigger.click(force=True)
        time.sleep(1.5)
        lbl = page.locator(f'ytcp-playlist-dialog label:has-text("{KO_SHORTS_PL_TITLE}")').first
        if lbl.count() > 0:
            chk = lbl.locator("ytcp-checkbox-lit, tp-yt-paper-checkbox").first
            is_chk = False
            if chk.count() > 0:
                is_chk = (chk.get_attribute("aria-checked") == "true") or (chk.get_attribute("checked") is not None)
            if not is_chk:
                lbl.click(force=True)
                time.sleep(0.5)
        done_pl = page.locator("ytcp-playlist-dialog ytcp-button.done-button").first
        if done_pl.count() > 0 and done_pl.is_visible():
            done_pl.click(force=True)
            time.sleep(1.0)
        for _ in range(10):
            if not page.locator("ytcp-playlist-dialog").is_visible():
                break
            if done_pl.count() > 0 and done_pl.is_visible():
                done_pl.click(force=True)
            time.sleep(0.5)

    for _ in range(10):
        if dialog.locator('tp-yt-paper-radio-button[name="PUBLIC"]').first.is_visible():
            break
        step3 = dialog.locator("#step-badge-3").first
        if step3.count() > 0 and step3.is_visible():
            step3.click(force=True)
            time.sleep(1.0)
            if dialog.locator('tp-yt-paper-radio-button[name="PUBLIC"]').first.is_visible():
                break
        nxt = dialog.locator("#next-button").first
        if nxt.count() > 0 and nxt.is_visible():
            for _w in range(15):
                if nxt.get_attribute("disabled") is None and nxt.get_attribute("aria-disabled") != "true":
                    break
                time.sleep(0.5)
            nxt.click(force=True)
            time.sleep(1.0)
        else:
            time.sleep(0.8)

    pub_radio = dialog.locator('tp-yt-paper-radio-button[name="PUBLIC"]').first
    pub_radio.wait_for(state="visible", timeout=15000)
    pub_radio.click()
    time.sleep(0.6)

    done_btn = dialog.locator("#done-button").first
    for _ in range(60):
        d1 = done_btn.get_attribute("disabled")
        d2 = done_btn.get_attribute("aria-disabled")
        if d1 is None and d2 != "true":
            break
        time.sleep(0.5)
    done_btn.click(force=True)
    log(f"✅ [KO_SHORTS EP{ep:02d}/40] PUBLISHED -> https://youtu.be/{video_id}")
    time.sleep(3.0)
    return True, False


def main() -> None:
    ensure_cover_thumbnails()
    ensure_chrome_profile()
    existing_eps = fetch_ko_shorts_existing_eps()
    ep_meta = fetch_episode_metadata_from_ko_full()
    todo_eps = [ep for ep in range(1, 41) if ep not in existing_eps]
    log(f"Existing KO_SHORTS: {sorted(existing_eps)} | Remaining to upload: {len(todo_eps)} ({todo_eps})")

    if not todo_eps:
        log("🎉 All 40 Korean Shorts are already uploaded!")
        return

    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(
            user_data_dir=str(TMP_CHROME_DIR),
            channel="chrome",
            headless=True,
            user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36",
            ignore_default_args=["--use-mock-keychain", "--password-store=basic"],
            args=[f"--profile-directory={PROFILE_DIR_NAME}", "--disable-blink-features=AutomationControlled"],
            viewport={"width": 1440, "height": 900},
        )
        page = ctx.pages[0] if ctx.pages else ctx.new_page()

        uploaded_cnt = 0
        for ep in todo_eps:
            matches = sorted(SHORTS_KO_DIR.glob(f"{ep:02d}화 *.mp4"))
            if not matches:
                log(f"[KO_SHORTS EP{ep:02d}] MP4 not found in {SHORTS_KO_DIR}")
                continue
            yt_title, yt_desc = build_shorts_metadata(ep, ep_meta.get(ep, {}))
            for attempt in range(2):
                try:
                    ok, limit_hit = upload_one_short(page, ep, matches[0], yt_title, yt_desc)
                    if limit_hit or ok:
                        break
                except Exception as e:
                    log(f"[KO_SHORTS EP{ep:02d}] Attempt {attempt+1} error: {e}")
                    ok, limit_hit = False, False
                    time.sleep(2.5)
            if limit_hit:
                break
            if ok:
                uploaded_cnt += 1

        ctx.close()

    log(f"Finished run: uploaded {uploaded_cnt}/{len(todo_eps)} remaining Korean Shorts.")


if __name__ == "__main__":
    main()

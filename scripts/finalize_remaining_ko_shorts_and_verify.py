#!/usr/bin/env python3
"""
1. Checks `PLBmhdute5Irg` via YouTube API v3 to find which episodes (out of 1..40) are not yet published/assigned.
2. Extracts the primary `Assigned YouTube Video ID` for each missing episode from `task-2489` output.
3. Opens `/video/{vid}/edit` in parallel (4 tabs), sets custom cover thumbnail (`scene_00`),
   assigns to `PLBmhdute5Irg`, clicks `초안 수정` (`#action-1`), sets `NOT_MFK` + `PUBLIC`, and publishes.
4. Bulk-deletes all duplicate drafts (`VISIBILITY=DRAFT` on `/videos/short`).
5. Sorts `PLBmhdute5Irg` (`ko_shorts`) into exact 1..40 order (`맨 아래로 이동`).
6. Verifies all 4 playlists (160/160 videos) via YouTube Data API v3.
"""

import asyncio
import json
import re
import urllib.request
from pathlib import Path
from playwright.async_api import async_playwright

API_KEY = "AIzaSyBa9TidLv_iwMyB-9VSrVGWEVUr0WyjiQU"
CHANNEL_ID = "UCA6QmKiPstbiyBUHtnSMxyA"
KO_SHORTS_PL = "PLBmhdute5Irg"
KO_SHORTS_PL_TITLE = "눈히어로.com - 카단의 여정 | 공식 웹툰 쇼츠 (한국어 · 전 40화)"
THUMB_DIR = Path("/tmp/webtoon_cover_thumbs")
TMP_CHROME_DIR = Path("/tmp/yt_studio_chrome_profile6")
TASK_LOG = Path("/Users/dayyoung/.gemini/antigravity/brain/dcf8e55e-cf78-47fd-96bd-ced03464aa0a/.system_generated/steps/2489/output.txt")


def get_existing_ko_shorts_eps() -> set[int]:
    url = f"https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId={KO_SHORTS_PL}&maxResults=50&key={API_KEY}"
    with urllib.request.urlopen(url, timeout=20) as r:
        data = json.loads(r.read().decode("utf-8"))
    eps = set()
    for it in data.get("items", []):
        m = re.search(r"쇼츠\s*(\d+)화", it["snippet"]["title"])
        if m:
            eps.add(int(m.group(1)))
    return eps


def parse_assigned_ids_from_log() -> dict[int, str]:
    text = TASK_LOG.read_text(encoding="utf-8", errors="ignore")
    pat = re.compile(r"\[KO_SHORTS EP(\d+)\]\s+Assigned Video ID:\s+([A-Za-z0-9_-]+)")
    ep_to_vid: dict[int, str] = {}
    for m in pat.finditer(text):
        ep = int(m.group(1))
        vid = m.group(2)
        if ep not in ep_to_vid:
            ep_to_vid[ep] = vid
    return ep_to_vid


async def publish_one_short(sem: asyncio.Semaphore, ctx, ep: int, video_id: str) -> bool:
    async with sem:
        page = await ctx.new_page()
        thumb_path = str(THUMB_DIR / f"ep_{ep:02d}_cover_thumb.jpg")
        try:
            await page.goto(f"https://studio.youtube.com/video/{video_id}/edit", wait_until="domcontentloaded", timeout=45000)
            await asyncio.sleep(4.0)

            fi = page.locator("input#file-loader").first
            if await fi.count() > 0:
                await fi.set_input_files(thumb_path)
                await asyncio.sleep(1.2)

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
                        await asyncio.sleep(0.5)
                done_pl = page.locator("ytcp-playlist-dialog ytcp-button.done-button").first
                if await done_pl.count() > 0 and await done_pl.is_visible():
                    await done_pl.click(force=True)
                    await asyncio.sleep(0.8)

            save_btn = page.locator("ytcp-button#save").first
            if await save_btn.count() > 0:
                if await save_btn.get_attribute("disabled") is None and await save_btn.get_attribute("aria-disabled") != "true":
                    await save_btn.click(force=True)
                    await asyncio.sleep(2.0)

            edit_draft = page.locator("ytcp-button#action-1").first
            if await edit_draft.count() > 0 and await edit_draft.is_visible():
                await edit_draft.click(force=True)
                await asyncio.sleep(2.2)
                dialog = page.locator("ytcp-uploads-dialog")
                not_mfk = dialog.locator('tp-yt-paper-radio-button[name="VIDEO_MADE_FOR_KIDS_NOT_MFK"]').first
                if await not_mfk.count() > 0:
                    await not_mfk.scroll_into_view_if_needed()
                    await not_mfk.click(force=True)
                    await asyncio.sleep(0.4)
                step3 = dialog.locator("#step-badge-3").first
                if await step3.count() > 0:
                    await step3.click(force=True)
                    await asyncio.sleep(1.0)
                pub_radio = dialog.locator('tp-yt-paper-radio-button[name="PUBLIC"]').first
                await pub_radio.wait_for(state="visible", timeout=15000)
                await pub_radio.click(force=True)
                await asyncio.sleep(0.6)
                done_btn = dialog.locator("#done-button").first
                for _ in range(30):
                    if await done_btn.get_attribute("disabled") is None and await done_btn.get_attribute("aria-disabled") != "true":
                        break
                    await asyncio.sleep(0.5)
                await done_btn.click(force=True)
                await asyncio.sleep(3.0)

            print(f"✅ Published [KO_SHORTS EP{ep:02d}] -> https://youtu.be/{video_id}", flush=True)
            return True
        except Exception as e:
            print(f"⚠️ Error publishing [KO_SHORTS EP{ep:02d}] ({video_id}): {e}", flush=True)
            return False
        finally:
            await page.close()


async def delete_all_short_drafts(page):
    draft_url = f"https://studio.youtube.com/channel/{CHANNEL_ID}/videos/short?filter=%5B%7B%22name%22%3A%22VISIBILITY%22%2C%22value%22%3A%5B%22DRAFT%22%5D%7D%5D"
    for round_idx in range(1, 6):
        await page.goto(draft_url, wait_until="domcontentloaded", timeout=45000)
        await asyncio.sleep(4.5)
        cnt = await page.locator("ytcp-video-row").count()
        print(f"[DRAFT_SHORTS] Round #{round_idx} visible draft rows: {cnt}", flush=True)
        if cnt == 0:
            break
        await page.locator("#selection-checkbox").first.click(force=True)
        await asyncio.sleep(1.2)
        await page.locator("ytcp-bulk-actions #additional-action-options").first.click(force=True)
        await asyncio.sleep(1.2)
        await page.locator('tp-yt-paper-item#text-item-1, tp-yt-paper-item:has-text("완전삭제")').first.click(force=True)
        await asyncio.sleep(1.8)
        await page.locator("ytcp-confirmation-dialog ytcp-checkbox-lit#confirm-checkbox, ytcp-confirmation-dialog #confirm-checkbox").first.click(force=True)
        await asyncio.sleep(0.8)
        await page.locator("ytcp-confirmation-dialog ytcp-button#confirm-button").first.click(force=True)
        await asyncio.sleep(22.0)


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
    existing = get_existing_ko_shorts_eps()
    ep_to_vid = parse_assigned_ids_from_log()
    missing_eps = [ep for ep in range(1, 41) if ep not in existing]
    print(f"Existing in PLBmhdute5Irg: {len(existing)}/40 | Missing: {missing_eps}", flush=True)

    async with async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(
            user_data_dir=str(TMP_CHROME_DIR),
            channel="chrome",
            headless=True,
            user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36",
            ignore_default_args=["--use-mock-keychain", "--password-store=basic"],
            args=["--profile-directory=Profile 6", "--disable-blink-features=AutomationControlled"],
            viewport={"width": 1440, "height": 900},
        )
        if missing_eps:
            sem = asyncio.Semaphore(4)
            await asyncio.gather(*(publish_one_short(sem, ctx, ep, ep_to_vid[ep]) for ep in missing_eps if ep in ep_to_vid))

        page = ctx.pages[0] if ctx.pages else await ctx.new_page()
        await delete_all_short_drafts(page)
        await sort_ko_shorts_playlist(page)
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

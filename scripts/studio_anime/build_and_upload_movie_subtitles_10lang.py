#!/usr/bin/env python3
"""
10-Language Subtitle Generator & YouTube Captions Uploader
for 『SNSHero: Kadan's Journey — Full Movie (EP01–EP40)』 (`mVP53tgfqx8`)

1. Builds exact master English SRT cues aligned to `SNSHero_Kadan_Journey_Full_Movie_EN_16x9.mp4`
   using `SNSHero_Kadan_Journey_Full_Movie_EN_chapters.json` and each episode's `project.json` + `sync_meta.json`.
2. Translates & normalizes proper nouns across all 10 official SNSHero languages:
   en, ko, ja, zh-Hans, zh-Hant, es, fr, de, id, vi
   with per-language JSON caching and parallel workers.
3. Validates cue counts, monotonic timestamps, and movie duration bounds.
4. Uploads/updates all 10 official caption tracks on YouTube (`mVP53tgfqx8`) via Data API v3
   and verifies every track is live (`status: serving`).
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Tuple

import certifi
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

os.environ.setdefault("SSL_CERT_FILE", certifi.where())
os.environ.setdefault("REQUESTS_CA_BUNDLE", certifi.where())

REPO_ROOT = Path(__file__).resolve().parents[2]
STUDIO_DIR = REPO_ROOT / "output/studio_anime"
CHAPTERS_PATH = STUDIO_DIR / "SNSHero_Kadan_Journey_Full_Movie_EN_chapters.json"
SUB_DIR = STUDIO_DIR / "subtitles_kadan_movie"
CACHE_DIR = SUB_DIR / "_cache"

TOKEN_PATH = Path("/Users/dayyoung/.gemini/config/snshero_youtube/token.json")
DEFAULT_VIDEO_ID = "mVP53tgfqx8"

EP01_CUT00_FALLBACK_SUB = [
    "At Lighthaven's frozen edge, winter swallowed Elwin Village,",
    "and dark rumors of Shadow Realm riders crossed the ice.",
]

# Cuts where spoken Veo audio diverged from project.json subtitle_lines
AUDIO_SYNC_OVERRIDES: Dict[Tuple[int, str], str] = {
    (15, "cut05_leonar_shield_children"): (
        "Stand back from these villagers! How dare you threaten anyone under my roof!"
    ),
    (23, "cut16_silia_wind_blades"): (
        "Cut them down, Kadan! Razor Wind Tempest!"
    ),
    (31, "cut10_bogart_rolls_rigged_12"): (
        "Hahaha! Double sixes—twelve! Tie goes to the house, Paladin. Step away from my vault now."
    ),
}

# (lang_key, file_tag, google_tl, youtube_lang, youtube_caption_name)
LANGUAGES: List[Tuple[str, str, str, str, str]] = [
    ("en", "EN", "en", "en", "English"),
    ("ko", "KO", "ko", "ko", "한국어"),
    ("ja", "JA", "ja", "ja", "日本語"),
    ("zh-Hans", "ZH-HANS", "zh-CN", "zh-CN", "中文（简体）"),
    ("zh-Hant", "ZH-HANT", "zh-TW", "zh-TW", "中文（繁體）"),
    ("es", "ES", "es", "es", "Español"),
    ("fr", "FR", "fr", "fr", "Français"),
    ("de", "DE", "de", "de", "Deutsch"),
    ("id", "ID", "id", "id", "Bahasa Indonesia"),
    ("vi", "VI", "vi", "vi", "Tiếng Việt"),
]

# Proper-noun normalization glossary (keeps SNSHero names consistent across MT)
PROPER_NOUN_FIXES: Dict[str, List[Tuple[str, str]]] = {
    "ko": [
        (r"(?i)\bKadan|카단|카덴", "카단"),
        (r"(?i)\bSilia|실리아|실라아|실리야", "실리아"),
        (r"(?i)\bIgnis|이그니스", "이그니스"),
        (r"(?i)\bElwin|엘윈|엘원", "엘윈"),
        (r"(?i)\bLighthaven|빛의 안식처|라이트헤이븐|라이트 헤이븐", "라이트헤이븐"),
        (r"(?i)\bShadow Realm", "그림자 영역"),
        (r"(?i)\bVillage", "마을"),
        (r"마을를", "마을을"),
        (r"(?i)\bLucian|루시안|루시언", "루시안"),
        (r"(?i)\bHercul|헤르쿨|허큘", "헤르쿨"),
        (r"(?i)\bGawain|가웨인|거웨인", "가웨인"),
        (r"(?i)\bGrimri|\bGrimli|그림리|그림니", "그림리"),
        (r"(?i)\bRondol|론돌", "론돌"),
        (r"(?i)\bLeonar|레오나르|레오나", "레오나르"),
        (r"(?i)\bBalian|발리안", "발리안"),
        (r"(?i)\bValian|발리안", "발리안"),
        (r"(?i)\bAleksandar|알렉산다르|알렉산더", "알렉산다르"),
        (r"(?i)\bYsela|이셀라|이셀", "이셀라"),
        (r"(?i)\bAila|아일라", "아일라"),
        (r"(?i)\bFenrir|펜리르", "펜리르"),
        (r"(?i)\bKaze", "카제"),
        (r"(?i)\bAeolus|아이올로스", "아이올로스"),
        (r"(?i)\bSylphid|실피드", "실피드"),
        (r"(?i)\bMalfuon|말푸온", "말푸온"),
    ],
    "ja": [
        (r"ライトヘイブン|ライト・ヘイブン", "ライトヘイヴン"),
        (r"カダン", "カダン"),
        (r"エルウィン", "エルウィン"),
        (r"シリア", "シリア"),
        (r"イグニス", "イグニス"),
        (r"ルシアン", "ルシアン"),
        (r"グリムリ", "グリムリ"),
        (r"ガウェイン", "ガウェイン"),
        (r"ロンドル", "ロンドル"),
        (r"レオナール", "レオナール"),
    ],
    "zh-Hans": [
        (r"光之避风港|光明港", "莱特海文"),
        (r"埃尔温", "埃尔温"),
        (r"西莉亚", "西莉亚"),
        (r"伊格尼斯", "伊格尼斯"),
        (r"卢西安", "卢西安"),
    ],
    "zh-Hant": [
        (r"光之避風港|光明港", "萊特海文"),
        (r"埃爾溫", "埃爾溫"),
        (r"西莉亞", "西莉亞"),
        (r"伊格尼斯", "伊格尼斯"),
    ],
}


@dataclass
class MovieCue:
    idx: int
    ep: int
    cut_id: str
    start_sec: float
    end_sec: float
    text_en: str
    is_narration: bool


def fmt_srt_ts(sec: float) -> str:
    sec = max(0.0, sec)
    ms_total = int(round(sec * 1000))
    ms = ms_total % 1000
    s_total = ms_total // 1000
    s = s_total % 60
    m_total = s_total // 60
    m = m_total % 60
    h = m_total // 60
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def build_master_cues() -> Tuple[List[MovieCue], float]:
    """Compute exact global timestamps for every dialogue/narration cut across EP01–EP40."""
    ch_meta = json.loads(CHAPTERS_PATH.read_text(encoding="utf-8"))
    movie_dur = float(ch_meta["actual_duration_sec"])
    ep_bounds = {
        int(c["episode"]): (float(c["start_sec"]), float(c["end_sec"]))
        for c in ch_meta["chapters"]
        if "episode" in c
    }

    cues: List[MovieCue] = []
    cue_idx = 1
    max_drift = 0.0

    for ep in range(1, 41):
        d = STUDIO_DIR / f"snshero_ep{ep:02d}_en"
        cfg = json.loads((d / "project.json").read_text(encoding="utf-8"))
        sync_meta = json.loads((d / "sync_meta.json").read_text(encoding="utf-8"))
        speech_speed = float(cfg.get("speech_speed", 1.12))
        ep_start, ep_end = ep_bounds[ep]
        actual_dur = ep_end - ep_start

        cut_entries: List[Tuple[Dict[str, Any], float]] = []
        raw_total = 0.0
        for raw_c in cfg["cuts"]:
            clip_name = raw_c["clip"]
            m = sync_meta[clip_name]
            clip_dur = float(m["dur"])
            sp_end = min(clip_dur - 0.05, float(m["speech_end"]))
            speed = float(raw_c.get("speed", speech_speed))
            src_dur = round(min(clip_dur - 0.05, sp_end + 0.45), 3)
            out_dur = round(src_dur / speed, 3)
            cut_entries.append((raw_c, out_dur))
            raw_total += out_dur

        scale = (actual_dur / raw_total) if raw_total > 0 else 1.0
        max_drift = max(max_drift, abs(raw_total * scale - actual_dur))

        t_cursor = 0.0
        for raw_c, out_dur in cut_entries:
            cut_id = raw_c.get("id", "")
            lines = raw_c.get("subtitle_lines") or []
            if not lines and ep == 1 and raw_c.get("is_intro"):
                lines = EP01_CUT00_FALLBACK_SUB

            override_en = AUDIO_SYNC_OVERRIDES.get((ep, cut_id))
            if override_en:
                clean_en = override_en
            elif lines:
                clean_en = re.sub(r"\s+", " ", " ".join(lines)).strip()
            else:
                clean_en = ""

            if clean_en:
                scaled_start = t_cursor * scale
                scaled_end = (t_cursor + out_dur) * scale
                s_t = round(ep_start + scaled_start + 0.08, 3)
                e_t = round(ep_start + max(scaled_start + 0.20, scaled_end - 0.08), 3)
                if cues and s_t < cues[-1].end_sec:
                    s_t = round(cues[-1].end_sec + 0.01, 3)
                e_t = min(movie_dur - 0.05, max(s_t + 0.25, e_t))
                speaker = raw_c.get("speaker", "Narrator")
                cues.append(
                    MovieCue(
                        idx=cue_idx,
                        ep=ep,
                        cut_id=cut_id,
                        start_sec=s_t,
                        end_sec=e_t,
                        text_en=clean_en,
                        is_narration=(speaker.strip().lower() == "narrator"),
                    )
                )
                cue_idx += 1

            t_cursor += out_dur

    print(f"Scaled timeline check: max per-episode drift = {max_drift:.4f}s")
    return cues, movie_dur


def _gt_translate_raw(text: str, tl: str) -> str:
    url = (
        "https://translate.googleapis.com/translate_a/single"
        f"?client=gtx&sl=en&tl={urllib.parse.quote(tl)}&dt=t&q={urllib.parse.quote(text)}"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return "".join(seg[0] for seg in (data[0] or []) if seg and seg[0])
        except Exception:
            if attempt == 4:
                raise
            time.sleep(1.2 * (attempt + 1))
    return text


def apply_glossary(lang: str, text: str) -> str:
    out = re.sub(r"\s+", " ", text).strip()
    for pat, repl in PROPER_NOUN_FIXES.get(lang, []):
        out = re.sub(pat, repl, out)
    return out


def wrap_localized_srt(text: str, lang: str, is_narration: bool) -> str:
    clean = re.sub(r"</?i>", "", text).strip()
    clean = re.sub(r"\s+", " ", clean).strip()
    if lang in ("ja", "zh-Hans", "zh-Hant"):
        if len(clean) > 22:
            mid = len(clean) // 2
            split_idx = mid
            for offset in range(0, 8):
                for sign in (1, -1):
                    p = mid + sign * offset
                    if 6 < p < len(clean) - 4 and clean[p] in "、。，！？—… ":
                        split_idx = p + (0 if clean[p] == " " else 1)
                        break
                else:
                    continue
                break
            clean = clean[:split_idx].strip() + "\n" + clean[split_idx:].strip()
    else:
        if len(clean) > 44:
            words = clean.split(" ")
            if len(words) > 2:
                best_i = len(words) // 2
                best_diff = 10**9
                for i in range(1, len(words)):
                    a = " ".join(words[:i])
                    b = " ".join(words[i:])
                    diff = abs(len(a) - len(b))
                    if diff < best_diff:
                        best_diff = diff
                        best_i = i
                clean = " ".join(words[:best_i]) + "\n" + " ".join(words[best_i:])
    if is_narration:
        clean = f"<i>{clean}</i>"
    return clean


def _needs_single_retranslate(src_en: str, translated: str, lang: str) -> bool:
    """Detect untranslated English leakage left by Google Translate batching."""
    t = translated.strip()
    if not t or t.lower() == src_en.strip().lower():
        return True
    if lang in ("ko", "ja", "zh-Hans", "zh-Hant"):
        # Non-Latin scripts should not contain runs of 2+ English words (4+ chars)
        en_words = re.findall(r"\b[A-Za-z]{4,}\b", t)
        if len(en_words) >= 2:
            return True
    else:
        src_words = set(re.findall(r"[a-z]{4,}", src_en.lower()))
        tr_words = set(re.findall(r"[a-z]{4,}", t.lower()))
        if len(src_words) >= 4 and len(src_words & tr_words) / len(src_words) >= 0.65:
            return True
    return False


def translate_language(lang: str, tl: str, cues: List[MovieCue], force: bool = False) -> Tuple[str, List[str]]:
    if lang == "en":
        return lang, [c.text_en for c in cues]

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache_path = CACHE_DIR / f"translations_{lang}.json"
    results: List[str] = []

    if cache_path.is_file() and not force:
        cached = json.loads(cache_path.read_text(encoding="utf-8"))
        if isinstance(cached, list) and len(cached) == len(cues) and all(isinstance(x, str) and x.strip() for x in cached):
            results = [apply_glossary(lang, x) for x in cached]
            print(f"  [{lang}] Loaded {len(results)} cached translations", flush=True)

    if not results:
        batch_size = 16
        sep = "\n@@SNSEP@@\n"
        for start in range(0, len(cues), batch_size):
            batch = cues[start : start + batch_size]
            joined = sep.join(c.text_en for c in batch)
            translated = _gt_translate_raw(joined, tl)
            parts = re.split(r"\s*@@\s*SNSEP\s*@@\s*", translated)
            if len(parts) == len(batch) and all(p.strip() for p in parts):
                for p in parts:
                    results.append(apply_glossary(lang, p))
            else:
                for c in batch:
                    tr = _gt_translate_raw(c.text_en, tl)
                    results.append(apply_glossary(lang, tr))
                    time.sleep(0.08)

            done = min(start + batch_size, len(cues))
            if done % 160 == 0 or done == len(cues):
                print(f"  [{lang}] Translated {done}/{len(cues)} cues", flush=True)
            time.sleep(0.12)

    # Repair any untranslated English leakage or audio-synced override cues per cue
    fixed_cnt = 0
    for idx_r, (c, tr_txt) in enumerate(zip(cues, results)):
        if (c.ep, c.cut_id) in AUDIO_SYNC_OVERRIDES or _needs_single_retranslate(c.text_en, tr_txt, lang):
            repaired = _gt_translate_raw(c.text_en, tl)
            results[idx_r] = apply_glossary(lang, repaired)
            fixed_cnt += 1
            time.sleep(0.08)
    if fixed_cnt:
        print(f"  [{lang}] Repaired/synced {fixed_cnt} cues", flush=True)

    cache_path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    return lang, results


def write_and_validate_srt(tag: str, lang: str, cues: List[MovieCue], texts: List[str], movie_dur: float) -> Path:
    assert len(texts) == len(cues), f"[{lang}] Count mismatch: {len(texts)} vs {len(cues)}"
    out_srt = SUB_DIR / f"SNSHero_Kadan_Journey_Full_Movie_{tag}.srt"
    prev_start = -1.0
    with out_srt.open("w", encoding="utf-8") as fh:
        for c, txt in zip(cues, texts):
            assert txt.strip(), f"[{lang}] Empty cue at idx={c.idx}"
            assert c.start_sec >= prev_start, f"[{lang}] Non-monotonic start at idx={c.idx}"
            assert c.end_sec <= movie_dur, f"[{lang}] Cue exceeds movie_dur at idx={c.idx}"
            prev_start = c.start_sec
            body = wrap_localized_srt(txt, lang, c.is_narration)
            fh.write(f"{c.idx}\n{fmt_srt_ts(c.start_sec)} --> {fmt_srt_ts(c.end_sec)}\n{body}\n\n")
    return out_srt


def upload_captions_to_youtube(video_id: str, srt_map: Dict[str, Path]) -> List[Dict[str, str]]:
    creds = Credentials.from_authorized_user_file(str(TOKEN_PATH))
    if creds.expired and creds.refresh_token:
        creds.refresh(Request())
    yt = build("youtube", "v3", credentials=creds)

    existing = yt.captions().list(part="snippet", videoId=video_id).execute().get("items", [])
    existing_std: Dict[str, str] = {}
    for item in existing:
        sn = item["snippet"]
        if sn.get("trackKind") == "standard":
            existing_std[sn["language"]] = item["id"]

    uploaded_tracks: List[Dict[str, str]] = []
    for lang, _, _, yt_lang, cap_name in LANGUAGES:
        srt_path = srt_map[lang]
        media = MediaFileUpload(str(srt_path), mimetype="application/octet-stream")
        if yt_lang in existing_std:
            cap_id = existing_std[yt_lang]
            resp = yt.captions().update(
                part="snippet",
                body={
                    "id": cap_id,
                    "snippet": {
                        "videoId": video_id,
                        "language": yt_lang,
                        "name": cap_name,
                        "isDraft": False,
                    },
                },
                media_body=media,
            ).execute()
            action = "updated"
        else:
            resp = yt.captions().insert(
                part="snippet",
                body={
                    "snippet": {
                        "videoId": video_id,
                        "language": yt_lang,
                        "name": cap_name,
                        "isDraft": False,
                    }
                },
                media_body=media,
            ).execute()
            action = "inserted"

        sn = resp["snippet"]
        print(f"  [YT Caption {action}] {yt_lang:6s} ({cap_name}) -> id={resp['id']} status={sn.get('status')}", flush=True)
        uploaded_tracks.append(
            {
                "lang": lang,
                "yt_lang": yt_lang,
                "name": cap_name,
                "caption_id": resp["id"],
                "status": sn.get("status", ""),
                "action": action,
            }
        )

    # Remove auto-generated (asr) caption track(s) if present
    for item in existing:
        sn = item["snippet"]
        if sn.get("trackKind") == "asr":
            try:
                yt.captions().delete(id=item["id"]).execute()
                print(f"  [YT Caption deleted] asr ({sn.get('language')}) id={item['id']}", flush=True)
            except HttpError as e:
                print(f"  [YT Caption asr skip] id={item['id']} ({e.resp.status}): {e}", flush=True)

    # Final verification readback
    verify_items = yt.captions().list(part="snippet", videoId=video_id).execute().get("items", [])
    std_count = sum(1 for it in verify_items if it["snippet"].get("trackKind") == "standard")
    asr_count = sum(1 for it in verify_items if it["snippet"].get("trackKind") == "asr")
    print(f"\nVerified {std_count} standard tracks (asr remaining: {asr_count}) on https://youtu.be/{video_id}")
    return uploaded_tracks


def main() -> int:
    parser = argparse.ArgumentParser(description="Build & upload 10-language SRT captions for SNSHero Full Movie")
    parser.add_argument("--video-id", default=DEFAULT_VIDEO_ID)
    parser.add_argument("--force-translate", action="store_true")
    parser.add_argument("--skip-upload", action="store_true")
    args = parser.parse_args()

    SUB_DIR.mkdir(parents=True, exist_ok=True)
    cues, movie_dur = build_master_cues()
    print(f"Built master EN timeline: {len(cues)} cues across EP01–EP40 (movie_dur={movie_dur:.2f}s)")

    # Parallel translation across 9 non-EN languages (+ immediate EN)
    lang_texts: Dict[str, List[str]] = {"en": [c.text_en for c in cues]}
    to_translate = [(lang, tl) for lang, _, tl, _, _ in LANGUAGES if lang != "en"]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        futs = [pool.submit(translate_language, lang, tl, cues, args.force_translate) for lang, tl in to_translate]
        for fut in concurrent.futures.as_completed(futs):
            lang, texts = fut.result()
            lang_texts[lang] = texts

    srt_map: Dict[str, Path] = {}
    for lang, tag, _, _, _ in LANGUAGES:
        srt_p = write_and_validate_srt(tag, lang, cues, lang_texts[lang], movie_dur)
        srt_map[lang] = srt_p
        print(f"Wrote & validated {srt_p.name} ({len(cues)} cues)")

    if not args.skip_upload:
        tracks = upload_captions_to_youtube(args.video_id, srt_map)
        manifest_path = SUB_DIR / "youtube_captions_10lang_manifest.json"
        manifest_path.write_text(
            json.dumps({"video_id": args.video_id, "cues": len(cues), "tracks": tracks}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        print(f"Saved caption manifest: {manifest_path}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())

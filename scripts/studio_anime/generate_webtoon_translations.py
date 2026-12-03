#!/usr/bin/env python3
"""
Translate EP02-EP40 cuts from output/studio_anime/snshero_ep{02..40}_en/project.json
into natural Korean webtoon text with SNSHero proper-noun normalization,
and save to output/studio_anime/webtoon_all/ko_translations.json.
"""

from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Dict, List, Tuple

REPO_ROOT = Path("/Users/dayyoung/project/snshero")
STUDIO_DIR = REPO_ROOT / "output/studio_anime"
OUT_ROOT = STUDIO_DIR / "webtoon_all"
CACHE_PATH = OUT_ROOT / "ko_translations.json"
EPISODES_JSON = REPO_ROOT / "src/content/episodes.json"

PROPER_NOUN_FIXES_KO: List[Tuple[str, str]] = [
    (r"빛의 항구|빛의 안식처|라이트헤븐", "라이트헤이븐"),
    (r"엘윈 마을", "엘윈마을"),
    (r"스타 브리딩|별의 호흡|별 호흡법", "성진호흡법"),
    (r"섀도우 렐름|어둠의 왕국|그림자 영역|그림자 세계", "어둠의 영역"),
    (r"헤르쿨|허큘", "헤르쿨"),
    (r"발리안|발리언", "발리안"),
    (r"알렉산더|알렉산다르", "알렉산다르"),
    (r"이셀라|이세라", "이셀라"),
    (r"카단", "카단"),
    (r"실리아|실라", "실리아"),
    (r"이그니스", "이그니스"),
    (r"아르투스|아투스", "아르투스"),
    (r"루시안|루시앤", "루시안"),
    (r"펜리르", "펜리르"),
    (r"론돌|론들", "론돌"),
    (r"길가메시|길가메쉬", "길가메시"),
    (r"발타자르|발타자", "발타자르"),
    (r"그림리|그리믈리", "그림리"),
    (r"엘리아나", "엘리아나"),
    (r"가웨인", "가웨인"),
    (r"로빈야드|로빈야드", "로빈야드"),
    (r"아일라", "아일라"),
    (r"우르삭", "우르삭"),
    (r"바르가스트", "바르가스트"),
    (r"보가트", "보가트"),
    (r"카르낙", "카르낙"),
    (r"레오나르|레오나드", "레오나르"),
    (r"오르도", "오르도"),
    (r"제피르|제퍼", "제피르"),
    (r"아이올로스|에올루스", "아이올로스"),
    (r"릴리스", "릴리스"),
    (r"벨페고르", "벨페고르"),
    (r"아라크네", "아라크네"),
    (r"티타니아", "티타니아"),
    (r"실비아", "실비아"),
    (r"카제", "카제"),
    (r"말푸온", "말푸온"),
    (r"바르토|바루토", "바르토"),
    (r"세븐 브리지|세븐브리지", "세븐브리지"),
    (r"미스트폴|안개 폭포", "안개폭포"),
    (r"윈드 아일|바람 섬", "바람섬"),
    (r"나인 섀도우|나인섀도우", "아홉 그림자"),
    (r"SNSHero\.com|SNSHero", "snshero.com"),
]

# Pre-substitution to ensure consistent Korean transliteration
PRE_EN_NORM: List[Tuple[str, str]] = [
    (r"\bLighthaven\b", "Lighthaven"),
    (r"\bStar Breathing\b", "Star-Breathing"),
    (r"\bShadow Realm\b", "Shadow-Realm"),
    (r"\bMistfall\b", "Mistfall"),
    (r"\bSevenbridge\b", "Sevenbridge"),
    (r"\bRobinyad\b", "Robinyard"),
    (r"\bGrimri\b", "Grimli"),
    (r"\bBaruto\b", "Barto"),
]


def gt_translate(text: str) -> str:
    url = (
        "https://translate.googleapis.com/translate_a/single"
        f"?client=gtx&sl=en&tl=ko&dt=t&q={urllib.parse.quote(text)}"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return "".join(seg[0] for seg in (data[0] or []) if seg and seg[0])
        except Exception:
            if attempt == 4:
                raise
            time.sleep(0.8 * (attempt + 1))
    return text


def normalize_en_for_mt(text: str) -> str:
    out = re.sub(r"\s+", " ", text).strip()
    for pat, repl in PRE_EN_NORM:
        out = re.sub(pat, repl, out)
    return out


def polish_ko(text: str, is_narration: bool) -> str:
    out = text.strip()
    out = out.replace("Star-Breathing", "성진호흡법").replace("스타-브리딩", "성진호흡법")
    out = out.replace("Shadow-Realm", "어둠의 영역").replace("섀도우-렐름", "어둠의 영역")
    out = out.replace("Lighthaven", "라이트헤이븐").replace("Mistfall", "안개폭포").replace("Sevenbridge", "세븐브리지")
    for pat, repl in PROPER_NOUN_FIXES_KO:
        out = re.sub(pat, repl, out)
    out = re.sub(r"\s+", " ", out).strip()
    # Fix awkward double spaces around em-dash
    out = re.sub(r"\s*—\s*", "—", out)
    return out


def main():
    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    episodes_meta = {int(e["ep"]): e for e in json.loads(EPISODES_JSON.read_text(encoding="utf-8"))}

    data: Dict[str, dict] = {}
    if CACHE_PATH.exists():
        data = json.loads(CACHE_PATH.read_text(encoding="utf-8"))

    for ep in range(2, 41):
        key = str(ep)
        proj = json.loads((STUDIO_DIR / f"snshero_ep{ep:02d}_en/project.json").read_text(encoding="utf-8"))
        cuts = proj.get("cuts", [])
        if key in data and len(data[key].get("cuts", [])) == len(cuts):
            continue

        ep_meta = episodes_meta[ep]
        opening_sub = proj.get("opening", {}).get("subtitle", "")
        # Extract English title after em-dash if present
        en_title = ep_meta["titleEn"]
        ko_title = ep_meta["titleKo"]

        # Batch translate subtitle_lines + setting summary for episode subtitle
        items: List[Tuple[int, str, bool]] = []
        for idx, c in enumerate(cuts):
            en_txt = " ".join(l.strip() for l in c.get("subtitle_lines", []) if l.strip())
            is_narr = c.get("speaker", "") == "Narrator"
            if en_txt:
                items.append((idx, normalize_en_for_mt(en_txt), is_narr))

        ko_by_idx: Dict[int, str] = {}
        sep = "\n@@SNSEP@@\n"
        batch_size = 10
        for start in range(0, len(items), batch_size):
            chunk = items[start : start + batch_size]
            joined = sep.join(x[1] for x in chunk)
            ok = False
            try:
                tr = gt_translate(joined)
                parts = re.split(r"\s*@@\s*SNSEP\s*@@\s*", tr)
                if len(parts) == len(chunk):
                    for (c_idx, _, is_narr), part in zip(chunk, parts):
                        ko_by_idx[c_idx] = polish_ko(part, is_narr)
                    ok = True
                    time.sleep(0.12)
            except Exception:
                pass
            if not ok:
                for c_idx, en_s, is_narr in chunk:
                    tr = gt_translate(en_s)
                    ko_by_idx[c_idx] = polish_ko(tr, is_narr)
                    time.sleep(0.1)

        # Also translate a crisp 1-line subtitle from cut00
        en_ep_sub = " ".join(l.strip() for l in cuts[0].get("subtitle_lines", []) if l.strip()) if cuts else ""
        if len(en_ep_sub) > 110:
            en_ep_sub = en_ep_sub[:107].rsplit(" ", 1)[0] + "..."
        ko_ep_sub = ko_by_idx.get(0, "")
        if len(ko_ep_sub) > 65:
            ko_ep_sub = ko_ep_sub[:62].rsplit(" ", 1)[0] + "…"

        cut_entries = []
        for idx, c in enumerate(cuts):
            en_txt = " ".join(l.strip() for l in c.get("subtitle_lines", []) if l.strip())
            cut_entries.append({
                "id": c.get("id", f"cut{idx:02d}"),
                "speaker": c.get("speaker", "Narrator"),
                "en": en_txt,
                "ko": ko_by_idx.get(idx, ""),
            })

        data[key] = {
            "ep": ep,
            "titleKo": ko_title,
            "titleEn": en_title,
            "subtitleKo": ko_ep_sub,
            "subtitleEn": en_ep_sub,
            "cuts": cut_entries,
        }
        CACHE_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"[EP{ep:02d}] translated {len(cut_entries)} cuts -> cached", flush=True)

    # Check for leftover ASCII English words in Korean translations (excluding snshero.com)
    residual = []
    for k, ep_obj in sorted(data.items(), key=lambda x: int(x[0])):
        for c in ep_obj["cuts"]:
            cleaned = re.sub(r"snshero\.com", "", c["ko"], flags=re.IGNORECASE)
            eng_words = re.findall(r"[A-Za-z]{2,}", cleaned)
            if eng_words:
                residual.append((k, c["id"], eng_words, c["ko"]))
    print(f"Done all 39 episodes! Residual English hits: {len(residual)}")
    for r in residual[:15]:
        print("  residual:", r)


if __name__ == "__main__":
    main()

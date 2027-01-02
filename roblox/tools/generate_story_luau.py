#!/usr/bin/env python3
"""
Reads src/quest/storyCampaign.ts (READ-ONLY) via esbuild + node and generates
roblox/src/shared/StoryData.luau covering ALL 4 ACTS (EP 1-40) with:
  * Authentic EN/KO titles, boss names, back-and-forth Mid-Boss RPG portrait dialogues
  * Permanent Story Relics across Acts 1-4
  * Act 1..4 metadata & Starlight Ending Credits for Reincarnation (환생) loop
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
OUT_LUAU = REPO_ROOT / "roblox" / "src" / "shared" / "StoryData.luau"

# 10-slot proven Act route topology (reused smoothly across Act 1, 2, 3, 4)
SLOT_POS = [
    (86, 3.4, 0),
    (118, 3.4, -14),
    (150, 3.4, 14),
    (180, 3.4, -14),
    (208, 3.4, 10),
    (236, 3.4, -12),
    (258, 3.4, 16),
    (280, 3.4, -14),
    (302, 3.4, 12),
    (330, 3.6, 0),
]

PORTRAIT_MAP = {
    "kadan": "kadan",
    "gawain": "gawain",
    "grimli": "grimli",
    "malfuon": "malfuon",
    "celia": "celia",
    "aleksandar": "aleksandar",
    "elwin": "elwin",
    "hercul": "hercul",
    "fenrir": "fenrir",
    "artus": "artus",
    "belphegor": "belphegor",
    "gorgo": "gorgo",
    "bargast": "bargast",
    "ignis": "ignis",
    "lucian": "lucian",
    "balian": "elwin",
    "ysela": "celia",
    "sylphid": "celia",
    "aeolus": "malfuon",
    "zephyr": "malfuon",
    "leonar": "gawain",
    "rondol": "grimli",
    "gilgamesh": "hercul",
    "leviathan": "gorgo",
    "arachne": "gorgo",
    "bogart": "bargast",
    "lilith": "belphegor",
    "karnak": "artus",
    "balthazar": "lucian",
    "barto": "bargast",
}

SPRITE_MAP = {
    "boss_artus": "boss_artus",
    "boss_lucian": "boss_lucian",
    "boss_gorgo": "necrotic_viper",
    "boss_belphegor": "boss_lucian",
    "boss_bargast": "boss_artus",
    "boss_leviathan": "boss_lucian",
    "boss_arachne": "necrotic_viper",
    "boss_bonedragon": "boss_lucian",
    "boss_golem": "palaceguard",
    "npc_fenrir": "boss_artus",
    "npc_gawain": "palaceguard",
    "npc_grimli": "palaceguard",
    "palaceguard": "palaceguard",
    "redglass_lancer": "redglass_lancer",
    "crimsonraider": "crimsonraider",
    "redhorse_raider": "crimsonraider",
    "necrotic_viper": "necrotic_viper",
    "frostwolf": "frostwolf",
}


def map_portrait(raw: str | None, fallback: str = "raider") -> str:
    if not raw:
        return fallback
    low = raw.lower()
    for k, v in PORTRAIT_MAP.items():
        if k in low:
            return v
    return fallback


def map_sprite(raw: str | None, ep: int) -> str:
    if raw:
        low = raw.lower()
        for k, v in SPRITE_MAP.items():
            if k in low:
                return v
    if ep % 10 == 0 or ep % 10 == 5:
        return "boss_lucian"
    cycle = ["boss_artus", "palaceguard", "crimsonraider", "redglass_lancer", "necrotic_viper"]
    return cycle[(ep - 1) % len(cycle)]


def lua_str(s: str) -> str:
    clean = (
        s.replace("\\", "\\\\")
        .replace('"', '\\"')
        .replace("\n", " ")
        .replace("\r", " ")
    )
    return f'"{clean}"'


def extract_campaign() -> dict:
    js_bundle = subprocess.check_output(
        [
            "npx",
            "--yes",
            "esbuild",
            str(REPO_ROOT / "src/quest/storyCampaign.ts"),
            "--bundle",
            "--platform=node",
            "--format=cjs",
        ],
        cwd=str(REPO_ROOT),
        stderr=subprocess.DEVNULL,
    )
    runner = """
    const m = { exports: {} };
    const fn = new Function('exports', 'require', 'module', process.env.BUNDLE);
    fn(m.exports, require, m);
    const exp = m.exports;
    const out = { stages: [] };
    for (let ep = 1; ep <= 40; ep++) {
      const st = exp.getStoryStage(ep);
      const lastWave = (st.waves || [])[st.waves.length - 1] || { mobs: [] };
      const bossMob = (lastWave.mobs || []).find(mb => mb.isBoss) || (lastWave.mobs || [])[0] || {};
      out.stages.push({
        episode: ep,
        titleKo: `${ep}화 · ${exp.getStageTitle(ep, true)}`,
        titleEn: `EP ${ep} · ${exp.getStageTitle(ep, false)}`,
        bossNameKo: bossMob.nameKo || `중간보스 ${ep}`,
        bossNameEn: bossMob.nameEn || `Mid-Boss ${ep}`,
        bossTitleKo: bossMob.bossTitleKo || `Act ${Math.floor((ep-1)/10)+1} 전장`,
        bossTitleEn: bossMob.bossTitleEn || `Act ${Math.floor((ep-1)/10)+1} Frontline`,
        bossQuoteKo: bossMob.bossQuoteKo || '',
        bossQuoteEn: bossMob.bossQuoteEn || '',
        bossMob: bossMob.spriteOverride || bossMob.kind || '',
        bossPortrait: bossMob.bossCutoutUrl || '',
        npcNameKo: st.npc?.nameKo || '카단',
        npcNameEn: st.npc?.nameEn || 'Kadan',
        npcPortrait: st.npc?.portraitUrl || '',
        lines: (st.npc?.lines || []).map(l => ({
          side: l.side,
          speakerKo: l.speakerKo,
          speakerEn: l.speakerEn,
          portrait: l.portraitUrl,
          ko: l.textKo,
          en: l.textEn,
        })),
        victoryKo: st.victoryMentKo || '',
        victoryEn: st.victoryMentEn || '',
        victoryPortrait: st.victoryPortraitUrl || '',
      });
    }
    console.log(JSON.stringify(out));
    """
    raw = subprocess.check_output(
        ["node", "-e", runner],
        env={**dict(__import__("os").environ), "BUNDLE": js_bundle.decode("utf-8")},
        cwd=str(REPO_ROOT),
    )
    return json.loads(raw.decode("utf-8"))


RELICS_BY_EP: dict[int, dict] = {
    # Act 1
    1: {"id": "rel_ep01", "nameEn": "Silver Dagger (+3 ATK)", "nameKo": "은빛 단검 (ATK +3)", "atk": 3},
    2: {"id": "rel_ep02", "nameEn": "Bronze Bell Medallion (+18 HP)", "nameKo": "취선루 청동 종표 (HP +18)", "hp": 18},
    3: {"id": "rel_ep03", "nameEn": "Nine Shadows Codex (+4 ATK)", "nameKo": "나인섀도우 코덱스 (ATK +4)", "atk": 4},
    6: {"id": "rel_ep06", "nameEn": "Star-Breathing Scroll (+5% FRW)", "nameKo": "성진호흡 두루마리 (이속 +5%)", "frwPct": 5},
    7: {"id": "rel_ep07", "nameEn": "Northern Iron Shield (+4% DEF)", "nameKo": "북방 무쇠 방패 (DEF +4%)", "defPct": 4},
    8: {"id": "rel_ep08", "nameEn": "Crimson Mane Saddle (+5% FRW)", "nameKo": "적갈기 명마 안장 (이속 +5%)", "frwPct": 5},
    9: {"id": "rel_ep09", "nameEn": "Moonlit Herb (+22 HP)", "nameKo": "달빛 약초 월광초 (HP +22)", "hp": 22},
    10: {"id": "rel_ep10", "nameEn": "Red Court Seal (+5 ATK)", "nameKo": "붉은 궁정 인장 (ATK +5)", "atk": 5},
    # Act 2
    12: {"id": "rel_ep12", "nameEn": "Dungeon Seven Key (+28 HP)", "nameKo": "제7 감옥 열쇠 (HP +28)", "hp": 28},
    15: {"id": "rel_ep15", "nameEn": "Mist Lake Tear (+6 ATK)", "nameKo": "안개 호수의 눈물 (ATK +6)", "atk": 6},
    17: {"id": "rel_ep17", "nameEn": "Wind Isle Feather (+6% FRW)", "nameKo": "바람섬의 깃털 (이속 +6%)", "frwPct": 6},
    20: {"id": "rel_ep20", "nameEn": "Leviathan Fang (+8 ATK, +35 HP)", "nameKo": "리바이어던의 송곳니 (ATK +8, HP +35)", "atk": 8, "hp": 35},
    # Act 3
    23: {"id": "rel_ep23", "nameEn": "Ironclad Compass (+6% DEF)", "nameKo": "철갑선 나침반 (DEF +6%)", "defPct": 6},
    25: {"id": "rel_ep25", "nameEn": "Artus Frost Crest (+9 ATK)", "nameKo": "아르투스 서리 문장 (ATK +9)", "atk": 9},
    28: {"id": "rel_ep28", "nameEn": "Abyss Core Shard (+45 HP)", "nameKo": "심연의 핵 파편 (HP +45)", "hp": 45},
    30: {"id": "rel_ep30", "nameEn": "Hellfire Warhorn (+10 ATK)", "nameKo": "지옥불 전쟁뿔피리 (ATK +10)", "atk": 10},
    # Act 4
    33: {"id": "rel_ep33", "nameEn": "Bone Dragon Rib (+55 HP)", "nameKo": "고대 본드래곤 유골 (HP +55)", "hp": 55},
    35: {"id": "rel_ep35", "nameEn": "Six Masters Emblem (+8% DEF)", "nameKo": "여섯 스승의 유품 (DEF +8%)", "defPct": 8},
    38: {"id": "rel_ep38", "nameEn": "Starlight Seal (+12 ATK)", "nameKo": "심연 봉인 별빛 인장 (ATK +12)", "atk": 12},
    40: {"id": "rel_ep40", "nameEn": "Dawn of Elwin Crown (+15 ATK, +80 HP)", "nameKo": "엘윈의 새벽 왕관 (ATK +15, HP +80)", "atk": 15, "hp": 80},
}


def main() -> None:
    data = extract_campaign()
    stages = data["stages"]
    print(f"Extracted {len(stages)} story episodes from src/quest/storyCampaign.ts")

    lines: list[str] = [
        "--!strict",
        "-- ReplicatedStorage/Shared/StoryData (ModuleScript)",
        "-- AUTO-GENERATED from src/quest/storyCampaign.ts by roblox/tools/generate_story_luau.py",
        "-- Full Act 1 ~ Act 4 Campaign (40 Episodes) + Elwin Scarecrow Tutorial + Starlight Ending Credits & Reincarnation",
        "",
        "export type PortraitSpec = { col: number, row: number }",
        "",
        "export type ActSpec = {",
        "\tact: number,",
        "\tepStart: number,",
        "\tepEnd: number,",
        "\tnameEn: string,",
        "\tnameKo: string,",
        "\tsubtitleEn: string,",
        "\tsubtitleKo: string,",
        "\tlvRange: string,",
        "\taccent: Color3,",
        "\tzone1En: string, zone1Ko: string,",
        "\tzone2En: string, zone2Ko: string,",
        "\tzone3En: string, zone3Ko: string,",
        "}",
        "",
        "export type DialogueLine = {",
        "\tspeaker: string,",
        "\tnameEn: string,",
        "\tnameKo: string,",
        '\tside: "left" | "right",',
        "\ten: string,",
        "\tko: string,",
        "}",
        "",
        "export type RelicSpec = {",
        "\tid: string,",
        "\tnameEn: string,",
        "\tnameKo: string,",
        "\tatk: number?,",
        "\thp: number?,",
        "\tdefPct: number?,",
        "\tfrwPct: number?,",
        "}",
        "",
        "export type EpisodeSpec = {",
        "\tact: number,",
        "\tep: number,",
        "\ttitleEn: string,",
        "\ttitleKo: string,",
        "\tlocEn: string,",
        "\tlocKo: string,",
        "\tsummaryEn: string,",
        "\tsummaryKo: string,",
        "\tbossNameEn: string,",
        "\tbossNameKo: string,",
        "\tbossSprite: string,",
        "\tbossKind: string,",
        "\tbossPos: Vector3,",
        "\tbossLv: number,",
        "\tbossHp: number,",
        "\tbossDmg: number,",
        "\trewardXp: number,",
        "\trewardGold: number,",
        "\trelic: RelicSpec?,",
        "\tintroLines: { DialogueLine },",
        "\toutroLines: { DialogueLine },",
        "}",
        "",
        "local StoryData = {}",
        "",
        "StoryData.MAX_EPISODE = 40",
        "StoryData.SCARECROW_POS = Vector3.new(14, 3.2, 12)",
        "",
        "StoryData.ACTS = {",
        "\t[1] = {",
        '\t\tact = 1, epStart = 1, epEnd = 10, lvRange = "Lv.1–9",',
        '\t\tnameEn = "ACT I · Northern Blizzard & Red Court", nameKo = "ACT I · 북방 설원과 붉은 궁정",',
        '\t\tsubtitleEn = "Elwin Village to Chancellor Lucian", subtitleKo = "엘윈 마을에서 재상 루시안까지",',
        "\t\taccent = Color3.fromRGB(96, 180, 255),",
        '\t\tzone1En = "Elwin Hub", zone1Ko = "엘윈 마을",',
        '\t\tzone2En = "Northern Wilds", zone2Ko = "북방 설원",',
        '\t\tzone3En = "Red Glass Court", zone3Ko = "붉은 유리 궁정",',
        "\t},",
        "\t[2] = {",
        '\t\tact = 2, epStart = 11, epEnd = 20, lvRange = "Lv.10–19",',
        '\t\tnameEn = "ACT II · Mist Lake & Wind Isle", nameKo = "ACT II · 안개 호수와 바람섬 성전",',
        '\t\tsubtitleEn = "Prison Escape to Abyss Dragon Leviathan", subtitleKo = "감옥 탈출에서 심연용 리바이어던까지",',
        "\t\taccent = Color3.fromRGB(52, 211, 153),",
        '\t\tzone1En = "Elwin Haven", zone1Ko = "엘윈 거점",',
        '\t\tzone2En = "Mist Lake Trail", zone2Ko = "안개 호수 길",',
        '\t\tzone3En = "Wind Isle Sanctum", zone3Ko = "바람섬 검은 성전",',
        "\t},",
        "\t[3] = {",
        '\t\tact = 3, epStart = 21, epEnd = 30, lvRange = "Lv.20–29",',
        '\t\tnameEn = "ACT III · Strait Siege & Palace Revolt", nameKo = "ACT III · 해협 철갑선과 황궁 탈환",',
        '\t\tsubtitleEn = "Ironclad Fleet to Venom Hellfire Bargast", subtitleKo = "철갑 함대에서 맹독 지옥불 바르가스트까지",',
        "\t\taccent = Color3.fromRGB(248, 113, 113),",
        '\t\tzone1En = "Elwin Base", zone1Ko = "엘윈 본영",',
        '\t\tzone2En = "Strait Armada", zone2Ko = "해협 철갑선",',
        '\t\tzone3En = "Imperial Palace", zone3Ko = "황궁 내궁 수문",',
        "\t},",
        "\t[4] = {",
        '\t\tact = 4, epStart = 31, epEnd = 40, lvRange = "Lv.30–40",',
        '\t\tnameEn = "ACT IV · Abyss Seal & New Dawn", nameKo = "ACT IV · 환영 회랑과 심연의 봉인",',
        '\t\tsubtitleEn = "Six Masters\' Legacy to Farewell Dawn", subtitleKo = "여섯 스승의 유산에서 새벽의 대련까지",',
        "\t\taccent = Color3.fromRGB(192, 132, 252),",
        '\t\tzone1En = "Starlight Camp", zone1Ko = "별빛 거점",',
        '\t\tzone2En = "Mist Corridor", zone2Ko = "환영 회랑",',
        '\t\tzone3En = "Abyss Seal Gate", zone3Ko = "심연 봉인 제단",',
        "\t},",
        "} :: { [number]: ActSpec }",
        "",
        "StoryData.PORTRAITS = {",
        "\tkadan = { col = 0, row = 0 },",
        "\tgawain = { col = 1, row = 0 },",
        "\tgrimli = { col = 2, row = 0 },",
        "\tmalfuon = { col = 3, row = 0 },",
        "\tcelia = { col = 0, row = 1 },",
        "\taleksandar = { col = 1, row = 1 },",
        "\telwin = { col = 2, row = 1 },",
        "\thercul = { col = 3, row = 1 },",
        "\tfenrir = { col = 0, row = 2 },",
        "\tartus = { col = 1, row = 2 },",
        "\tbelphegor = { col = 2, row = 2 },",
        "\tgorgo = { col = 3, row = 2 },",
        "\tbargast = { col = 0, row = 3 },",
        "\tignis = { col = 1, row = 3 },",
        "\tlucian = { col = 2, row = 3 },",
        "\traider = { col = 3, row = 3 },",
        "} :: { [string]: PortraitSpec }",
        "",
        "StoryData.CLASS_PORTRAITS = {",
        "\tbarbarian = { col = 0, row = 0 },",
        "\tsorceress = { col = 1, row = 0 },",
        "\tamazon = { col = 2, row = 0 },",
        "\tpaladin = { col = 3, row = 0 },",
        "\tnecromancer = { col = 0, row = 1 },",
        "\tassassin = { col = 1, row = 1 },",
        "\tdruid = { col = 2, row = 1 },",
        "\twarlock = { col = 3, row = 1 },",
        "} :: { [string]: PortraitSpec }",
        "",
        "StoryData.TUTORIAL_START_LINES = {",
        "\t{",
        '\t\tspeaker = "gawain", nameEn = "Master Gawain", nameKo = "검성 가웨인", side = "right",',
        '\t\ten = "Good choice! Before facing Act I, test your basic attack (LMB) on the Training Scarecrow right beside us.",',
        '\t\tko = "탁월한 선택이다! Act 1의 여정을 떠나기 전에, 바로 옆 훈련용 허수아비로 기본 공격(LMB)을 시험해 보거라.",',
        "\t},",
        "\t{",
        '\t\tspeaker = "kadan", nameEn = "Kadan (Hero)", nameKo = "카단 (플레이어)", side = "left",',
        '\t\ten = "Got it, Master Gawain! I\'ll strike the scarecrow and warm up my build skills right away.",',
        '\t\tko = "알겠습니다, 가웨인 사부님! 허수아비로 기본 공격과 자동 분배된 스킬을 바로 시험해 보겠습니다.",',
        "\t},",
        "} :: { DialogueLine }",
        "",
        "StoryData.TUTORIAL_DONE_LINES = {",
        "\t{",
        '\t\tspeaker = "gawain", nameEn = "Master Gawain", nameKo = "검성 가웨인", side = "right",',
        '\t\ten = "Sharp form! Follow the golden beam east into Act I — clear all 4 Acts to seal the Abyss!",',
        '\t\tko = "날카로운 솜씨구나! 황금 길 안내를 따라 Act 1부터 Act 4까지 완주하여 심연을 봉인하거라!",',
        "\t},",
        "\t{",
        '\t\tspeaker = "kadan", nameEn = "Kadan (Hero)", nameKo = "카단 (플레이어)", side = "left",',
        '\t\ten = "Act I begins now! Whoever blocks Elwin Bridge won\'t stop me!",',
        '\t\tko = "Act 1이 시작되는군! 엘윈 마을 동쪽 다리를 막아선 토벌대장부터 쓰러뜨리겠다!",',
        "\t},",
        "} :: { DialogueLine }",
        "",
        "StoryData.ENDING_CREDITS = {",
        '\t{ roleEn = "ACT I – IV COMPLETE", roleKo = "ACT I – IV 대서사시 완결", nameEn = "SNSHero · Starlight Saga", nameKo = "SNS 영웅 · 별빛의 서사시" },',
        '\t{ roleEn = "Protagonist", roleKo = "주인공", nameEn = "Kadan · Heir of Aleksandar", nameKo = "카단 · 알렉산다르의 후예" },',
        '\t{ roleEn = "Heroine", roleKo = "동행자", nameEn = "Princess Celia of the Starlight Wind", nameKo = "별빛 바람의 공주 실리아" },',
        '\t{ roleEn = "The Six Masters & Allies", roleKo = "여섯 스승과 동료들", nameEn = "Gawain · Grimli · Malfuon · Elwin · Balian · King Fenrir", nameKo = "가웨인 · 그림리 · 말퓨온 · 엘윈 · 발리안 · 펜리르 왕" },',
        '\t{ roleEn = "Act I – IV Adversaries", roleKo = "Act 1~4의 숙적들", nameEn = "Artus · Gorgo · Leviathan · Bargast · Chancellor Lucian", nameKo = "아르투스 · 고르고 · 리바이어던 · 바르가스트 · 재상 루시안" },',
        '\t{ roleEn = "Created By", roleKo = "제작", nameEn = "SNS Hero Studio · 100% Free Global Edition", nameKo = "SNS Hero Studio · 100% 무료 글로벌 에디션" },',
        '\t{ roleEn = "Special Thanks", roleKo = "감사 인사", nameEn = "Thank you for playing! Reincarnate with eternal Starlight power!", nameKo = "플레이해 주셔서 감사합니다! 별빛의 축복을 안고 환생하여 새로운 전설을 써 내려가세요!" },',
        "}",
        "",
        "StoryData.EPISODES = {",
    ]

    for st in stages:
        ep = int(st["episode"])
        act = (ep - 1) // 10 + 1
        slot_idx = (ep - 1) % 10
        px, py, pz = SLOT_POS[slot_idx]

        boss_ko = st.get("bossNameKo") or f"중간보스 {ep}"
        boss_en = st.get("bossNameEn") or f"Mid-Boss {ep}"
        title_ko = st.get("titleKo") or f"{ep}화 · {boss_ko}"
        title_en = st.get("titleEn") or f"EP {ep} · {boss_en}"
        loc_ko = st.get("bossTitleKo") or f"Act {act} 전장"
        loc_en = st.get("bossTitleEn") or f"Act {act} Frontline"
        summary_ko = st.get("bossQuoteKo") or title_ko
        summary_en = st.get("bossQuoteEn") or title_en

        boss_sprite = map_sprite(st.get("bossSpriteOverride") or st.get("bossMob"), ep)
        boss_kind = "lucian" if (slot_idx in (4, 9) or ep in (28, 38)) else "artus"

        # Smooth Act 1..4 progression curve (Lv 1..40)
        boss_lv = ep
        boss_hp = int(200 + ep * 75 + (act - 1) * 260 + (180 if slot_idx == 9 else 0))
        boss_dmg = int(11 + ep * 1.45 + (act - 1) * 4)
        reward_xp = int(85 + ep * 28 + (160 if slot_idx == 9 else 0))
        reward_gold = int(95 + ep * 24 + (200 if slot_idx == 9 else 0))

        npc_key = map_portrait(st.get("npcPortrait") or st.get("npcSprite"), "kadan")
        boss_key = map_portrait(st.get("bossPortrait") or st.get("bossMob"), "raider")
        npc_ko = st.get("npcNameKo") or "카단"
        npc_en = st.get("npcNameEn") or "Kadan"

        # Build 2-3 crisp back-and-forth intro lines directly from storyCampaign.ts (fits mobile RPG box cleanly)
        raw_lines = st.get("lines") or []
        intro_luau: list[str] = []
        for rl in raw_lines[:3]:
            side = "right" if rl.get("side") == "R" else "left"
            if side == "right":
                sp_key = map_portrait(rl.get("portrait"), boss_key)
                sp_ko = rl.get("speakerKo") or boss_ko
                sp_en = rl.get("speakerEn") or boss_en
            else:
                sp_key = map_portrait(rl.get("portrait"), npc_key)
                sp_ko = rl.get("speakerKo") or npc_ko
                sp_en = rl.get("speakerEn") or npc_en
            ko_txt = (rl.get("ko") or "").strip()
            en_txt = (rl.get("en") or "").strip()
            if not ko_txt and not en_txt:
                continue
            intro_luau.append(
                f'\t\t\t{{ speaker = {lua_str(sp_key)}, nameEn = {lua_str(sp_en)}, nameKo = {lua_str(sp_ko)}, side = {lua_str(side)}, en = {lua_str(en_txt)}, ko = {lua_str(ko_txt)} }},'
            )
        if not intro_luau:
            intro_luau.append(
                f'\t\t\t{{ speaker = {lua_str(boss_key)}, nameEn = {lua_str(boss_en)}, nameKo = {lua_str(boss_ko)}, side = "right", en = {lua_str(summary_en)}, ko = {lua_str(summary_ko)} }},'
            )
            intro_luau.append(
                f'\t\t\t{{ speaker = "kadan", nameEn = "Kadan", nameKo = "카단", side = "left", en = "Draw your weapon—I won\'t fall here!", ko = "무기를 뽑아라—여기서 물러서지 않겠다!" }},'
            )

        vic_key = map_portrait(st.get("victoryPortrait"), "kadan")
        vic_ko = (st.get("victoryKo") or f"{boss_ko}을(를) 격파했다! 다음 전장으로 나아가자!").strip()
        vic_en = (st.get("victoryEn") or f"Defeated {boss_en}! Onward to the next battle!").strip()
        outro_luau = [
            f'\t\t\t{{ speaker = {lua_str(vic_key)}, nameEn = "Kadan & Allies", nameKo = "카단 일행", side = "left", en = {lua_str(vic_en)}, ko = {lua_str(vic_ko)} }},'
        ]

        rel = RELICS_BY_EP.get(ep)
        if rel:
            rparts = [
                f'id = {lua_str(rel["id"])}',
                f'nameEn = {lua_str(rel["nameEn"])}',
                f'nameKo = {lua_str(rel["nameKo"])}',
            ]
            for rk in ("atk", "hp", "defPct", "frwPct"):
                if rk in rel:
                    rparts.append(f"{rk} = {rel[rk]}")
            relic_str = "{ " + ", ".join(rparts) + " }"
        else:
            relic_str = "nil"

        lines.extend([
            "\t{",
            f"\t\tact = {act}, ep = {ep},",
            f"\t\ttitleEn = {lua_str(title_en)}, titleKo = {lua_str(title_ko)},",
            f"\t\tlocEn = {lua_str(loc_en)}, locKo = {lua_str(loc_ko)},",
            f"\t\tsummaryEn = {lua_str(summary_en)}, summaryKo = {lua_str(summary_ko)},",
            f"\t\tbossNameEn = {lua_str(boss_en)}, bossNameKo = {lua_str(boss_ko)},",
            f"\t\tbossSprite = {lua_str(boss_sprite)}, bossKind = {lua_str(boss_kind)},",
            f"\t\tbossPos = Vector3.new({px}, {py}, {pz}),",
            f"\t\tbossLv = {boss_lv}, bossHp = {boss_hp}, bossDmg = {boss_dmg}, rewardXp = {reward_xp}, rewardGold = {reward_gold},",
            f"\t\trelic = {relic_str},",
            "\t\tintroLines = {",
            *intro_luau,
            "\t\t},",
            "\t\toutroLines = {",
            *outro_luau,
            "\t\t},",
            "\t},",
        ])

    lines.extend([
        "} :: { EpisodeSpec }",
        "",
        "function StoryData.getEpisode(ep: number): EpisodeSpec?",
        "\treturn StoryData.EPISODES[ep]",
        "end",
        "",
        "function StoryData.getActOfEpisode(ep: number): number",
        "\treturn math.clamp(math.floor((math.max(1, ep) - 1) / 10) + 1, 1, 4)",
        "end",
        "",
        "function StoryData.getAct(actNum: number): ActSpec",
        "\treturn StoryData.ACTS[math.clamp(actNum, 1, 4)] or StoryData.ACTS[1]",
        "end",
        "",
        "return StoryData",
        "",
    ])

    OUT_LUAU.write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote {OUT_LUAU.relative_to(REPO_ROOT)} ({OUT_LUAU.stat().st_size} bytes, {len(lines)} lines)")


if __name__ == "__main__":
    main()

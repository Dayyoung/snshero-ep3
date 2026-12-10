"""Generate HyperFrames projects for SNSHero English promo (16:9 Main + 9:16 Shorts).

Usage:
  python3 scripts/promo_video/build_hyperframes.py 16x9
  python3 scripts/promo_video/build_hyperframes.py 9x16
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT_BASE = ROOT / "output" / "promo_video_en"

# ---------------------------------------------------------------------------
# 16:9 Main Trailer (80.0s, 1920x1080, 30fps) - All 11 features
# ---------------------------------------------------------------------------
SCENES_16X9 = [
    {
        "id": "hook",
        "start": 0.0,
        "dur": 4.5,
        "video": "worldboss.mp4",
        "kind": "hook",
        "tag": "FREE BROWSER RPG",
        "title": "11 Game Modes · Zero Download",
        "kadan_line": "11 epic modes right in your browser—ready?",
        "celia_line": "Let's dive into SNSHero!",
    },
    {
        "id": "f01_openworld",
        "start": 4.5,
        "dur": 6.5,
        "video": "openworld.mp4",
        "kind": "feature",
        "side": "left",
        "speaker": "KADAN",
        "char_img": "kadan.png",
        "tag": "01 / 11 · OPEN WORLD",
        "title": "One Seamless Continent",
        "line": "Cross the bridges from frozen snowfields to scorching deserts!",
    },
    {
        "id": "f02_village",
        "start": 11.0,
        "dur": 6.0,
        "video": "village.mp4",
        "kind": "feature",
        "side": "right",
        "speaker": "CELIA",
        "char_img": "celia.png",
        "tag": "02 / 11 · BASE VILLAGE",
        "title": "3-Zone Base Village",
        "line": "Gear up, train, and play across Basic, Combat & Entertainment zones!",
    },
    {
        "id": "f03_tower",
        "start": 17.0,
        "dur": 6.5,
        "video": "tower.mp4",
        "kind": "feature",
        "side": "left",
        "speaker": "KADAN",
        "char_img": "kadan.png",
        "tag": "03 / 11 · TOWER MODE",
        "title": "40 Story Bosses & Infinite Tower",
        "line": "Crush endless waves and awaken devastating ultimate skills!",
    },
    {
        "id": "f04_party",
        "start": 23.5,
        "dur": 6.0,
        "video": "party.mp4",
        "kind": "feature",
        "side": "right",
        "speaker": "CELIA",
        "char_img": "celia.png",
        "tag": "04 / 11 · LIVE PARTY",
        "title": "Real-Time Party Hunting & PvP",
        "line": "Team up with live adventurers—or challenge them in real-time PvP!",
    },
    {
        "id": "f05_story",
        "start": 29.5,
        "dur": 6.0,
        "video": "story.mp4",
        "kind": "feature",
        "side": "left",
        "speaker": "KADAN",
        "char_img": "kadan.png",
        "tag": "05 / 11 · 40-EP STORY",
        "title": "Kadan's Journey, Playable",
        "line": "Experience every chapter of our 40-episode webtoon & novel saga!",
    },
    {
        "id": "f06_mounts",
        "start": 35.5,
        "dur": 6.5,
        "video": "mounts.mp4",
        "kind": "feature",
        "side": "right",
        "speaker": "CELIA",
        "char_img": "celia.png",
        "tag": "06 / 11 · 4 MOUNTS",
        "title": "Horse · Carriage · Ship · Glider",
        "line": "Gallop on horseback, sail the seas, and glide over cliffs!",
    },
    {
        "id": "f07_fishing",
        "start": 42.0,
        "dur": 6.0,
        "video": "fishing.mp4",
        "kind": "feature",
        "side": "left",
        "speaker": "KADAN",
        "char_img": "kadan.png",
        "tag": "07 / 11 · SEA FISHING",
        "title": "Set Sail & Fish",
        "line": "Board your ship, reel in 7 rare fish, and salvage sunken treasure!",
    },
    {
        "id": "f08_worldboss",
        "start": 48.0,
        "dur": 6.5,
        "video": "worldboss.mp4",
        "kind": "feature",
        "side": "right",
        "speaker": "CELIA",
        "char_img": "celia.png",
        "tag": "08 / 11 · WORLD BOSS",
        "title": "Giant World Boss Raids",
        "line": "Rally everyone online when the colossal Flame Dragon appears!",
    },
    {
        "id": "f09_siege",
        "start": 54.5,
        "dur": 6.5,
        "video": "siege.mp4",
        "kind": "feature",
        "side": "left",
        "speaker": "KADAN",
        "char_img": "kadan.png",
        "tag": "09 / 11 · SIEGE WAR",
        "title": "Siege Every 30 Minutes",
        "line": "Breach three castle walls and capture the red & blue flags!",
    },
    {
        "id": "f10_arcade",
        "start": 61.0,
        "dur": 6.0,
        "video": "arcade.mp4",
        "kind": "feature",
        "side": "right",
        "speaker": "CELIA",
        "char_img": "celia.png",
        "tag": "10 / 11 · ARCADE",
        "title": "Othello · Slots · Last War · Slime Race",
        "line": "Need a quick thrill? Cheer on your favorite Slime Racer!",
    },
    {
        "id": "f11_card",
        "start": 67.0,
        "dur": 6.5,
        "video": "card.mp4",
        "kind": "feature",
        "side": "left",
        "speaker": "KADAN",
        "char_img": "kadan.png",
        "tag": "11 / 11 · CARD GAME",
        "title": "Strategy Card Battles",
        "line": "Build custom decks and outsmart rivals in tactical card duels!",
    },
    {
        "id": "endcard",
        "start": 73.5,
        "dur": 6.5,
        "video": "openworld.mp4",
        "kind": "endcard",
        "cta": "PLAY FREE NOW IN YOUR BROWSER",
        "url": "snshero.com",
        "sub": "11 GAME MODES · NO DOWNLOAD · PC & MOBILE",
    },
]

# ---------------------------------------------------------------------------
# 9:16 Shorts (54.0s, 1080x1920, 30fps) - Core Highlights
# Safe zone: y 168px..1330px, x 44px..900px (avoid top/bottom UI & right rail)
# ---------------------------------------------------------------------------
SCENES_9X16 = [
    {
        "id": "s0_hook",
        "start": 0.0,
        "dur": 4.0,
        "video": "worldboss.mp4",
        "kind": "hook",
        "tag": "FREE BROWSER RPG",
        "title": "11 MODES IN 1 GAME!",
        "speaker": "KADAN",
        "char_img": "kadan.png",
        "line": "No download—play right now!",
    },
    {
        "id": "s1_openworld",
        "start": 4.0,
        "dur": 6.5,
        "video": "openworld.mp4",
        "kind": "feature",
        "speaker": "CELIA",
        "char_img": "celia.png",
        "tag": "01 · OPEN WORLD",
        "title": "One Seamless Continent",
        "line": "Explore snowfields, deserts & Elwin Hub!",
    },
    {
        "id": "s2_tower",
        "start": 10.5,
        "dur": 6.5,
        "video": "tower.mp4",
        "kind": "feature",
        "speaker": "KADAN",
        "char_img": "kadan.png",
        "tag": "02 · TOWER BOSSES",
        "title": "40 Bosses & Skills",
        "line": "Crush enemy waves & awaken ultimates!",
    },
    {
        "id": "s3_mounts_fish",
        "start": 17.0,
        "dur": 9.5,
        "video": "mounts.mp4",
        "video2": "fishing.mp4",
        "split": 4.8,
        "kind": "dual",
        "speaker": "CELIA",
        "char_img": "celia.png",
        "tag": "03 · MOUNTS & FISHING",
        "title": "Ride, Glide & Sail!",
        "line": "4 mounts plus ocean treasure fishing!",
    },
    {
        "id": "s4_raid_siege",
        "start": 26.5,
        "dur": 10.5,
        "video": "worldboss.mp4",
        "video2": "siege.mp4",
        "split": 5.2,
        "kind": "dual",
        "speaker": "KADAN",
        "char_img": "kadan.png",
        "tag": "04 · RAIDS & SIEGE",
        "title": "World Boss & Castle Siege",
        "line": "Slay giant dragons & capture castle flags!",
    },
    {
        "id": "s5_card_arcade",
        "start": 37.0,
        "dur": 10.5,
        "video": "card.mp4",
        "video2": "arcade.mp4",
        "split": 5.2,
        "kind": "dual",
        "speaker": "CELIA",
        "char_img": "celia.png",
        "tag": "05 · CARDS & ARCADE",
        "title": "Card Duels & Mini-Games",
        "line": "Tactical card battles & Slime Racing!",
    },
    {
        "id": "s6_endcard",
        "start": 47.5,
        "dur": 6.5,
        "video": "openworld.mp4",
        "kind": "endcard",
        "cta": "PLAY FREE NOW",
        "url": "snshero.com",
        "sub": "LINK IN DESCRIPTION · ZERO DOWNLOAD",
    },
]


def _render_16x9_scene(sc):
    sid = sc["id"]
    dur = sc["dur"]
    vid = sc["video"]
    # Keep video clip strictly <= 6.5s (<= source duration 6.77s)
    vdur = min(dur, 6.5)

    if sc["kind"] == "hook":
        return f"""<template>
  <style>
    #root {{
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: #14110e;
      font-family: 'Inter', sans-serif;
    }}
    .vid {{
      position: absolute;
      inset: 0;
      width: 1920px;
      height: 1080px;
      object-fit: cover;
      z-index: 1;
    }}
    .scrim {{
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(16,13,10,0.72) 0%, rgba(16,13,10,0.18) 42%, rgba(16,13,10,0.75) 100%);
      z-index: 2;
    }}
    .top-lockup {{
      position: absolute;
      top: 56px;
      left: 0;
      right: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      z-index: 4;
    }}
    .logo-img {{
      height: 128px;
      width: auto;
      display: block;
    }}
    .pill {{
      background: #9f1d20;
      color: #fdfcfc;
      border: 3px solid #231e19;
      box-shadow: 5px 5px 0 #231e19;
      padding: 10px 28px;
      font-family: 'Montserrat', sans-serif;
      font-weight: 900;
      font-size: 28px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }}
    .title-banner {{
      background: #ddd7c2;
      color: #231e19;
      border: 4px solid #231e19;
      box-shadow: 7px 7px 0 #231e19;
      padding: 16px 42px;
      font-family: 'Montserrat', sans-serif;
      font-weight: 900;
      font-size: 46px;
      letter-spacing: -0.02em;
    }}
    .char-left {{
      position: absolute;
      left: 48px;
      bottom: 0;
      width: 440px;
      height: 440px;
      z-index: 5;
    }}
    .char-right {{
      position: absolute;
      right: 48px;
      bottom: 0;
      width: 430px;
      height: 440px;
      z-index: 5;
    }}
    .char-img {{
      width: 100%;
      height: 100%;
      object-fit: contain;
      object-position: bottom center;
      display: block;
    }}
    .bubble-left {{
      position: absolute;
      left: 410px;
      bottom: 220px;
      max-width: 480px;
      z-index: 6;
    }}
    .bubble-right {{
      position: absolute;
      right: 400px;
      bottom: 120px;
      max-width: 460px;
      z-index: 6;
    }}
    .bubble-box {{
      position: relative;
      background: #fdfaf0;
      border: 4px solid #231e19;
      box-shadow: 6px 6px 0 #231e19;
      padding: 18px 24px;
      color: #231e19;
    }}
    .speaker {{
      display: inline-block;
      font-family: 'Space Mono', monospace;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 0.1em;
      padding: 3px 10px;
      margin-bottom: 8px;
      color: #fdfcfc;
    }}
    .speaker-kadan {{ background: #9f1d20; }}
    .speaker-celia {{ background: #1e4d7b; }}
    .speech-txt {{
      font-size: 27px;
      font-weight: 800;
      line-height: 1.25;
      color: #231e19;
    }}
    .tail-left {{
      position: absolute;
      left: -20px;
      bottom: 28px;
      width: 0;
      height: 0;
      border-top: 12px solid transparent;
      border-bottom: 12px solid transparent;
      border-right: 20px solid #231e19;
    }}
    .tail-right {{
      position: absolute;
      right: -20px;
      bottom: 28px;
      width: 0;
      height: 0;
      border-top: 12px solid transparent;
      border-bottom: 12px solid transparent;
      border-left: 20px solid #231e19;
    }}
  </style>
  <div id="root" data-composition-id="{sid}" data-width="1920" data-height="1080">
    <video id="vid-{sid}" class="clip vid" data-start="0" data-duration="{vdur}" muted playsinline src="assets/videos/{vid}"></video>
    <div id="scrim-{sid}" class="clip scrim" data-start="0" data-duration="{dur}" data-layout-ignore></div>

    <div id="top-{sid}" class="clip top-lockup" data-start="0" data-duration="{dur}">
      <div id="top-inner-{sid}" style="display:flex;flex-direction:column;align-items:center;gap:14px;">
        <img class="logo-img" src="assets/images/logo-en.png" alt="SNSHero" />
        <div class="pill">{sc['tag']}</div>
        <div class="title-banner">{sc['title']}</div>
      </div>
    </div>

    <div id="kadan-{sid}" class="clip char-left" data-start="0.2" data-duration="{dur - 0.2:.2f}" data-layout-allow-overflow>
      <div id="kadan-in-{sid}" style="width:100%;height:100%;">
        <img class="char-img" src="assets/images/kadan.png" alt="Kadan" />
      </div>
    </div>

    <div id="celia-{sid}" class="clip char-right" data-start="0.4" data-duration="{dur - 0.4:.2f}" data-layout-allow-overflow>
      <div id="celia-in-{sid}" style="width:100%;height:100%;">
        <img class="char-img" src="assets/images/celia.png" alt="Celia" />
      </div>
    </div>

    <div id="bub-k-{sid}" class="clip bubble-left" data-start="0.45" data-duration="{dur - 0.45:.2f}">
      <div id="bub-k-in-{sid}" class="bubble-box">
        <div class="tail-left"></div>
        <span class="speaker speaker-kadan">KADAN</span>
        <div class="speech-txt">{sc['kadan_line']}</div>
      </div>
    </div>

    <div id="bub-c-{sid}" class="clip bubble-right" data-start="1.15" data-duration="{dur - 1.15:.2f}">
      <div id="bub-c-in-{sid}" class="bubble-box">
        <div class="tail-right"></div>
        <span class="speaker speaker-celia">CELIA</span>
        <div class="speech-txt">{sc['celia_line']}</div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    tl.fromTo("#top-inner-{sid}", {{ opacity: 0, y: -26, scale: 0.96 }}, {{ opacity: 1, y: 0, scale: 1, duration: 0.48, ease: "power4.out" }}, 0.05);
    tl.fromTo("#kadan-in-{sid}", {{ opacity: 0, x: -70, y: 30 }}, {{ opacity: 1, x: 0, y: 0, duration: 0.55, ease: "expo.out" }}, 0.2);
    tl.fromTo("#celia-in-{sid}", {{ opacity: 0, x: 70, y: 30 }}, {{ opacity: 1, x: 0, y: 0, duration: 0.55, ease: "expo.out" }}, 0.4);
    tl.fromTo("#bub-k-in-{sid}", {{ opacity: 0, scale: 0.85, x: -20 }}, {{ opacity: 1, scale: 1, x: 0, duration: 0.38, ease: "back.out(1.4)" }}, 0.45);
    tl.fromTo("#bub-c-in-{sid}", {{ opacity: 0, scale: 0.85, x: 20 }}, {{ opacity: 1, scale: 1, x: 0, duration: 0.38, ease: "back.out(1.4)" }}, 1.15);
    // Subtle character breathing motion (finite keyframes)
    tl.to("#kadan-in-{sid}", {{ y: -8, rotation: 1.1, duration: 1.6, ease: "sine.inOut" }}, 1.0);
    tl.to("#kadan-in-{sid}", {{ y: 0, rotation: -0.6, duration: 1.6, ease: "sine.inOut" }}, 2.6);
    tl.to("#celia-in-{sid}", {{ y: -9, rotation: -1.1, duration: 1.5, ease: "sine.inOut" }}, 1.1);
    tl.to("#celia-in-{sid}", {{ y: 0, rotation: 0.5, duration: 1.5, ease: "sine.inOut" }}, 2.6);
    window.__timelines["{sid}"] = tl;
  </script>
</template>
"""

    if sc["kind"] == "endcard":
        return f"""<template>
  <style>
    #root {{
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: #1a1612;
      font-family: 'Inter', sans-serif;
    }}
    .vid {{
      position: absolute;
      inset: 0;
      width: 1920px;
      height: 1080px;
      object-fit: cover;
      z-index: 1;
    }}
    .scrim {{
      position: absolute;
      inset: 0;
      background: rgba(18, 15, 12, 0.84);
      z-index: 2;
    }}
    .center-card {{
      position: absolute;
      left: 360px;
      right: 360px;
      top: 130px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 24px;
      z-index: 5;
    }}
    .logo-img {{
      height: 220px;
      width: auto;
      display: block;
    }}
    .cta-btn {{
      background: #9f1d20;
      color: #fdfcfc;
      border: 4px solid #fdfcfc;
      box-shadow: 8px 8px 0 #000000;
      padding: 22px 54px;
      font-family: 'Montserrat', sans-serif;
      font-weight: 900;
      font-size: 40px;
      letter-spacing: 0.04em;
    }}
    .url-pill {{
      background: #ddd7c2;
      color: #231e19;
      border: 4px solid #231e19;
      box-shadow: 6px 6px 0 #000000;
      padding: 14px 44px;
      font-family: 'Space Mono', monospace;
      font-weight: 700;
      font-size: 38px;
      letter-spacing: 0.04em;
    }}
    .sub-line {{
      background: #231e19;
      color: #e5b94c;
      border: 2px solid #e5b94c;
      box-shadow: 4px 4px 0 #000000;
      padding: 10px 26px;
      font-family: 'Space Mono', monospace;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: 0.12em;
    }}
    .char-left {{
      position: absolute;
      left: 60px;
      bottom: 0;
      width: 450px;
      height: 500px;
      z-index: 4;
    }}
    .char-right {{
      position: absolute;
      right: 60px;
      bottom: 0;
      width: 440px;
      height: 500px;
      z-index: 4;
    }}
    .char-img {{
      width: 100%;
      height: 100%;
      object-fit: contain;
      object-position: bottom center;
      display: block;
    }}
  </style>
  <div id="root" data-composition-id="{sid}" data-width="1920" data-height="1080">
    <video id="vid-{sid}" class="clip vid" data-start="0" data-duration="{vdur}" muted playsinline src="assets/videos/{vid}"></video>
    <div id="scrim-{sid}" class="clip scrim" data-start="0" data-duration="{dur}" data-layout-ignore></div>

    <div id="kadan-{sid}" class="clip char-left" data-start="0.1" data-duration="{dur - 0.1:.2f}" data-layout-allow-overflow>
      <div id="kadan-in-{sid}" style="width:100%;height:100%;">
        <img class="char-img" src="assets/images/kadan.png" alt="Kadan" />
      </div>
    </div>

    <div id="celia-{sid}" class="clip char-right" data-start="0.15" data-duration="{dur - 0.15:.2f}" data-layout-allow-overflow>
      <div id="celia-in-{sid}" style="width:100%;height:100%;">
        <img class="char-img" src="assets/images/celia.png" alt="Celia" />
      </div>
    </div>

    <div id="center-{sid}" class="clip center-card" data-start="0" data-duration="{dur}">
      <div id="center-in-{sid}" style="display:flex;flex-direction:column;align-items:center;gap:22px;">
        <img class="logo-img" src="assets/images/logo-en.png" alt="SNSHero" />
        <div class="cta-btn">{sc['cta']}</div>
        <div class="url-pill">{sc['url']}</div>
        <div class="sub-line">{sc['sub']}</div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    tl.fromTo("#center-in-{sid}", {{ opacity: 0, scale: 0.9, y: 24 }}, {{ opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "expo.out" }}, 0.05);
    tl.fromTo("#kadan-in-{sid}", {{ opacity: 0, x: -80 }}, {{ opacity: 1, x: 0, duration: 0.55, ease: "expo.out" }}, 0.15);
    tl.fromTo("#celia-in-{sid}", {{ opacity: 0, x: 80 }}, {{ opacity: 1, x: 0, duration: 0.55, ease: "expo.out" }}, 0.2);
    tl.to("#kadan-in-{sid}", {{ y: -10, duration: 2.0, ease: "sine.inOut" }}, 1.0);
    tl.to("#kadan-in-{sid}", {{ y: 0, duration: 2.0, ease: "sine.inOut" }}, 3.0);
    tl.to("#celia-in-{sid}", {{ y: -10, duration: 2.0, ease: "sine.inOut" }}, 1.2);
    tl.to("#celia-in-{sid}", {{ y: 0, duration: 2.0, ease: "sine.inOut" }}, 3.2);
    window.__timelines["{sid}"] = tl;
  </script>
</template>
"""

    # Standard 16:9 Feature Scene
    is_left = sc["side"] == "left"
    spk_cls = "speaker-kadan" if sc["speaker"] == "KADAN" else "speaker-celia"
    char_pos_css = "left: 44px;" if is_left else "right: 44px;"
    bubble_pos_css = "left: 400px;" if is_left else "right: 400px;"
    tail_cls = "tail-left" if is_left else "tail-right"
    x_enter = -65 if is_left else 65
    bub_x_enter = -28 if is_left else 28

    return f"""<template>
  <style>
    #root {{
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: #14110e;
      font-family: 'Inter', sans-serif;
    }}
    .vid {{
      position: absolute;
      inset: 0;
      width: 1920px;
      height: 1080px;
      object-fit: cover;
      z-index: 1;
    }}
    .top-scrim {{
      position: absolute;
      left: 0;
      right: 0;
      top: 0;
      height: 220px;
      background: linear-gradient(180deg, rgba(16,13,10,0.72) 0%, rgba(16,13,10,0) 100%);
      z-index: 2;
    }}
    .bot-scrim {{
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 280px;
      background: linear-gradient(0deg, rgba(16,13,10,0.74) 0%, rgba(16,13,10,0) 100%);
      z-index: 2;
    }}
    .header-card {{
      position: absolute;
      top: 54px;
      left: 72px;
      z-index: 4;
    }}
    .header-box {{
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }}
    .tag-pill {{
      background: #9f1d20;
      color: #fdfcfc;
      border: 3px solid #231e19;
      box-shadow: 4px 4px 0 #231e19;
      padding: 6px 18px;
      font-family: 'Space Mono', monospace;
      font-weight: 700;
      font-size: 21px;
      letter-spacing: 0.08em;
    }}
    .title-box {{
      background: #ddd7c2;
      color: #231e19;
      border: 4px solid #231e19;
      box-shadow: 6px 6px 0 #231e19;
      padding: 12px 26px;
      font-family: 'Montserrat', sans-serif;
      font-weight: 900;
      font-size: 40px;
      letter-spacing: -0.02em;
    }}
    .brand-bug {{
      position: absolute;
      top: 54px;
      right: 72px;
      z-index: 4;
    }}
    .brand-bug img {{
      height: 76px;
      width: auto;
      display: block;
    }}
    .char-wrap {{
      position: absolute;
      {char_pos_css}
      bottom: 0;
      width: 390px;
      height: 410px;
      z-index: 5;
    }}
    .char-img {{
      width: 100%;
      height: 100%;
      object-fit: contain;
      object-position: bottom center;
      display: block;
    }}
    .bubble-wrap {{
      position: absolute;
      {bubble_pos_css}
      bottom: 68px;
      max-width: 660px;
      z-index: 6;
    }}
    .bubble-box {{
      position: relative;
      background: #fdfaf0;
      border: 4px solid #231e19;
      box-shadow: 7px 7px 0 #231e19;
      padding: 18px 26px;
      color: #231e19;
    }}
    .speaker {{
      display: inline-block;
      font-family: 'Space Mono', monospace;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 0.1em;
      padding: 3px 10px;
      margin-bottom: 8px;
      color: #fdfcfc;
    }}
    .speaker-kadan {{ background: #9f1d20; }}
    .speaker-celia {{ background: #1e4d7b; }}
    .speech-txt {{
      font-size: 28px;
      font-weight: 800;
      line-height: 1.25;
      color: #231e19;
    }}
    .tail-left {{
      position: absolute;
      left: -20px;
      bottom: 30px;
      width: 0;
      height: 0;
      border-top: 12px solid transparent;
      border-bottom: 12px solid transparent;
      border-right: 20px solid #231e19;
    }}
    .tail-right {{
      position: absolute;
      right: -20px;
      bottom: 30px;
      width: 0;
      height: 0;
      border-top: 12px solid transparent;
      border-bottom: 12px solid transparent;
      border-left: 20px solid #231e19;
    }}
  </style>
  <div id="root" data-composition-id="{sid}" data-width="1920" data-height="1080">
    <video id="vid-{sid}" class="clip vid" data-start="0" data-duration="{vdur}" muted playsinline src="assets/videos/{vid}"></video>
    <div id="tscrim-{sid}" class="clip top-scrim" data-start="0" data-duration="{dur}" data-layout-ignore></div>
    <div id="bscrim-{sid}" class="clip bot-scrim" data-start="0" data-duration="{dur}" data-layout-ignore></div>

    <div id="hdr-{sid}" class="clip header-card" data-start="0" data-duration="{dur}">
      <div id="hdr-in-{sid}" class="header-box">
        <div class="tag-pill">{sc['tag']}</div>
        <div class="title-box">{sc['title']}</div>
      </div>
    </div>

    <div id="bug-{sid}" class="clip brand-bug" data-start="0" data-duration="{dur}" data-layout-ignore>
      <img src="assets/images/logo-en.png" alt="SNSHero" />
    </div>

    <div id="char-{sid}" class="clip char-wrap" data-start="0.15" data-duration="{dur - 0.15:.2f}" data-layout-allow-overflow>
      <div id="char-in-{sid}" style="width:100%;height:100%;">
        <img class="char-img" src="assets/images/{sc['char_img']}" alt="{sc['speaker']}" />
      </div>
    </div>

    <div id="bub-{sid}" class="clip bubble-wrap" data-start="0.4" data-duration="{dur - 0.4:.2f}">
      <div id="bub-in-{sid}" class="bubble-box">
        <div class="{tail_cls}"></div>
        <span class="speaker {spk_cls}">{sc['speaker']}</span>
        <div class="speech-txt">{sc['line']}</div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    tl.fromTo("#hdr-in-{sid}", {{ opacity: 0, x: -34 }}, {{ opacity: 1, x: 0, duration: 0.42, ease: "expo.out" }}, 0.05);
    tl.fromTo("#char-in-{sid}", {{ opacity: 0, x: {x_enter}, y: 28 }}, {{ opacity: 1, x: 0, y: 0, duration: 0.5, ease: "expo.out" }}, 0.15);
    tl.fromTo("#bub-in-{sid}", {{ opacity: 0, scale: 0.88, x: {bub_x_enter} }}, {{ opacity: 1, scale: 1, x: 0, duration: 0.36, ease: "back.out(1.35)" }}, 0.4);
    // Finite idle character motion (breathing & slight tilt)
    tl.to("#char-in-{sid}", {{ y: -9, rotation: {1.2 if is_left else -1.2}, duration: 1.4, ease: "sine.inOut" }}, 0.9);
    tl.to("#char-in-{sid}", {{ y: 2, rotation: {-0.8 if is_left else 0.8}, duration: 1.4, ease: "sine.inOut" }}, 2.3);
    tl.to("#char-in-{sid}", {{ y: -6, rotation: {0.7 if is_left else -0.7}, duration: 1.4, ease: "sine.inOut" }}, 3.7);
    tl.to("#char-in-{sid}", {{ y: 0, rotation: 0, duration: 0.8, ease: "sine.inOut" }}, 5.1);
    window.__timelines["{sid}"] = tl;
  </script>
</template>
"""


def _render_9x16_scene(sc):
    sid = sc["id"]
    dur = sc["dur"]
    vid = sc["video"]

    if sc["kind"] == "dual":
        sp = sc["split"]
        d1 = round(sp, 2)
        d2 = round(dur - sp, 2)
        video_tags = (
            f'<video id="vid1-{sid}" class="clip vid" data-start="0" data-duration="{d1}" muted playsinline src="assets/videos/{vid}"></video>\n'
            f'    <video id="vid2-{sid}" class="clip vid" data-start="{d1}" data-duration="{d2}" muted playsinline src="assets/videos/{sc["video2"]}"></video>'
        )
    else:
        vdur = min(dur, 6.5)
        video_tags = f'<video id="vid-{sid}" class="clip vid" data-start="0" data-duration="{vdur}" muted playsinline src="assets/videos/{vid}"></video>'

    if sc["kind"] == "endcard":
        return f"""<template>
  <style>
    #root {{
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: #1a1612;
      font-family: 'Inter', sans-serif;
    }}
    .vid {{
      position: absolute;
      inset: 0;
      width: 1080px;
      height: 1920px;
      object-fit: cover;
      z-index: 1;
    }}
    .scrim {{
      position: absolute;
      inset: 0;
      background: rgba(18, 15, 12, 0.85);
      z-index: 2;
    }}
    /* Safe band: y 168..1330, avoid right rail x>900 */
    .center-box {{
      position: absolute;
      left: 64px;
      right: 120px;
      top: 210px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 24px;
      z-index: 5;
      text-align: center;
    }}
    .logo-img {{
      width: 680px;
      height: auto;
      display: block;
    }}
    .cta-btn {{
      background: #9f1d20;
      color: #fdfcfc;
      border: 4px solid #fdfcfc;
      box-shadow: 7px 7px 0 #000000;
      padding: 24px 48px;
      font-family: 'Montserrat', sans-serif;
      font-weight: 900;
      font-size: 46px;
      letter-spacing: 0.04em;
    }}
    .url-pill {{
      background: #ddd7c2;
      color: #231e19;
      border: 4px solid #231e19;
      box-shadow: 6px 6px 0 #000000;
      padding: 16px 44px;
      font-family: 'Space Mono', monospace;
      font-weight: 700;
      font-size: 42px;
    }}
    .sub-txt {{
      background: #231e19;
      color: #e5b94c;
      border: 2px solid #e5b94c;
      box-shadow: 4px 4px 0 #000000;
      padding: 10px 24px;
      font-family: 'Space Mono', monospace;
      font-size: 28px;
      font-weight: 700;
      letter-spacing: 0.08em;
    }}
    .chars-row {{
      position: absolute;
      left: 40px;
      right: 120px;
      top: 980px;
      height: 410px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      z-index: 4;
    }}
    .chars-row img {{
      height: 410px;
      width: auto;
      object-fit: contain;
      display: block;
    }}
  </style>
  <div id="root" data-composition-id="{sid}" data-width="1080" data-height="1920">
    {video_tags}
    <div id="scrim-{sid}" class="clip scrim" data-start="0" data-duration="{dur}" data-layout-ignore></div>

    <div id="chars-{sid}" class="clip chars-row" data-start="0.1" data-duration="{dur - 0.1:.2f}" data-layout-allow-overflow>
      <img id="k-img-{sid}" src="assets/images/kadan.png" alt="Kadan" />
      <img id="c-img-{sid}" src="assets/images/celia.png" alt="Celia" />
    </div>

    <div id="center-{sid}" class="clip center-box" data-start="0" data-duration="{dur}">
      <div id="center-in-{sid}" style="display:flex;flex-direction:column;align-items:center;gap:26px;">
        <img class="logo-img" src="assets/images/logo-en.png" alt="SNSHero" />
        <div class="cta-btn">{sc['cta']}</div>
        <div class="url-pill">{sc['url']}</div>
        <div class="sub-txt">{sc['sub']}</div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    tl.fromTo("#center-in-{sid}", {{ opacity: 0, scale: 0.9, y: 24 }}, {{ opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "expo.out" }}, 0.05);
    tl.fromTo("#k-img-{sid}", {{ opacity: 0, x: -60 }}, {{ opacity: 1, x: 0, duration: 0.5, ease: "expo.out" }}, 0.15);
    tl.fromTo("#c-img-{sid}", {{ opacity: 0, x: 60 }}, {{ opacity: 1, x: 0, duration: 0.5, ease: "expo.out" }}, 0.2);
    tl.to("#k-img-{sid}", {{ y: -12, duration: 2.0, ease: "sine.inOut" }}, 1.0);
    tl.to("#k-img-{sid}", {{ y: 0, duration: 2.0, ease: "sine.inOut" }}, 3.0);
    tl.to("#c-img-{sid}", {{ y: -12, duration: 2.0, ease: "sine.inOut" }}, 1.2);
    tl.to("#c-img-{sid}", {{ y: 0, duration: 2.0, ease: "sine.inOut" }}, 3.2);
    window.__timelines["{sid}"] = tl;
  </script>
</template>
"""

    spk_cls = "speaker-kadan" if sc["speaker"] == "KADAN" else "speaker-celia"
    return f"""<template>
  <style>
    #root {{
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: #14110e;
      font-family: 'Inter', sans-serif;
    }}
    .vid {{
      position: absolute;
      inset: 0;
      width: 1080px;
      height: 1920px;
      object-fit: cover;
      z-index: 1;
    }}
    .top-scrim {{
      position: absolute;
      left: 0;
      right: 0;
      top: 0;
      height: 460px;
      background: linear-gradient(180deg, rgba(16,13,10,0.82) 0%, rgba(16,13,10,0) 100%);
      z-index: 2;
    }}
    .mid-scrim {{
      position: absolute;
      left: 0;
      right: 0;
      top: 860px;
      height: 580px;
      background: linear-gradient(180deg, rgba(16,13,10,0) 0%, rgba(16,13,10,0.68) 45%, rgba(16,13,10,0) 100%);
      z-index: 2;
    }}
    /* Safe band: top >= 180px, right <= 920px, bottom <= 1320px */
    .header-wrap {{
      position: absolute;
      top: 185px;
      left: 48px;
      right: 140px;
      z-index: 4;
    }}
    .header-box {{
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
    }}
    .tag-pill {{
      background: #9f1d20;
      color: #fdfcfc;
      border: 3px solid #231e19;
      box-shadow: 5px 5px 0 #231e19;
      padding: 8px 22px;
      font-family: 'Space Mono', monospace;
      font-weight: 700;
      font-size: 28px;
      letter-spacing: 0.08em;
    }}
    .title-box {{
      background: #ddd7c2;
      color: #231e19;
      border: 4px solid #231e19;
      box-shadow: 7px 7px 0 #231e19;
      padding: 16px 30px;
      font-family: 'Montserrat', sans-serif;
      font-weight: 900;
      font-size: 50px;
      line-height: 1.1;
      letter-spacing: -0.02em;
    }}
    .char-wrap {{
      position: absolute;
      left: 28px;
      top: 940px;
      width: 340px;
      height: 380px;
      z-index: 5;
    }}
    .char-img {{
      width: 100%;
      height: 100%;
      object-fit: contain;
      object-position: bottom center;
      display: block;
    }}
    .bubble-wrap {{
      position: absolute;
      left: 340px;
      right: 135px;
      top: 1020px;
      z-index: 6;
    }}
    .bubble-box {{
      position: relative;
      background: #fdfaf0;
      border: 4px solid #231e19;
      box-shadow: 7px 7px 0 #231e19;
      padding: 20px 26px;
      color: #231e19;
    }}
    .speaker {{
      display: inline-block;
      font-family: 'Space Mono', monospace;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: 0.1em;
      padding: 4px 12px;
      margin-bottom: 10px;
      color: #fdfcfc;
    }}
    .speaker-kadan {{ background: #9f1d20; }}
    .speaker-celia {{ background: #1e4d7b; }}
    .speech-txt {{
      font-size: 34px;
      font-weight: 800;
      line-height: 1.24;
      color: #231e19;
    }}
    .tail-left {{
      position: absolute;
      left: -22px;
      bottom: 42px;
      width: 0;
      height: 0;
      border-top: 14px solid transparent;
      border-bottom: 14px solid transparent;
      border-right: 22px solid #231e19;
    }}
  </style>
  <div id="root" data-composition-id="{sid}" data-width="1080" data-height="1920">
    {video_tags}
    <div id="tscrim-{sid}" class="clip top-scrim" data-start="0" data-duration="{dur}" data-layout-ignore></div>
    <div id="mscrim-{sid}" class="clip mid-scrim" data-start="0" data-duration="{dur}" data-layout-ignore></div>

    <div id="hdr-{sid}" class="clip header-wrap" data-start="0" data-duration="{dur}">
      <div id="hdr-in-{sid}" class="header-box">
        <div class="tag-pill">{sc['tag']}</div>
        <div class="title-box">{sc['title']}</div>
      </div>
    </div>

    <div id="char-{sid}" class="clip char-wrap" data-start="0.1" data-duration="{dur - 0.1:.2f}" data-layout-allow-overflow>
      <div id="char-in-{sid}" style="width:100%;height:100%;">
        <img class="char-img" src="assets/images/{sc['char_img']}" alt="{sc['speaker']}" />
      </div>
    </div>

    <div id="bub-{sid}" class="clip bubble-wrap" data-start="0.3" data-duration="{dur - 0.3:.2f}">
      <div id="bub-in-{sid}" class="bubble-box">
        <div class="tail-left"></div>
        <span class="speaker {spk_cls}">{sc['speaker']}</span>
        <div class="speech-txt">{sc['line']}</div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    tl.fromTo("#hdr-in-{sid}", {{ opacity: 0, y: -24 }}, {{ opacity: 1, y: 0, duration: 0.42, ease: "expo.out" }}, 0.05);
    tl.fromTo("#char-in-{sid}", {{ opacity: 0, x: -55, y: 24 }}, {{ opacity: 1, x: 0, y: 0, duration: 0.45, ease: "expo.out" }}, 0.1);
    tl.fromTo("#bub-in-{sid}", {{ opacity: 0, scale: 0.88, x: -20 }}, {{ opacity: 1, scale: 1, x: 0, duration: 0.36, ease: "back.out(1.35)" }}, 0.3);
    tl.to("#char-in-{sid}", {{ y: -10, rotation: 1.2, duration: 1.6, ease: "sine.inOut" }}, 0.9);
    tl.to("#char-in-{sid}", {{ y: 2, rotation: -0.8, duration: 1.6, ease: "sine.inOut" }}, 2.5);
    tl.to("#char-in-{sid}", {{ y: -7, rotation: 0.7, duration: 1.6, ease: "sine.inOut" }}, 4.1);
    tl.to("#char-in-{sid}", {{ y: 0, rotation: 0, duration: 1.2, ease: "sine.inOut" }}, 5.7);
    window.__timelines["{sid}"] = tl;
  </script>
</template>
"""


def build_project(mode):
    is_vert = mode == "9x16"
    proj_dir = OUT_BASE / ("shorts_9x16" if is_vert else "main_16x9")
    comp_dir = proj_dir / "compositions"
    comp_dir.mkdir(parents=True, exist_ok=True)
    w, h = (1080, 1920) if is_vert else (1920, 1080)
    total_dur = 54 if is_vert else 80
    bgm_file = "bgm_shorts.mp3" if is_vert else "bgm_main.mp3"
    scenes = SCENES_9X16 if is_vert else SCENES_16X9

    hosts = []
    for idx, sc in enumerate(scenes, start=1):
        sid = sc["id"]
        html_str = _render_9x16_scene(sc) if is_vert else _render_16x9_scene(sc)
        (comp_dir / f"{sid}.html").write_text(html_str, encoding="utf-8")
        hosts.append(
            f'      <div id="{sid}" data-composition-id="{sid}" '
            f'data-composition-src="compositions/{sid}.html" '
            f'data-start="{sc["start"]}" data-duration="{sc["dur"]}" '
            f'data-track-index="{idx}" data-track-kind="graphics" '
            f'data-width="{w}" data-height="{h}"></div>'
        )

    hosts_str = "\n".join(hosts)
    index_html = f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={w}, height={h}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * {{
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }}
      html,
      body {{
        margin: 0;
        width: {w}px;
        height: {h}px;
        overflow: hidden;
        background: #14110e;
      }}
      #root {{
        position: relative;
        width: {w}px;
        height: {h}px;
        overflow: hidden;
        background: #14110e;
      }}
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="{total_dur}"
      data-width="{w}"
      data-height="{h}"
    >
      <audio
        id="bgm"
        class="clip"
        data-start="0"
        data-duration="{total_dur}"
        data-volume="1"
        src="assets/audio/{bgm_file}"
      ></audio>
{hosts_str}
    </div>
    <script>
      const tl = gsap.timeline({{ paused: true }});
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
"""
    (proj_dir / "index.html").write_text(index_html, encoding="utf-8")
    print(f"Built HyperFrames project: {proj_dir} ({len(scenes)} scenes, {total_dur}s, {w}x{h})")


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "16x9"
    build_project(mode)

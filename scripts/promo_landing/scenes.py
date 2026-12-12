GOD = "E.player.maxHp = 999999; E.player.hp = 999999; "
NOCHOICE = "E.activeChoice = null; E.activeNpcId = null; try { E.dismissBossCutin(); E.dismissStageClearBanner(); } catch (e) {} "
HIDE_CHAT = "[...document.querySelectorAll('button')].filter(b=>/^(Hide|숨기기|접기|닫기)$/.test(b.innerText.trim())).forEach(b=>b.click()); "
ARENA_ZOOM = "try { const d = window.__QUEST_ARENA_DEBUG__; if (d && d.setZoom && d.getZoom) d.setZoom(Math.min(2.2, d.getZoom() * 1.45)); } catch (e) {} "
FIELD_ZOOM = "try { E.setZoom(Math.min(3.2, E.getZoom() * 1.55)); } catch (e) {} "
PICK_SKILL = "const bs=[...document.querySelectorAll('button')].filter(b=>/NEW (PASSIVE|TIER)|TIER \\d|신규|패시브|티어/.test(b.innerText)); if(bs[0]) bs[0].click(); return bs.length;"
SETTLE = ("wait", 6500)  # let intro episode banner fade out


def tp(x, y, extra=""):
    return GOD + f"E.teleportTo({x},{y}); " + NOCHOICE + extra


def clean():
    return ("js", NOCHOICE + HIDE_CHAT)


SCENES = {
    # ---- Hero / Core ----
    "hero": ("/game", [("js", GOD + "E.unlockAllCompanionsForTest(); E.forceSpawnWorldRaid('iron_golem'); return E.jumpToWorldRaid();"), SETTLE, ("js", NOCHOICE + HIDE_CHAT + FIELD_ZOOM + "E.setAutoPlay(true);"), ("wait", 2500), clean(), ("wait", 300)]),
    "openworld": ("/game", [("js", tp(70, 130)), SETTLE, clean(), ("wait", 400), ("js", NOCHOICE + "E.enterWorldMapOverview();"), ("wait", 2500)]),
    "village": ("/game", [("js", GOD + "E.unlockElwinHubForTest(); E.enterElwinHub();"), SETTLE, ("js", NOCHOICE + HIDE_CHAT + "E.setZoom(Math.min(2.6, E.getZoom()*0.95));"), ("wait", 5000), clean(), ("wait", 300)]),
    "tower": ("/game", [("js", GOD + "E.resolveChoice('close');"), ("wait", 7000)] + [("js", ARENA_ZOOM + PICK_SKILL), ("wait", 1400)] * 6 + [("js", ARENA_ZOOM + PICK_SKILL), ("wait", 450)]),
    "story": ("/game", [("js", FIELD_ZOOM + "return 1;"), ("wait", 1800)]),
    "party": ("/game", [("js", GOD + "E.unlockAllCompanionsForTest(); E.teleportTo(112,150); " + NOCHOICE + FIELD_ZOOM), SETTLE, ("js", NOCHOICE + HIDE_CHAT + FIELD_ZOOM + "E.setJoystickVector(1,0);"), ("wait", 1600), ("js", "E.setJoystickVector(0,0);" + NOCHOICE), ("wait", 500)]),
    # ---- Activities ----
    "mounts": ("/game", [("js", tp(218, 156, "E.mountVehicle('horse'); " + FIELD_ZOOM)), SETTLE, clean(), ("wait", 300)]),
    "glider": ("/game", [("js", tp(242, 139)), SETTLE, ("js", "const s=E.getNearVehicleSpot(); E.mountVehicle('paraglider', s||undefined); " + NOCHOICE + HIDE_CHAT + FIELD_ZOOM), ("wait", 1800)]),
    "fishing": ("/game", [("js", tp(269, 137)), SETTLE, ("js", "const s=E.getNearVehicleSpot(); E.mountVehicle('ship', s||undefined); " + NOCHOICE + HIDE_CHAT + FIELD_ZOOM), ("wait", 500), ("click", "[data-testid=quest-boat-fish-btn]"), ("wait", 600)]),
    "worldboss": ("/game", [("js", GOD + "E.forceSpawnWorldRaid('flame_dragon'); return E.jumpToWorldRaid();"), SETTLE, ("js", NOCHOICE + HIDE_CHAT + "try { E.setZoom(Math.min(2.3, E.getZoom() * 1.05)); } catch (e) {}"), ("wait", 1200)]),
    "siege": ("/game", [SETTLE, ("js", GOD + NOCHOICE + HIDE_CHAT + "E.requestEnterSiegeCastle();"), ("wait", 7500), ("js", ARENA_ZOOM + PICK_SKILL), ("wait", 900), ("js", ARENA_ZOOM + PICK_SKILL), ("wait", 400), ("js", ARENA_ZOOM + PICK_SKILL), ("wait", 250)]),
    # ---- Arcade / Card ----
    "othello": ("/game", [("js", GOD + "E.unlockElwinHubForTest(); E.enterElwinHub();"), SETTLE, ("js", NOCHOICE + HIDE_CHAT + "E.openFacility('arcade');"), ("wait", 800), ("click", "[data-testid=arcade-launch-othello]"), ("wait", 2500)], {"width": 1024, "height": 576}),
    "card": ("/card", [("wait", 4000)]),
    "slot": ("/quest-slot.html", [("wait", 3000)]),
    "lastwar": ("/quest-lastwar.html", [("wait", 3000)]),
    "slime": ("/quest-slime-race.html", [("wait", 3000)]),
}

# ---- Hero slider: tower-mode gameplay moments ----
PRELOAD = "['/hs-assets/bosses/kadan_upper.webp','/hs-assets/upper-hd/062_Celia.webp','/hs-assets/upper-hd/011_Ignis.webp','/hs-assets/upper-hd/074_Grimli.webp'].forEach(u=>{const i=new Image(); i.src=u;}); "
ENTER_TOWER = GOD + PRELOAD + "return new Promise(r=>{const t=Date.now();const f=()=>{if(E.activeChoice||Date.now()-t>9000){E.resolveChoice('close');r('entered');}else setTimeout(f,200);};f();});"
WAIT_CUTIN = "return new Promise(r=>{const t=Date.now();let seen=0;const f=()=>{const im=document.querySelector('[data-testid=quest-ultimate-fx-overlay] [data-testid=quest-ultimate-portrait]');if(im&&im.complete&&im.naturalWidth>0){seen=seen||Date.now();}if((seen&&Date.now()-seen>450)||Date.now()-t>12000){r(seen?'cutin':'none');}else setTimeout(f,50);};f();});"
WAIT_SLOT = "return new Promise(r=>{const t=Date.now();const f=()=>{const m=document.querySelector('[data-testid=tower-slot-modal]');if(m||Date.now()-t>5000){r(!!m);}else setTimeout(f,80);};f();});"
TOWER_START = [("js", ENTER_TOWER), ("wait", 7000), ("js", ARENA_ZOOM)]
PICKS = lambda n, gap: [("js", ARENA_ZOOM + PICK_SKILL), ("wait", gap)] * n
LEVER = [("js", PICK_SKILL), ("wait", 300), ("click", "[data-testid=tower-slot-lever-btn]")]
SCENES.update({
    "tower_1": ("/game", TOWER_START + PICKS(4, 1300) + [("js", PICK_SKILL), ("wait", 450)]),
    "tower_2": ("/game", TOWER_START + PICKS(3, 1200) + [("wait", 3500)] + LEVER + [("js", WAIT_CUTIN), ("js", "if(!document.querySelector('[data-testid=quest-ultimate-fx-overlay]')){ window.__QUEST_ARENA_DEBUG__?.setSlotPaused?.(false); window.__QUEST_ARENA_DEBUG__?.triggerUltimate?.(); }"), ("wait", 450)]),
    "tower_3": ("/game", TOWER_START + PICKS(3, 1200) + [("js", "window.__QUEST_ARENA_DEBUG__?.skipToBoss?.();"), ("wait", 1200), ("js", ARENA_ZOOM + PICK_SKILL), ("wait", 500)]),
    "tower_4": ("/game", TOWER_START + PICKS(3, 1200) + LEVER + [("js", WAIT_SLOT), ("wait", 250)]),
})

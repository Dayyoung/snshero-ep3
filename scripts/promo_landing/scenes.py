GOD = "E.player.maxHp = 999999; E.player.hp = 999999; "
NOCHOICE = "E.activeChoice = null; E.activeNpcId = null; try { E.dismissBossCutin(); E.dismissStageClearBanner(); } catch (e) {} "
HIDE_CHAT = "[...document.querySelectorAll('button')].filter(b=>/^(Hide|숨기기|접기|닫기)$/.test(b.innerText.trim())).forEach(b=>b.click()); "
PICK_SKILL = "const bs=[...document.querySelectorAll('button')].filter(b=>/NEW (PASSIVE|TIER)|TIER \\d|신규|패시브|티어/.test(b.innerText)); if(bs[0]) bs[0].click(); return bs.length;"
SETTLE = ("wait", 6500)  # let intro episode banner fade out


def tp(x, y, extra=""):
    return GOD + f"E.teleportTo({x},{y}); " + NOCHOICE + extra


def clean():
    return ("js", NOCHOICE + HIDE_CHAT)


SCENES = {
    # ---- Hero / Core ----
    "hero": ("/game", [("js", GOD + "E.unlockAllCompanionsForTest(); E.forceSpawnWorldRaid('iron_golem'); return E.jumpToWorldRaid();"), SETTLE, ("js", NOCHOICE + HIDE_CHAT + "E.setAutoPlay(true);"), ("wait", 2500), clean(), ("wait", 300)]),
    "openworld": ("/game", [("js", tp(70, 130)), SETTLE, clean(), ("wait", 400), ("js", NOCHOICE + "E.enterWorldMapOverview();"), ("wait", 2500)]),
    "village": ("/game", [("js", GOD + "E.unlockElwinHubForTest(); E.enterElwinHub();"), SETTLE, ("js", NOCHOICE + HIDE_CHAT + "E.setZoom(E.getZoom()*0.72);"), ("wait", 5000), clean(), ("wait", 300)]),
    "tower": ("/game", [("js", GOD + "E.resolveChoice('close');"), ("wait", 7000)] + [("js", PICK_SKILL), ("wait", 1400)] * 6 + [("js", PICK_SKILL), ("wait", 450)]),
    "story": ("/game", [("js", "return 1;"), ("wait", 1800)]),
    "party": ("/game", [("js", GOD + "E.unlockAllCompanionsForTest(); E.teleportTo(112,150); " + NOCHOICE), SETTLE, ("js", NOCHOICE + HIDE_CHAT + "E.setJoystickVector(1,0);"), ("wait", 1600), ("js", "E.setJoystickVector(0,0);" + NOCHOICE), ("wait", 500)]),
    # ---- Activities ----
    "mounts": ("/game", [("js", tp(218, 156, "E.mountVehicle('horse');")), SETTLE, clean(), ("wait", 300)]),
    "glider": ("/game", [("js", tp(242, 139)), SETTLE, ("js", "const s=E.getNearVehicleSpot(); E.mountVehicle('paraglider', s||undefined); " + NOCHOICE + HIDE_CHAT), ("wait", 1800)]),
    "fishing": ("/game", [("js", tp(269, 137)), SETTLE, ("js", "const s=E.getNearVehicleSpot(); E.mountVehicle('ship', s||undefined); " + NOCHOICE + HIDE_CHAT), ("wait", 300), ("js", NOCHOICE + "E.castBoatFishing(); return 'cast ' + E.activeVehicle;"), ("wait", 900)]),
    "worldboss": ("/game", [("js", GOD + "E.forceSpawnWorldRaid('flame_dragon'); return E.jumpToWorldRaid();"), SETTLE, clean(), ("wait", 1200)]),
    "siege": ("/game", [SETTLE, ("js", GOD + NOCHOICE + HIDE_CHAT + "E.requestEnterSiegeCastle();"), ("wait", 6000)]),
    # ---- Arcade / Card ----
    "othello": ("/game", [("js", GOD + "E.unlockElwinHubForTest(); E.enterElwinHub();"), SETTLE, ("js", NOCHOICE + HIDE_CHAT + "E.openFacility('arcade');"), ("wait", 800), ("click", "[data-testid=arcade-launch-othello]"), ("wait", 2500)]),
    "card": ("/card", [("wait", 4000)]),
    "slot": ("/game/slot", [("wait", 3000)]),
    "lastwar": ("/game/lastwar", [("wait", 3000)]),
    "slime": ("/game/slime-race", [("wait", 3000)]),
}

#!/usr/bin/env node
/**
 * Real-game automated balance test runner for SNSHero Diablo 2 RPG (/)
 * Uses Playwright headless Chromium against https://dayyoung-macbookpro.tail3717a4.ts.net/
 * and executes real in-game battles via built-in /test slash commands.
 *
 * Usage examples:
 *   node scripts/run_dia_balance_test.mjs --mode=smoke
 *   node scripts/run_dia_balance_test.mjs --mode=full --out=/tmp/baseline.json
 *   node scripts/run_dia_balance_test.mjs --classes=amazon,sorceress --reincs=0,1,2 --eps=4,10,20,30,38,40
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PW_PATH = '/Users/dayyoung/.nvm/versions/node/v22.22.0/lib/node_modules/playwright';
const { chromium } = require(PW_PATH);

const BASE_URL = process.env.DIA_TEST_URL || 'https://dayyoung-macbookpro.tail3717a4.ts.net/game';

const ALL_CLASSES = [
  'amazon',
  'assassin',
  'necromancer',
  'barbarian',
  'paladin',
  'sorceress',
  'druid',
  'warlock',
];

function parseArgs(argv) {
  const opts = {
    mode: 'full',
    classes: ALL_CLASSES,
    reincs: [0, 1, 2],
    eps: null,
    speed: 15,
    trials: 1,
    maxRetries: 2,
    out: null,
    timeoutSec: 30,
    profileFilter: null,
    headful: false,
  };
  for (const a of argv.slice(2)) {
    if (a.startsWith('--mode=')) opts.mode = a.slice(7);
    else if (a.startsWith('--classes=')) opts.classes = a.slice(10).split(',').filter(Boolean);
    else if (a.startsWith('--reincs=')) opts.reincs = a.slice(9).split(',').map((n) => parseInt(n, 10));
    else if (a.startsWith('--eps=')) opts.eps = a.slice(6).split(',').map((n) => parseInt(n, 10));
    else if (a.startsWith('--speed=')) opts.speed = Math.max(1, Math.min(20, parseFloat(a.slice(8))));
    else if (a.startsWith('--trials=')) opts.trials = Math.max(1, parseInt(a.slice(9), 10));
    else if (a.startsWith('--retries=')) opts.maxRetries = Math.max(1, parseInt(a.slice(10), 10));
    else if (a.startsWith('--out=')) opts.out = a.slice(6);
    else if (a.startsWith('--timeout=')) opts.timeoutSec = Math.max(8, parseInt(a.slice(10), 10));
    else if (a.startsWith('--profiles=')) opts.profileFilter = a.slice(11).split(',').filter(Boolean);
    else if (a === '--headful') opts.headful = true;
  }
  return opts;
}

function getLevelForProfile(reinc, ep) {
  if (reinc === 0) {
    if (ep <= 1) return 2;
    if (ep <= 4) return 6;
    if (ep <= 10) return 18;
    if (ep <= 20) return 30;
    if (ep <= 30) return 40;
    if (ep <= 38) return 48;
    return 50;
  }
  if (reinc === 1) {
    if (ep <= 1) return 42;
    if (ep <= 4) return 45;
    if (ep <= 10) return 48;
    if (ep <= 20) return 54;
    if (ep <= 30) return 60;
    if (ep <= 38) return 66;
    return 68;
  }
  // reinc >= 2 (Hell)
  if (ep <= 1) return 70;
  if (ep <= 4) return 72;
  if (ep <= 10) return 76;
  if (ep <= 20) return 80;
  if (ep <= 30) return 84;
  if (ep <= 38) return 87;
  return 88;
}

function buildProfiles(reincs, profileFilter) {
  const all = [];
  if (reincs.includes(0)) {
    all.push({
      id: 'r0_afk',
      reinc: 0,
      label: '환생0(AFK 기본: 제단0/무장비/스탯·스킬 미투자)',
      altar: 'none',
      investBuild: false,
      giveGear: false,
    });
    all.push({
      id: 'r0_build',
      reinc: 0,
      label: '환생0(스탯·스킬 투자: 제단0/무장비)',
      altar: 'none',
      investBuild: true,
      giveGear: false,
    });
  }
  if (reincs.includes(1)) {
    all.push({
      id: 'r1_base',
      reinc: 1,
      label: '환생1(미투자 검증: 제단0/무장비/스탯·스킬 미투자)',
      altar: 'none',
      investBuild: false,
      giveGear: false,
    });
    all.push({
      id: 'r1_noaltar_build',
      reinc: 1,
      label: '환생1(제단필요성 검증: 제단0/무장비/스탯·스킬 투자)',
      altar: 'none',
      investBuild: true,
      giveGear: false,
    });
    all.push({
      id: 'r1_target',
      reinc: 1,
      label: '환생1(목표 기준: 제단50%/무장비/스탯·스킬 투자)',
      altar: 'half',
      investBuild: true,
      giveGear: false,
    });
    all.push({
      id: 'r1_geared',
      reinc: 1,
      label: '환생1(중간장비+제단50%+스탯·스킬 투자)',
      altar: 'half',
      investBuild: true,
      giveGear: true,
    });
  }
  if (reincs.includes(2)) {
    all.push({
      id: 'r2_partial',
      reinc: 2,
      label: '환생2(미달 검증: 제단50%/무장비/스탯·스킬 투자)',
      altar: 'half',
      investBuild: true,
      giveGear: false,
    });
    all.push({
      id: 'r2_noaltar_gear',
      reinc: 2,
      label: '환생2(제단0+풀장비+스탯·스킬 투자)',
      altar: 'none',
      investBuild: true,
      giveGear: true,
    });
    all.push({
      id: 'r2_no_set',
      reinc: 2,
      label: '환생2(제단MAX[세트미각인]+풀장비+스탯·스킬 투자)',
      altar: 'max',
      investBuild: true,
      giveGear: true,
    });
    all.push({
      id: 'r2_no_build',
      reinc: 2,
      label: '환생2(제단FULL+풀장비+스탯·스킬 미투자)',
      altar: 'full',
      investBuild: false,
      giveGear: true,
    });
    all.push({
      id: 'r2_full',
      reinc: 2,
      label: '환생2(목표 기준: 제단MAX+세트각인+풀장비+스탯·스킬 전투자)',
      altar: 'full',
      investBuild: true,
      giveGear: true,
    });
  }
  if (profileFilter && profileFilter.length > 0) {
    return all.filter((p) => profileFilter.includes(p.id));
  }
  return all;
}

async function dismissBlockingOverlays(page) {
  await page.evaluate(() => {
    try {
      localStorage.setItem('snshero_quest_tutorial_field_v1', '1');
      localStorage.setItem('snshero_quest_tutorial_tower_v1', '1');
      localStorage.setItem('snshero_quest_tutorial_v1', JSON.stringify({ field: true, tower: true, done: true }));
      localStorage.setItem('snshero_santa_goblin_event_dismissed_v1', '1');
    } catch {}
    const eventModal = document.querySelector('[data-testid="santa-goblin-event-modal"]');
    if (eventModal) {
      const closeBtn = eventModal.querySelector('button[aria-label*="닫기"], button[aria-label*="Close"], button');
      if (closeBtn && closeBtn.offsetParent !== null) {
        closeBtn.click();
      }
    }
    // Close any skip/close buttons on tutorials or intro modals
    const buttons = Array.from(document.querySelectorAll('button'));
    for (const btn of buttons) {
      const txt = (btn.textContent || '').trim();
      const testId = btn.getAttribute('data-testid') || '';
      if (
        testId.includes('skip') ||
        testId === 'scarecrow-tutorial-skip' ||
        testId === 'quest-start-btn' ||
        testId === 'quest-title-start' ||
        /^(건너뛰기|SKIP|모험 시작|시작하기|PLAY|START)$/i.test(txt)
      ) {
        if (!btn.disabled && btn.offsetParent !== null) {
          btn.click();
        }
      }
    }
  });
}

async function waitForEngineReady(page, maxWaitMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    const ready = await page.evaluate(() => {
      return typeof window.diaCmd === 'function' && typeof window.__getDiaBalanceState === 'function';
    });
    if (ready) {
      await dismissBlockingOverlays(page);
      const st = await page.evaluate(() => window.__getDiaBalanceState?.());
      if (st?.field) {
        // Ensure game is started on EP 1 first
        if (!st.started) {
          await page.evaluate(() => {
            const btn =
              document.querySelector('[data-testid="quest-start-btn"]') ||
              document.querySelector('[data-testid="quest-continue-btn"]') ||
              Array.from(document.querySelectorAll('button')).find((b) =>
                /시작|PLAY|START|이어하기|Continue/i.test((b.textContent || '').trim()),
              );
            if (btn) btn.click();
          });
          await page.waitForTimeout(400);
          await page.evaluate(() => window.diaCmd?.('/test ep 1'));
          await page.waitForTimeout(300);
          await dismissBlockingOverlays(page);
        }
        const st2 = await page.evaluate(() => window.__getDiaBalanceState?.());
        if (st2?.started) return st2;
      }
    }
    await page.waitForTimeout(400);
  }
  throw new Error('Timed out waiting for SNSHero engine & window.diaCmd to initialize.');
}

async function setupProfile(page, classId, level, profile, speed) {
  const preState = await page.evaluate(
    ({ classId, level, profile, speed }) => {
      // Clear any leftover modal/state flags and configure cleanly using /test commands
      window.diaCmd('/test reset_run');
      window.diaCmd('/test clear_gear');
      window.diaCmd(`/test reinc ${profile.reinc}`);
      window.diaCmd(`/test ${classId} ${level}`);
      if (profile.investBuild) {
        window.diaCmd('/test build 0');
      }
      if (profile.giveGear) {
        window.diaCmd('/test item all');
        window.diaCmd('/test autogear');
      }
      window.diaCmd(`/test altar ${profile.altar}`);
      window.diaCmd(`/test speed ${speed}`);
      window.diaCmd('/test auto on');
      return window.__getDiaBalanceState();
    },
    { classId, level, profile, speed },
  );
  // Let React HUD & saveSnapshot sync reincarnation/altarLevels before launching Arena
  await page.waitForTimeout(320);
  return preState;
}

async function runSingleArenaBattle(page, ep, expectedReinc, timeoutWallSec = 30) {
  let mounted = false;
  for (let attempt = 0; attempt < 2 && !mounted; attempt++) {
    await page.evaluate((epNum) => {
      window.diaCmd(`/test arena ${epNum}`);
    }, ep);

    // Wait for arena engine to mount & enter running state
    const mountStart = Date.now();
    while (Date.now() - mountStart < 6000) {
      const st = await page.evaluate(() => {
        const s = window.__getDiaBalanceState?.();
        return s?.arena
          ? { ep: s.arena.episode, reinc: s.arena.reincarnation, status: s.arena.status, elapsed: s.arena.elapsedSec }
          : null;
      });
      if (st && st.ep === ep && (st.status === 'running' || st.status === 'victory' || st.status === 'defeat')) {
        if (st.reinc !== expectedReinc) {
          await page.evaluate((r) => window.diaCmd(`/test reinc ${r}`), expectedReinc);
        }
        mounted = true;
        break;
      }
      await dismissBlockingOverlays(page);
      await page.waitForTimeout(100);
    }
    if (!mounted) {
      await page.waitForTimeout(300);
    }
  }
  if (!mounted) {
    return { status: 'mount_fail', elapsedSec: 0, ep, reincarnation: expectedReinc };
  }

  // Ensure arena autoPlay is ON
  await page.evaluate(() => window.diaCmd('/test auto on'));

  const pollStart = Date.now();
  let lastSnapshot = null;
  let lastRootSnap = null;
  let maxElapsed = -1;
  let stuckTicks = 0;

  while (Date.now() - pollStart < timeoutWallSec * 1000) {
    const snap = await page.evaluate(() => {
      // Auto-skip tutorial or auto-pick arena level-up skill choice if paused
      const scSkip = document.querySelector('[data-testid="scarecrow-tutorial-skip"]');
      if (scSkip && scSkip instanceof HTMLElement) scSkip.click();
      const tutSkip = document.querySelector('[data-testid="quest-tutorial-skip"], [data-testid*="tutorial-skip"]');
      if (tutSkip && tutSkip instanceof HTMLElement) tutSkip.click();
      const choiceBtn = document.querySelector('[data-testid^="quest-arena-choice-"]');
      if (choiceBtn && choiceBtn instanceof HTMLElement) choiceBtn.click();
      const closeBtns = document.querySelectorAll('button');
      for (const b of closeBtns) {
        const t = (b.textContent || '').trim();
        if (/^(확인|계속|닫기|OK|Continue|Skip|건너뛰기)$/i.test(t) && b.getAttribute('data-testid')?.includes('tutorial')) {
          b.click();
        }
      }
      return window.__getDiaBalanceState?.();
    });

    if (snap?.arena) {
      lastSnapshot = snap.arena;
      lastRootSnap = snap;
      if (snap.arena.status === 'victory' || snap.arena.status === 'defeat') {
        break;
      }
      if (snap.arena.elapsedSec > maxElapsed) {
        maxElapsed = snap.arena.elapsedSec;
        stuckTicks = 0;
      } else {
        stuckTicks += 1;
        // If elapsed hasn't moved for ~2.5s, poke auto-pick / dismiss overlays
        if (stuckTicks % 15 === 0) {
          await page.evaluate(() => {
            window.diaCmd('/test auto on');
            const anyChoice = document.querySelector('[data-testid^="quest-arena-choice-"]');
            if (anyChoice && anyChoice instanceof HTMLElement) anyChoice.click();
            const actClose = document.querySelector('[data-testid="quest-act-boss-dismiss"]');
            if (actClose && actClose instanceof HTMLElement) actClose.click();
          });
        }
      }
    } else if (lastSnapshot && lastSnapshot.elapsedSec > 0) {
      // Arena unmounted right after victory/defeat callback fired — read exact recorded result first!
      const exactRes = await page.evaluate(() => window.__DIA_LAST_ARENA_RESULT__ || null);
      const isWin = exactRes
        ? exactRes.status === 'victory'
        : Boolean(lastSnapshot.bossSpawned && lastSnapshot.bossHp <= 0);
      lastSnapshot = { ...lastSnapshot, status: isWin ? 'victory' : 'defeat', unmounted: true, exactResult: Boolean(exactRes) };
      break;
    }

    await page.waitForTimeout(120);
  }

  // Wait briefly & close post-battle modals (victory/defeat/cutin) before next battle
  const arenaRes = lastSnapshot || { status: 'no_arena' };
  const finalStatus =
    arenaRes.status === 'victory' || arenaRes.status === 'defeat' ? arenaRes.status : 'timeout';

  await page.evaluate(() => {
    // Return cleanly via dismissing any victory/defeat overlays
    const btns = Array.from(document.querySelectorAll('button'));
    for (const b of btns) {
      const txt = (b.textContent || '').trim();
      const parentTxt = (b.closest('[role="dialog"]')?.textContent || '').trim();
      if (/환생|reincarnat/i.test(parentTxt) && /확인|ok|confirm/i.test(txt)) continue;
      if (/^(확인|닫기|마을로|계속|재도전|다음|OK|Close|Continue|Retry|Next)$/i.test(txt) && b.offsetParent !== null) {
        b.click();
      }
    }
  });
  await page.waitForTimeout(150);

  // Compute top damage source
  const dmgEntries = Object.entries(arenaRes.damageBySource || {}).sort((a, b) => b[1] - a[1]);
  const topSource = dmgEntries.length > 0 ? `${dmgEntries[0][0]}(${dmgEntries[0][1]})` : null;

  return {
    ep,
    reincarnation: arenaRes.reincarnation ?? expectedReinc,
    titleKo: arenaRes.titleKo || '',
    status: finalStatus,
    elapsedSec: arenaRes.elapsedSec || 0,
    bossSpawned: Boolean(arenaRes.bossSpawned),
    bossHpLeft: arenaRes.bossHp ?? null,
    bossMaxHp: arenaRes.bossMaxHp ?? arenaRes.bossHpCfg ?? null,
    bossName: arenaRes.bossName || '',
    mobHpBase: arenaRes.mobHpBase || 0,
    mobDmgBase: arenaRes.mobDmgBase || 0,
    bossHpCfg: arenaRes.bossHpCfg || 0,
    bossDmgCfg: arenaRes.bossDmgCfg || 0,
    kills: arenaRes.kills || 0,
    hitsTaken: arenaRes.hitsTaken || 0,
    playerHpEnd: arenaRes.playerHp ?? 0,
    playerMaxHp: arenaRes.playerMaxHp ?? 0,
    playerMpEnd: arenaRes.playerMp ?? 0,
    playerMaxMp: arenaRes.playerMaxMp ?? 0,
    minHpPct: arenaRes.minHpPct ?? 100,
    minMpPct: arenaRes.minMpPct ?? 100,
    hpDipCount: arenaRes.hpDipCount ?? 0,
    mpDipCount: arenaRes.mpDipCount ?? 0,
    manaBurns: arenaRes.manaBurns ?? 0,
    hpPotionsLeft: arenaRes.hpPotionsLeft ?? 0,
    mpPotionsLeft: arenaRes.mpPotionsLeft ?? 0,
    playerAtk: arenaRes.playerAtk ?? 0,
    playerArmor: arenaRes.playerArmor ?? 0,
    endUnspentStats: lastRootSnap?.unspentStatPoints ?? null,
    endUnspentSkills: lastRootSnap?.unspentSkillPoints ?? null,
    endActiveBuildId: lastRootSnap?.activeBuildId ?? null,
    lastHitInfo: arenaRes.lastHitInfo || null,
    topDamageSource: topSource,
    damageBySource: arenaRes.damageBySource || {},
  };
}

async function main() {
  const opts = parseArgs(process.argv);
  const eps =
    opts.eps ||
    (opts.mode === 'smoke'
      ? [4, 10]
      : [4, 10, 20, 30, 38, 40]);
  const classes =
    opts.mode === 'smoke' && opts.classes.length === ALL_CLASSES.length
      ? ['paladin', 'sorceress']
      : opts.classes;
  const profiles = buildProfiles(opts.reincs, opts.profileFilter || (opts.mode === 'smoke' ? ['r0_afk', 'r1_target', 'r2_full'] : null));

  console.log(`[BALANCE TEST] URL=${BASE_URL}`);
  console.log(`[BALANCE TEST] mode=${opts.mode} speed=${opts.speed}x classes=${classes.join(',')} profiles=${profiles.map((p) => p.id).join(',')} eps=${eps.join(',')} trials=${opts.trials}`);

  const browser = await chromium.launch({
    headless: !opts.headful,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-sandbox', '--mute-audio'],
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    ignoreHTTPSErrors: true,
    locale: 'ko-KR',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);

  // Block external analytics/ads so tests run fast and deterministically
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (
      /googlesyndication|googletagmanager|google-analytics|doubleclick|adservice|posthog|firebase/i.test(url)
    ) {
      return route.abort();
    }
    return route.continue();
  });

  const results = [];
  const startWall = Date.now();

  try {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      try {
        localStorage.clear();
        sessionStorage.clear();
        localStorage.setItem('snshero_lang', 'ko');
        localStorage.setItem('hero_language', 'ko');
        localStorage.setItem('snshero_quest_tutorial_field_v1', '1');
        localStorage.setItem('snshero_quest_tutorial_tower_v1', '1');
      } catch {}
    });
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await waitForEngineReady(page, 30000);
    console.log('[BALANCE TEST] Engine ready. Running matrix...');

    for (const profile of profiles) {
      for (const classId of classes) {
        let maxClearedEp = 0;
        let sequentialBlocked = false;
        let totalDeathsSeq = 0;
        let seqMaxReachedEp = 0;
        const epSummaries = [];

        for (const ep of eps) {
          const level = getLevelForProfile(profile.reinc, ep);
          let wins = 0;
          let defeats = 0;
          let timeouts = 0;
          let totalElapsed = 0;
          const trialLogs = [];

          for (let t = 0; t < opts.trials; t++) {
            let preState = await setupProfile(page, classId, level, profile, opts.speed);
            let battle = await runSingleArenaBattle(page, ep, profile.reinc, opts.timeoutSec);
            if (battle.status === 'mount_fail' || (battle.status === 'timeout' && battle.elapsedSec === 0)) {
              // Auto-reload once on transient mount stall and retry cleanly
              await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
              await waitForEngineReady(page, 25000);
              preState = await setupProfile(page, classId, level, profile, opts.speed);
              battle = await runSingleArenaBattle(page, ep, profile.reinc, opts.timeoutSec);
            }
            if (battle.status === 'victory') wins += 1;
            else if (battle.status === 'defeat') defeats += 1;
            else timeouts += 1;
            totalElapsed += battle.elapsedSec || 0;
            trialLogs.push({
              trial: t + 1,
              level,
              preStats: preState?.derived || null,
              altarTotalLv: preState?.altarTotalLv || 0,
              equippedCount: preState?.equippedCount || 0,
              imprintedSetCount: preState?.imprintedSetCount || 0,
              ...battle,
            });
          }

          if (!sequentialBlocked) {
            seqMaxReachedEp = ep;
            totalDeathsSeq += defeats;
            if (wins > 0) {
              maxClearedEp = ep;
            } else {
              sequentialBlocked = true;
            }
          }

          const summary = {
            ep,
            level,
            wins,
            defeats,
            timeouts,
            winRatePct: Math.round((wins / opts.trials) * 100),
            avgDeaths: Number((defeats / opts.trials).toFixed(2)),
            avgElapsedSec: Number((totalElapsed / opts.trials).toFixed(2)),
            trials: trialLogs,
          };
          epSummaries.push(summary);

          const sample = trialLogs[0];
          const killer =
            sample.status === 'defeat'
              ? ` killer=${sample.lastHitInfo?.source || sample.topDamageSource || '?'}`
              : sample.status === 'timeout'
                ? ` bossHp=${sample.bossHpLeft}/${sample.bossMaxHp}`
                : '';
          console.log(
            `  [${profile.id}] ${classId.padEnd(11)} EP${String(ep).padStart(2)} Lv${String(level).padStart(2)} R${sample.reincarnation} => ${sample.status.toUpperCase().padEnd(7)} ${String(sample.elapsedSec).padStart(6)}s hp=${sample.playerHpEnd}/${sample.playerMaxHp}(min${sample.minHpPct}%) mp=${sample.playerMpEnd}/${sample.playerMaxMp}(min${sample.minMpPct}%,mb=${sample.manaBurns}) pot=${sample.hpPotionsLeft}/${sample.mpPotionsLeft} bMax=${sample.bossMaxHp} h=${sample.hitsTaken}${killer}`,
          );
        }

        results.push({
          profileId: profile.id,
          profileLabel: profile.label,
          reinc: profile.reinc,
          altar: profile.altar,
          investBuild: profile.investBuild,
          giveGear: profile.giveGear,
          classId,
          maxClearedEp,
          seqMaxReachedEp,
          totalDeathsSeq,
          epSummaries,
        });
      }
    }
  } finally {
    await browser.close();
  }

  const totalSec = Number(((Date.now() - startWall) / 1000).toFixed(1));
  const payload = {
    executedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    durationWallSec: totalSec,
    opts: { mode: opts.mode, classes, reincs: opts.reincs, eps, speed: opts.speed, trials: opts.trials },
    results,
  };

  if (opts.out) {
    fs.mkdirSync(path.dirname(opts.out), { recursive: true });
    fs.writeFileSync(opts.out, JSON.stringify(payload, null, 2), 'utf8');
    console.log(`[BALANCE TEST] Saved JSON -> ${opts.out}`);
  }
  console.log(`[BALANCE TEST] Completed in ${totalSec}s`);
}

main().catch((err) => {
  console.error('[BALANCE TEST] FATAL:', err);
  process.exit(1);
});

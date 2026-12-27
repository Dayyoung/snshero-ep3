import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Flame,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import type { QuestLang } from '../types';
import {
  adjustQuestGold,
  getStandaloneLang,
  persistStandaloneLang,
  readQuestGold,
} from '../standaloneBridge';
import { FacilityHeader, FacilityShell, facilityAction, facilityControl, facilityHud, facilityPanel, facilitySelected } from './FacilityShell';
import { arcadeAudio } from './arcadeAudio';

type HeroId = 'kadan' | 'celia';

interface StageDef {
  stage: number;
  nameKo: string;
  nameEn: string;
  durationSec: number;
  zombieHpBase: number;
  bossHp: number;
  rewardGold: number;
  skyTint: string;
}

const STAGES: StageDef[] = [
  { stage: 1, nameKo: '1단계 · 엘윈 외곽 대교', nameEn: 'Stage 1 · Elwin Bridge', durationSec: 28, zombieHpBase: 26, bossHp: 520, rewardGold: 150, skyTint: 'rgba(18, 28, 48, 0.35)' },
  { stage: 2, nameKo: '2단계 · 불타는 협곡 고속도로', nameEn: 'Stage 2 · Ember Canyon', durationSec: 32, zombieHpBase: 40, bossHp: 920, rewardGold: 240, skyTint: 'rgba(62, 22, 16, 0.35)' },
  { stage: 3, nameKo: '3단계 · 서리 요새 진입로', nameEn: 'Stage 3 · Frost Fortress', durationSec: 36, zombieHpBase: 58, bossHp: 1450, rewardGold: 360, skyTint: 'rgba(12, 42, 68, 0.38)' },
  { stage: 4, nameKo: '4단계 · 흑철 군단 교두보', nameEn: 'Stage 4 · Iron Citadel', durationSec: 40, zombieHpBase: 82, bossHp: 2200, rewardGold: 520, skyTint: 'rgba(38, 12, 54, 0.38)' },
  { stage: 5, nameKo: '5단계 · 심연 군주 최종결전', nameEn: 'Stage 5 · Abyss Overlord', durationSec: 44, zombieHpBase: 112, bossHp: 3200, rewardGold: 750, skyTint: 'rgba(72, 8, 22, 0.42)' },
];

const WEAPON_NAMES = [
  { ko: 'Lv.1 펄스 권총', en: 'Lv.1 Pulse Pistol', color: '#38bdf8' },
  { ko: 'Lv.2 트리플 샷건', en: 'Lv.2 Triple Shotgun', color: '#34d399' },
  { ko: 'Lv.3 헤비 미니건', en: 'Lv.3 Heavy Minigun', color: '#facc15' },
  { ko: 'Lv.4 플라즈마 로켓', en: 'Lv.4 Plasma Rocket', color: '#f472b6' },
];

interface Bullet {
  laneX: number;
  z: number;
  vx: number;
  dmg: number;
  color: string;
  tier: number;
  pierce: number;
}

interface GateObj {
  id: number;
  side: 'left' | 'right'; // -0.5 or +0.5 lane
  z: number;
  op: 'add' | 'mul';
  val: number; // can be negative and upgraded by bullets!
  hitFlash: number;
  consumed: boolean;
}

interface BarrelObj {
  id: number;
  laneX: number;
  z: number;
  hp: number;
  maxHp: number;
  kind: 'explosive' | 'weapon';
  hitFlash: number;
}

interface ZombieObj {
  id: number;
  laneX: number;
  z: number;
  hp: number;
  maxHp: number;
  speed: number;
  isBoss: boolean;
  hitFlash: number;
  bobSeed: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export const QuestLastWarPage: React.FC = () => {
  const [lang, setLang] = useState<QuestLang>(() => getStandaloneLang());
  const isKo = lang === 'ko';
  const isKoRef = useRef<boolean>(isKo);
  isKoRef.current = isKo;
  const [muted, setMuted] = useState(false);
  const [gold, setGold] = useState<number>(() => readQuestGold());
  const [hero, setHero] = useState<HeroId>('kadan');
  const [stageIdx, setStageIdx] = useState<number>(0);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'victory' | 'defeat'>('ready');

  // Live HUD summary synced from canvas game loop
  const [hudStats, setHudStats] = useState({
    squad: 6,
    weaponTier: 0,
    kills: 0,
    score: 0,
    progressPct: 0,
    bossHpPct: null as number | null,
    earnedGold: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const draggingRef = useRef<boolean>(false);

  // Loaded sprite images cache
  const imgsRef = useRef<Record<string, HTMLImageElement>>({});

  // Mutable simulation state
  const simRef = useRef<{
    playerLaneX: number;
    targetLaneX: number;
    squad: number;
    weaponTier: number;
    kills: number;
    score: number;
    elapsed: number;
    roadOffset: number;
    shake: number;
    muzzleFlash: number;
    bossSpawned: boolean;
    nextId: number;
    fireAcc: number;
    gateAcc: number;
    waveAcc: number;
    barrelAcc: number;
    bullets: Bullet[];
    gates: GateObj[];
    barrels: BarrelObj[];
    zombies: ZombieObj[];
    particles: Particle[];
    floats: FloatText[];
    stageDef: StageDef;
    hero: HeroId;
    finished: boolean;
  } | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = isKo
      ? '라스트 워: 서바이벌 — 2.5D 원근 분대 슈터 | SNSHero'
      : 'Last War: Survival — 2.5D Squad Shooter | SNSHero';
    persistStandaloneLang(lang);
  }, [lang, isKo]);

  useEffect(() => {
    arcadeAudio.setMuted(muted);
  }, [muted]);

  // Preload all custom WebP assets
  useEffect(() => {
    const manifest: Record<string, string> = {
      bg: '/quest-assets/minigames/lastwar/lw_bg_highway.webp',
      kadan: '/quest-assets/minigames/lastwar/lw_soldier_blue.webp',
      celia: '/quest-assets/minigames/lastwar/lw_soldier_celia.webp',
      zombie: '/quest-assets/minigames/lastwar/lw_zombie.webp',
      boss: '/quest-assets/minigames/lastwar/lw_boss_titan.webp',
      barrel: '/quest-assets/minigames/lastwar/lw_barrel.webp',
      crate: '/quest-assets/minigames/lastwar/lw_crate_weapon.webp',
    };
    Object.entries(manifest).forEach(([key, src]) => {
      const img = new Image();
      img.src = src;
      imgsRef.current[key] = img;
    });
  }, []);

  // Keyboard bindings
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD') {
        keysRef.current.add(e.code);
      }
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const clearInputs = () => {
      keysRef.current.clear();
      draggingRef.current = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clearInputs);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clearInputs);
    };
  }, []);

  const startStage = useCallback(
    (sIdx: number, chosenHero: HeroId = hero) => {
      arcadeAudio.unlock();
      const stageDef = STAGES[sIdx] || STAGES[0];
      setStageIdx(sIdx);
      setPhase('playing');
      const initialSquad = chosenHero === 'kadan' ? 6 : 5;
      simRef.current = {
        playerLaneX: 0,
        targetLaneX: 0,
        squad: initialSquad,
        weaponTier: 0,
        kills: 0,
        score: 0,
        elapsed: 0,
        roadOffset: 0,
        shake: 0,
        muzzleFlash: 0,
        bossSpawned: false,
        nextId: 1,
        fireAcc: 0,
        gateAcc: 1.4,
        waveAcc: 0.6,
        barrelAcc: 2.1,
        bullets: [],
        gates: [],
        barrels: [],
        zombies: [],
        particles: [],
        floats: [],
        stageDef,
        hero: chosenHero,
        finished: false,
      };
      setHudStats({
        squad: initialSquad,
        weaponTier: 0,
        kills: 0,
        score: 0,
        progressPct: 0,
        bossHpPct: null,
        earnedGold: 0,
      });
    },
    [hero],
  );

  // Main 60FPS 2.5D Perspective Canvas Loop
  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let lastMs = performance.now();
    let hudSyncAcc = 0;

    const project = (laneX: number, z: number, W: number, H: number) => {
      const horizonY = H * 0.16;
      const bottomY = H * 0.99;
      const clampedZ = Math.max(0.01, Math.min(1.15, z));
      const persp = Math.pow(clampedZ, 1.52);
      const y = horizonY + persp * (bottomY - horizonY);
      const topHalfW = Math.min(W * 0.14, 78);
      const bottomHalfW = Math.min(W * 0.46, 290);
      const halfW = topHalfW + persp * (bottomHalfW - topHalfW);
      const x = W * 0.5 + laneX * halfW;
      const scale = 0.24 + persp * 0.96;
      return { x, y, halfW, scale, persp };
    };

    const spawnParticles = (x: number, y: number, color: string, count: number, spd = 160) => {
      const s = simRef.current;
      if (!s) return;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const mag = (0.3 + Math.random() * 0.85) * spd;
        s.particles.push({
          x,
          y,
          vx: Math.cos(ang) * mag,
          vy: Math.sin(ang) * mag - 40,
          size: 2.5 + Math.random() * 4.5,
          color,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
        });
      }
    };

    const addFloat = (x: number, y: number, text: string, color: string) => {
      const s = simRef.current;
      if (!s) return;
      s.floats.push({ x, y, text, color, life: 0.85 });
    };

    const loop = (now: number) => {
      const s = simRef.current;
      if (!s || s.finished) return;
      if (document.hidden) {
        lastMs = now;
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;

      // Keep canvas sharp & responsive (HiDPI up to 2x)
      const cw = canvas.clientWidth || 420;
      const ch = canvas.clientHeight || 640;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(cw * dpr);
      const targetH = Math.round(ch * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = cw;
      const H = ch;
      const playerZ = 0.87;

      // Keyboard steering
      const keySpeed = 2.0;
      if (keysRef.current.has('ArrowLeft') || keysRef.current.has('KeyA')) {
        s.targetLaneX = Math.max(-0.84, s.targetLaneX - keySpeed * dt);
      }
      if (keysRef.current.has('ArrowRight') || keysRef.current.has('KeyD')) {
        s.targetLaneX = Math.min(0.84, s.targetLaneX + keySpeed * dt);
      }
      s.playerLaneX += (s.targetLaneX - s.playerLaneX) * Math.min(1, dt * 16);

      s.elapsed += dt;
      s.roadOffset = (s.roadOffset + dt * 0.62) % 1;
      s.shake = Math.max(0, s.shake - dt * 28);
      s.muzzleFlash = Math.max(0, s.muzzleFlash - dt * 12);

      // --- SPAWN MATH GATES ---
      s.gateAcc += dt;
      if (!s.bossSpawned && s.gateAcc >= 3.4) {
        s.gateAcc = 0;
        const leftIsGood = Math.random() < 0.55;
        const makeGate = (side: 'left' | 'right', good: boolean): GateObj => {
          if (good) {
            const isMul = Math.random() < 0.25 && s.squad < 45;
            return {
              id: s.nextId++,
              side,
              z: 0.06,
              op: isMul ? 'mul' : 'add',
              val: isMul ? 2 : 3 + Math.floor(Math.random() * 6),
              hitFlash: 0,
              consumed: false,
            };
          }
          return {
            id: s.nextId++,
            side,
            z: 0.06,
            op: 'add',
            val: -(2 + Math.floor(Math.random() * 6)),
            hitFlash: 0,
            consumed: false,
          };
        };
        s.gates.push(makeGate('left', leftIsGood));
        s.gates.push(makeGate('right', !leftIsGood));
      }

      // --- SPAWN BARRELS & WEAPON EVOLUTION CRATES ---
      s.barrelAcc += dt;
      if (!s.bossSpawned && s.barrelAcc >= 4.2) {
        s.barrelAcc = 0;
        const isWeaponCrate = s.weaponTier < 3 && Math.random() < 0.48;
        const laneX = (Math.random() < 0.5 ? -0.48 : 0.48) + (Math.random() - 0.5) * 0.14;
        const hp = isWeaponCrate ? 70 + s.stageDef.stage * 35 : 42 + s.stageDef.stage * 22;
        s.barrels.push({
          id: s.nextId++,
          laneX,
          z: 0.08,
          hp,
          maxHp: hp,
          kind: isWeaponCrate ? 'weapon' : 'explosive',
          hitFlash: 0,
        });
      }

      // --- SPAWN ZOMBIE WAVES OR STAGE TITAN BOSS ---
      s.waveAcc += dt;
      if (!s.bossSpawned && s.elapsed >= s.stageDef.durationSec) {
        s.bossSpawned = true;
        s.zombies.push({
          id: s.nextId++,
          laneX: 0,
          z: 0.12,
          hp: s.stageDef.bossHp,
          maxHp: s.stageDef.bossHp,
          speed: 0.052,
          isBoss: true,
          hitFlash: 0,
          bobSeed: 0,
        });
        s.shake = 10;
        arcadeAudio.playExplosion(true);
      } else if (!s.bossSpawned && s.waveAcc >= 1.35) {
        s.waveAcc = 0;
        const count = 2 + Math.min(5, Math.floor(s.elapsed / 6) + Math.floor(s.stageDef.stage * 0.7));
        const clusterCenter = (Math.random() - 0.5) * 1.1;
        for (let i = 0; i < count; i++) {
          const lx = Math.max(-0.82, Math.min(0.82, clusterCenter + (Math.random() - 0.5) * 0.55));
          const hp = Math.round(s.stageDef.zombieHpBase * (0.85 + Math.random() * 0.4));
          s.zombies.push({
            id: s.nextId++,
            laneX: lx,
            z: 0.06 + Math.random() * 0.06,
            hp,
            maxHp: hp,
            speed: 0.14 + Math.random() * 0.035 + s.stageDef.stage * 0.008,
            isBoss: false,
            hitFlash: 0,
            bobSeed: Math.random() * 10,
          });
        }
      }

      // --- SQUAD AUTO-FIRE (Weapon Evolution Tiers 0..3) ---
      const baseFireRate = s.weaponTier === 2 ? 0.095 : s.weaponTier === 3 ? 0.14 : s.weaponTier === 1 ? 0.2 : 0.16;
      const squadFireFactor = Math.max(0.42, 1 - Math.min(24, s.squad) * 0.02);
      s.fireAcc += dt;
      if (s.fireAcc >= baseFireRate * squadFireFactor) {
        s.fireAcc = 0;
        s.muzzleFlash = 1;
        arcadeAudio.playGunshot(s.weaponTier);

        const volleys = Math.min(6, Math.max(1, Math.ceil(s.squad / 4)));
        const dmgBase = (s.hero === 'kadan' ? 14 : 11) + s.weaponTier * 9 + Math.min(35, s.squad * 0.65);

        for (let v = 0; v < volleys; v++) {
          const spreadOffset = (v - (volleys - 1) / 2) * 0.085;
          if (s.weaponTier === 1 || s.hero === 'celia') {
            // Fan spread shot
            for (const ang of [-0.22, 0, 0.22]) {
              s.bullets.push({
                laneX: s.playerLaneX + spreadOffset,
                z: playerZ - 0.04,
                vx: ang,
                dmg: dmgBase * 0.68,
                color: s.hero === 'celia' ? '#2dd4bf' : '#34d399',
                tier: s.weaponTier,
                pierce: 0,
              });
            }
          } else if (s.weaponTier >= 3) {
            // Piercing Plasma Rockets
            s.bullets.push({
              laneX: s.playerLaneX + spreadOffset,
              z: playerZ - 0.04,
              vx: 0,
              dmg: dmgBase * 1.45,
              color: '#f472b6',
              tier: 3,
              pierce: 2,
            });
          } else {
            s.bullets.push({
              laneX: s.playerLaneX + spreadOffset,
              z: playerZ - 0.04,
              vx: 0,
              dmg: dmgBase,
              color: s.weaponTier === 2 ? '#fde047' : '#38bdf8',
              tier: s.weaponTier,
              pierce: 0,
            });
          }
        }
      }

      // --- UPDATE BULLETS & COLLISIONS ---
      const nextBullets: Bullet[] = [];
      for (const b of s.bullets) {
        b.z -= dt * 1.38;
        b.laneX += b.vx * dt;
        if (b.z < 0.05) continue;

        let alive = true;

        // 1. Check Shootable Math Gates (bullets increase gate value live!)
        for (const g of s.gates) {
          if (g.consumed || g.op === 'mul') continue;
          const inSide = g.side === 'left' ? b.laneX < 0 : b.laneX >= 0;
          if (inSide && Math.abs(b.z - g.z) < 0.04) {
            g.val = Math.min(25, g.val + 1);
            g.hitFlash = 0.12;
            const gp = project(g.side === 'left' ? -0.45 : 0.45, g.z, W, H);
            spawnParticles(gp.x, gp.y - 12, g.val >= 0 ? '#38bdf8' : '#fb7185', 2, 70);
            alive = false;
            break;
          }
        }
        if (!alive) continue;

        // 2. Check Barrels & Weapon Crates
        for (let bi = s.barrels.length - 1; bi >= 0; bi--) {
          const br = s.barrels[bi];
          if (Math.abs(b.z - br.z) < 0.055 && Math.abs(b.laneX - br.laneX) < 0.2) {
            br.hp -= b.dmg;
            br.hitFlash = 0.12;
            const bp = project(br.laneX, br.z, W, H);
            spawnParticles(bp.x, bp.y - 14, br.kind === 'weapon' ? '#facc15' : '#fb923c', 3, 95);
            if (br.hp <= 0) {
              s.barrels.splice(bi, 1);
              arcadeAudio.playExplosion(br.kind === 'explosive');
              s.shake = Math.max(s.shake, 7);
              if (br.kind === 'weapon') {
                s.weaponTier = Math.min(3, s.weaponTier + 1);
                s.squad += 2;
                spawnParticles(bp.x, bp.y - 18, '#fde047', 18, 220);
                addFloat(bp.x, bp.y - 30, isKoRef.current ? `무기 진화! ${WEAPON_NAMES[s.weaponTier].ko}` : `UPGRADED! ${WEAPON_NAMES[s.weaponTier].en}`, '#fde047');
              } else {
                // Explosive barrel AoE blast damages nearby zombies!
                spawnParticles(bp.x, bp.y - 18, '#f97316', 24, 260);
                addFloat(bp.x, bp.y - 26, 'BOOM!', '#fb923c');
                for (const zmb of s.zombies) {
                  if (Math.hypot(zmb.laneX - br.laneX, (zmb.z - br.z) * 2.5) < 0.65) {
                    zmb.hp -= 120 + s.stageDef.stage * 45;
                    zmb.hitFlash = 0.16;
                  }
                }
              }
            }
            if (b.pierce > 0) {
              b.pierce -= 1;
            } else {
              alive = false;
              break;
            }
          }
        }
        if (!alive) continue;

        // 3. Check Zombies & Boss
        for (const zmb of s.zombies) {
          const hitW = zmb.isBoss ? 0.38 : 0.16;
          const hitZ = zmb.isBoss ? 0.08 : 0.048;
          if (Math.abs(b.z - zmb.z) < hitZ && Math.abs(b.laneX - zmb.laneX) < hitW) {
            zmb.hp -= b.dmg;
            zmb.hitFlash = 0.1;
            const zp = project(zmb.laneX, zmb.z, W, H);
            spawnParticles(zp.x, zp.y - 18, zmb.isBoss ? '#f43f5e' : '#4ade80', 3, 110);
            if (b.pierce > 0) {
              b.pierce -= 1;
            } else {
              alive = false;
              break;
            }
          }
        }
        if (alive) nextBullets.push(b);
      }
      s.bullets = nextBullets;

      // --- UPDATE GATES ---
      s.gates = s.gates.filter((g) => {
        g.z += dt * 0.21;
        g.hitFlash = Math.max(0, g.hitFlash - dt);
        if (!g.consumed && g.z >= playerZ - 0.03 && g.z <= playerZ + 0.06) {
          const hitSide = g.side === 'left' ? s.playerLaneX < 0.02 : s.playerLaneX >= -0.02;
          if (hitSide) {
            g.consumed = true;
            const before = s.squad;
            if (g.op === 'mul') s.squad = Math.min(80, s.squad * g.val);
            else s.squad = Math.max(0, Math.min(80, s.squad + g.val));
            const positive = s.squad >= before;
            arcadeAudio.playGatePass(positive);
            const pp = project(s.playerLaneX, playerZ, W, H);
            spawnParticles(pp.x, pp.y - 24, positive ? '#38bdf8' : '#ef4444', 14, 180);
            addFloat(
              pp.x,
              pp.y - 42,
              g.op === 'mul' ? `×${g.val} SQUAD!` : `${g.val >= 0 ? '+' : ''}${g.val} SQUAD`,
              positive ? '#7dd3fc' : '#fca5a5',
            );
            // Also consume sibling gate at same z so player doesn't double-trigger
            for (const other of s.gates) {
              if (Math.abs(other.z - g.z) < 0.08) other.consumed = true;
            }
          }
        }
        return !g.consumed && g.z < 1.06;
      });

      // --- UPDATE BARRELS ---
      s.barrels = s.barrels.filter((br) => {
        br.z += dt * 0.2;
        br.hitFlash = Math.max(0, br.hitFlash - dt);
        if (br.z >= playerZ - 0.03 && br.z <= playerZ + 0.05 && Math.abs(br.laneX - s.playerLaneX) < 0.24) {
          if (br.kind === 'weapon') {
            s.weaponTier = Math.min(3, s.weaponTier + 1);
            arcadeAudio.playGatePass(true);
            const pp = project(s.playerLaneX, playerZ, W, H);
            addFloat(pp.x, pp.y - 38, isKoRef.current ? '무기 진화!' : 'WEAPON UP!', '#fde047');
          } else {
            s.squad = Math.max(0, s.squad - 3);
            s.shake = 8;
            arcadeAudio.playExplosion(false);
          }
          return false;
        }
        return br.z < 1.06;
      });

      // --- UPDATE ZOMBIES & CHECK WIN/LOSE ---
      let bossAlive: ZombieObj | null = null;
      const aliveZombies: ZombieObj[] = [];
      for (const zmb of s.zombies) {
        zmb.hitFlash = Math.max(0, zmb.hitFlash - dt);
        if (zmb.hp <= 0) {
          s.kills += 1;
          s.score += zmb.isBoss ? 500 * s.stageDef.stage : 25;
          const zp = project(zmb.laneX, zmb.z, W, H);
          spawnParticles(zp.x, zp.y - 20, zmb.isBoss ? '#fbbf24' : '#22c55e', zmb.isBoss ? 40 : 10, zmb.isBoss ? 310 : 150);
          if (zmb.isBoss) {
            arcadeAudio.playExplosion(true);
            arcadeAudio.playFanfare(true);
            s.finished = true;
            const bonus = s.stageDef.rewardGold + s.squad * 4 + s.kills * 2;
            const nextGold = adjustQuestGold(bonus);
            setGold(nextGold);
            setHudStats({
              squad: s.squad,
              weaponTier: s.weaponTier,
              kills: s.kills,
              score: s.score,
              progressPct: 100,
              bossHpPct: 0,
              earnedGold: bonus,
            });
            setPhase('victory');
            return;
          }
          continue;
        }

        // Move toward player lane subtly
        zmb.z += zmb.speed * dt;
        const steer = Math.max(-0.35, Math.min(0.35, s.playerLaneX - zmb.laneX));
        zmb.laneX += steer * dt * (zmb.isBoss ? 0.3 : 0.45);

        if (zmb.z >= playerZ - 0.035) {
          const hitDist = zmb.isBoss ? 0.5 : 0.25;
          if (Math.abs(zmb.laneX - s.playerLaneX) < hitDist || zmb.isBoss) {
            s.squad = Math.max(0, s.squad - (zmb.isBoss ? 6 : 2));
            s.shake = 9;
            arcadeAudio.playGatePass(false);
            const pp = project(s.playerLaneX, playerZ, W, H);
            spawnParticles(pp.x, pp.y - 16, '#ef4444', 12, 170);
            if (!zmb.isBoss) continue;
            zmb.z = playerZ - 0.14;
          }
        }
        if (zmb.isBoss) bossAlive = zmb;
        if (zmb.z < 1.08) aliveZombies.push(zmb);
      }
      s.zombies = aliveZombies;

      if (s.squad <= 0) {
        s.finished = true;
        arcadeAudio.playFanfare(false);
        const consolation = Math.min(80, Math.floor(s.kills * 1.5));
        if (consolation > 0) {
          const nextGold = adjustQuestGold(consolation);
          setGold(nextGold);
        }
        setHudStats({
          squad: 0,
          weaponTier: s.weaponTier,
          kills: s.kills,
          score: s.score,
          progressPct: Math.min(99, Math.round((s.elapsed / s.stageDef.durationSec) * 100)),
          bossHpPct: bossAlive ? Math.max(0, Math.round((bossAlive.hp / bossAlive.maxHp) * 100)) : null,
          earnedGold: consolation,
        });
        setPhase('defeat');
        return;
      }

      // --- UPDATE PARTICLES & FLOATERS ---
      s.particles = s.particles.filter((p) => {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 380 * dt;
        return p.life > 0;
      });
      s.floats = s.floats.filter((f) => {
        f.life -= dt;
        f.y -= 48 * dt;
        return f.life > 0;
      });

      // ==========================================================
      // RENDER 2.5D TOP-DOWN / QUARTER-VIEW HIGHWAY SCENE
      // ==========================================================
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // 1. Canyon / Fortress Horizon Backdrop Image
      const bgImg = imgsRef.current.bg;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, 0, 0, W, H);
      } else {
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#1e1b33');
        sky.addColorStop(1, '#090d16');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.fillStyle = s.stageDef.skyTint;
      ctx.fillRect(0, 0, W, H);

      // 2. 2.5D Perspective Fortress Bridge Highway Surface
      const pTopL = project(-1, 0.01, W, H);
      const pTopR = project(1, 0.01, W, H);
      const pBotL = project(-1, 1.02, W, H);
      const pBotR = project(1, 1.02, W, H);

      // Parapet outer walls
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(pTopL.x - 10, pTopL.y);
      ctx.lineTo(pTopR.x + 10, pTopR.y);
      ctx.lineTo(pBotR.x + 28, pBotR.y);
      ctx.lineTo(pBotL.x - 28, pBotL.y);
      ctx.closePath();
      ctx.fill();

      // Medieval fortress slate-stone bridge deck (cohesive with Elwin Castle river backdrop)
      const roadGrad = ctx.createLinearGradient(0, pTopL.y, 0, pBotL.y);
      roadGrad.addColorStop(0, '#2a2521');
      roadGrad.addColorStop(0.5, '#3b342d');
      roadGrad.addColorStop(1, '#231f1b');
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(pTopL.x, pTopL.y);
      ctx.lineTo(pTopR.x, pTopR.y);
      ctx.lineTo(pBotR.x, pBotR.y);
      ctx.lineTo(pBotL.x, pBotL.y);
      ctx.closePath();
      ctx.fill();

      // Sculpted bronze-gold fortress bridge curbs
      ctx.strokeStyle = 'rgba(217, 165, 68, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pTopL.x, pTopL.y);
      ctx.lineTo(pBotL.x, pBotL.y);
      ctx.moveTo(pTopR.x, pTopR.y);
      ctx.lineTo(pBotR.x, pBotR.y);
      ctx.stroke();

      // Scrolling perspective stone flagstone courses & center lane guide
      for (let i = 0; i < 10; i++) {
        const z0 = ((i / 10 + s.roadOffset * 0.25) % 1) * 0.96 + 0.03;
        const z1 = Math.min(1.01, z0 + 0.05);
        const a = project(0, z0, W, H);
        const b = project(0, z1, W, H);
        ctx.strokeStyle = 'rgba(250, 240, 215, 0.22)';
        ctx.lineWidth = Math.max(1.5, 3.2 * a.scale);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        // Cross stone bridge course seam + subtle highlight edge
        const seamL = project(-1, z0, W, H);
        const seamR = project(1, z0, W, H);
        ctx.strokeStyle = 'rgba(14, 11, 8, 0.48)';
        ctx.lineWidth = Math.max(1.2, 2 * a.scale);
        ctx.beginPath();
        ctx.moveTo(seamL.x, seamL.y);
        ctx.lineTo(seamR.x, seamR.y);
        ctx.stroke();

        // Staggered ashlar masonry vertical joints
        const stagger = i % 2 === 0 ? -0.48 : 0.48;
        const j0 = project(stagger, z0, W, H);
        const j1 = project(stagger, Math.min(1.01, z0 + 0.095), W, H);
        ctx.strokeStyle = 'rgba(14, 11, 8, 0.32)';
        ctx.lineWidth = Math.max(1, 1.6 * a.scale);
        ctx.beginPath();
        ctx.moveTo(j0.x, j0.y);
        ctx.lineTo(j1.x, j1.y);
        ctx.stroke();
      }

      // 3. Depth-sorted entities (Gates, Barrels, Zombies, Boss) from far (low z) to near (high z)
      type DrawItem = { z: number; draw: () => void };
      const drawList: DrawItem[] = [];

      // Gates
      for (const g of s.gates) {
        drawList.push({
          z: g.z,
          draw: () => {
            const leftEdge = project(g.side === 'left' ? -0.96 : 0.04, g.z, W, H);
            const rightEdge = project(g.side === 'left' ? -0.04 : 0.96, g.z, W, H);
            const gw = Math.max(18, rightEdge.x - leftEdge.x);
            const gh = Math.max(20, 62 * leftEdge.scale);
            const gx = leftEdge.x;
            const gy = leftEdge.y - gh;
            const isPositive = g.op === 'mul' || g.val >= 0;

            ctx.save();
            // Translucent glowing energy glass panel
            const gGrad = ctx.createLinearGradient(gx, gy, gx, gy + gh);
            if (g.hitFlash > 0) {
              gGrad.addColorStop(0, 'rgba(255,255,255,0.88)');
              gGrad.addColorStop(1, 'rgba(253,224,71,0.75)');
            } else if (isPositive) {
              gGrad.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
              gGrad.addColorStop(1, 'rgba(37, 99, 235, 0.45)');
            } else {
              gGrad.addColorStop(0, 'rgba(244, 63, 94, 0.72)');
              gGrad.addColorStop(1, 'rgba(159, 18, 57, 0.45)');
            }
            ctx.fillStyle = gGrad;
            ctx.fillRect(gx, gy, gw, gh);
            ctx.strokeStyle = isPositive ? '#bae6fd' : '#fecdd3';
            ctx.lineWidth = Math.max(1.5, 3 * leftEdge.scale);
            ctx.strokeRect(gx, gy, gw, gh);

            // Metallic side pillars
            ctx.fillStyle = '#e2e8f0';
            const pw = Math.max(3, 6 * leftEdge.scale);
            ctx.fillRect(gx - pw * 0.5, gy - 4, pw, gh + 6);
            ctx.fillRect(gx + gw - pw * 0.5, gy - 4, pw, gh + 6);

            // Gate formula text (crisp dark outline keeps numbers razor-sharp even during yellow/white hit flash)
            const fontPx = Math.max(12, Math.round(28 * leftEdge.scale));
            ctx.font = `900 ${fontPx}px ui-monospace, monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            ctx.lineWidth = Math.max(3, Math.round(5 * leftEdge.scale));
            ctx.strokeStyle = 'rgba(12, 10, 8, 0.92)';
            const label = g.op === 'mul' ? `×${g.val}` : `${g.val >= 0 ? '+' : ''}${g.val}`;
            ctx.strokeText(label, gx + gw * 0.5, gy + gh * 0.52);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(label, gx + gw * 0.5, gy + gh * 0.52);
            ctx.restore();
          },
        });
      }

      // Barrels & Weapon Crates
      for (const br of s.barrels) {
        drawList.push({
          z: br.z,
          draw: () => {
            const p = project(br.laneX, br.z, W, H);
            const sz = 66 * p.scale;
            const img = br.kind === 'weapon' ? imgsRef.current.crate : imgsRef.current.barrel;
            // Ground shadow
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, sz * 0.36, sz * 0.14, 0, 0, Math.PI * 2);
            ctx.fill();

            if (img && img.complete && img.naturalWidth > 0) {
              ctx.save();
              if (br.hitFlash > 0) ctx.filter = 'brightness(2.1)';
              ctx.drawImage(img, p.x - sz * 0.5, p.y - sz * 0.88, sz, sz);
              ctx.restore();
            }
            // HP badge on barrel/crate (dark stroke for high contrast against bright sky/castle)
            const hpLabel = br.kind === 'weapon' ? `WP ${Math.ceil(br.hp)}` : `${Math.ceil(br.hp)}`;
            ctx.save();
            ctx.font = `900 ${Math.max(10, Math.round(14 * p.scale))}px ui-monospace, monospace`;
            ctx.textAlign = 'center';
            ctx.lineJoin = 'round';
            ctx.lineWidth = Math.max(2.5, 3.5 * p.scale);
            ctx.strokeStyle = 'rgba(12, 10, 8, 0.92)';
            ctx.strokeText(hpLabel, p.x, p.y - sz * 0.94);
            ctx.fillStyle = br.kind === 'weapon' ? '#facc15' : '#fef08a';
            ctx.fillText(hpLabel, p.x, p.y - sz * 0.94);
            ctx.restore();
          },
        });
      }

      // Zombies & Titan Boss
      for (const zmb of s.zombies) {
        drawList.push({
          z: zmb.z,
          draw: () => {
            const p = project(zmb.laneX, zmb.z, W, H);
            const sz = (zmb.isBoss ? 154 : 62) * p.scale;
            const hop = Math.abs(Math.sin(s.elapsed * (zmb.isBoss ? 5 : 10) + zmb.bobSeed)) * 6 * p.scale;
            const img = zmb.isBoss ? imgsRef.current.boss : imgsRef.current.zombie;

            ctx.fillStyle = 'rgba(0,0,0,0.48)';
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, sz * 0.35, sz * 0.12, 0, 0, Math.PI * 2);
            ctx.fill();

            if (img && img.complete && img.naturalWidth > 0) {
              ctx.save();
              if (zmb.hitFlash > 0) ctx.filter = 'brightness(2.3)';
              ctx.drawImage(img, p.x - sz * 0.5, p.y - sz * 0.9 - hop, sz, sz);
              ctx.restore();
            }

            // Health bar above enemy
            const bw = zmb.isBoss ? sz * 0.85 : sz * 0.65;
            const bh = zmb.isBoss ? 8 : 4;
            const bx = p.x - bw * 0.5;
            const by = p.y - sz * 0.96 - hop;
            ctx.fillStyle = 'rgba(0,0,0,0.72)';
            ctx.fillRect(bx, by, bw, bh);
            ctx.fillStyle = zmb.isBoss ? '#ef4444' : '#4ade80';
            ctx.fillRect(bx, by, bw * Math.max(0, zmb.hp / zmb.maxHp), bh);
          },
        });
      }

      drawList.sort((a, b) => a.z - b.z);
      for (const item of drawList) item.draw();

      // 4. Bullets & Plasma Lasers
      for (const b of s.bullets) {
        const p = project(b.laneX, b.z, W, H);
        const tail = project(b.laneX - b.vx * 0.02, Math.min(0.95, b.z + 0.045), W, H);
        ctx.save();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = Math.max(2, (b.tier >= 3 ? 6 : 3.5) * p.scale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y - 18 * p.scale);
        ctx.lineTo(p.x, p.y - 18 * p.scale);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y - 18 * p.scale, Math.max(1.8, 3 * p.scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Player Squad Formation (up to 18 custom hero sprites + live squad badge)
      const visualCount = Math.min(18, Math.max(1, s.squad));
      const soldierImg = s.hero === 'celia' ? imgsRef.current.celia : imgsRef.current.kadan;
      const squadAnchor = project(s.playerLaneX, playerZ, W, H);

      for (let i = visualCount - 1; i >= 0; i--) {
        const row = Math.floor(i / 5);
        const colInRow = i % 5;
        const rowLen = Math.min(5, visualCount - row * 5);
        const lx = s.playerLaneX + (colInRow - (rowLen - 1) / 2) * 0.11;
        const lz = playerZ + row * 0.032;
        const sp = project(lx, lz, W, H);
        const sz = 54 * sp.scale;
        const runBob = Math.abs(Math.sin(s.elapsed * 13 + i * 1.1)) * 4;

        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sz * 0.28, sz * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();

        if (soldierImg && soldierImg.complete && soldierImg.naturalWidth > 0) {
          ctx.drawImage(soldierImg, sp.x - sz * 0.5, sp.y - sz * 0.86 - runBob, sz, sz);
        }

        // Muzzle flash on front row soldiers
        if (row === 0 && s.muzzleFlash > 0.2) {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
          ctx.beginPath();
          ctx.arc(sp.x + 4, sp.y - sz * 0.82 - runBob, 7 * s.muzzleFlash, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bold Floating Squad Count Pill
      ctx.save();
      const pillW = 68;
      const pillH = 24;
      const px = squadAnchor.x - pillW * 0.5;
      const py = squadAnchor.y + 8;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(px, py, pillW, pillH);
      ctx.strokeRect(px, py, pillW, pillH);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 13px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`×${s.squad}`, squadAnchor.x, py + pillH * 0.52);
      ctx.restore();

      // 6. Particles & Floating Combat Callouts
      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const f of s.floats) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
        ctx.font = '900 15px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      ctx.restore();

      // Throttled HUD React sync (10Hz)
      hudSyncAcc += dt;
      if (hudSyncAcc >= 0.1) {
        hudSyncAcc = 0;
        setHudStats({
          squad: s.squad,
          weaponTier: s.weaponTier,
          kills: s.kills,
          score: s.score,
          progressPct: Math.min(100, Math.round((s.elapsed / s.stageDef.durationSec) * 100)),
          bossHpPct: bossAlive ? Math.max(0, Math.round((bossAlive.hp / bossAlive.maxHp) * 100)) : null,
          earnedGold: 0,
        });
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase]);

  const handlePointerToLane = (clientX: number) => {
    const canvas = canvasRef.current;
    const s = simRef.current;
    if (!canvas || !s) return;
    const rect = canvas.getBoundingClientRect();
    const norm = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    s.targetLaneX = Math.max(-0.84, Math.min(0.84, norm * 1.15));
  };

  const curStage = STAGES[stageIdx] || STAGES[0];
  const weaponMeta = WEAPON_NAMES[hudStats.weaponTier] || WEAPON_NAMES[0];

  return (
    <FacilityShell slug="lastwar">
      <FacilityHeader
        slug="lastwar"
        lang={lang}
        onLanguageChange={setLang}
        icon={Crosshair}
        title={isKo ? '라스트 워: 서바이벌' : 'Last War: Survival'}
        detail={isKo ? curStage.nameKo : curStage.nameEn}
        gold={{ amount: gold, testId: 'lastwar-gold-display' }}
        sound={{ muted, toggle: () => setMuted((m) => !m) }}
      />

      {/* Main Playfield Container */}
      <main className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        {/* Live Canvas (full height centered arcade viewport) */}
        <div className="relative h-full w-full max-w-[680px] border-x border-[#d5c9bb] bg-[#241c17]">
          <canvas
            ref={canvasRef}
            data-testid="lastwar-canvas"
            onPointerDown={(e) => {
              draggingRef.current = true;
              if (typeof e.currentTarget.setPointerCapture === 'function') {
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore synthetic pointer events without active pointerId
                }
              }
              handlePointerToLane(e.clientX);
            }}
            onPointerMove={(e) => {
              if (draggingRef.current) handlePointerToLane(e.clientX);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            onPointerCancel={() => {
              draggingRef.current = false;
            }}
            onLostPointerCapture={() => {
              draggingRef.current = false;
            }}
            className="block h-full w-full touch-none"
          />

          {/* In-Game Top HUD Overlay */}
          {phase === 'playing' && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-1.5 p-2.5">
              <div className={`${facilityHud} flex items-center justify-between gap-2 px-3 py-1.5 text-xs font-black`}>
                <span className="flex items-center gap-1 text-sky-300">
                  <Shield className="h-3.5 w-3.5" />
                  {isKo ? '분대' : 'SQUAD'} ×{hudStats.squad}
                </span>
                <span className="flex items-center gap-1" style={{ color: weaponMeta.color }}>
                  <Zap className="h-3.5 w-3.5" />
                  {isKo ? weaponMeta.ko : weaponMeta.en}
                </span>
                <span className="flex items-center gap-1 text-emerald-300">
                  <Skull className="h-3.5 w-3.5" />
                  {hudStats.kills}
                </span>
              </div>

              {/* Boss HP Bar OR Stage Progress */}
              {hudStats.bossHpPct !== null ? (
                <div className="rounded-sm border border-rose-500/80 bg-[#28080e]/90 px-3 py-1.5">
                  <div className="mb-1 flex items-center justify-between text-[10px] font-black text-rose-200">
                    <span className="flex items-center gap-1">
                      <Flame className="h-3.5 w-3.5 text-orange-400" />
                      {isKo ? '거대 언데드 타이탄 보스!' : 'GIANT TITAN BOSS!'}
                    </span>
                    <span>{hudStats.bossHpPct}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden bg-black/70">
                    <div
                      className="h-full bg-gradient-to-r from-red-600 to-amber-400 transition-all duration-100"
                      style={{ width: `${hudStats.bossHpPct}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-sm border border-white/10 bg-black/65 px-2.5 py-1 text-[10px] font-bold text-slate-300">
                  <span>{isKo ? '보스까지' : 'BOSS'}</span>
                  <div className="h-2 flex-1 overflow-hidden bg-slate-800">
                    <div
                      className="h-full bg-sky-400 transition-all duration-150"
                      style={{ width: `${hudStats.progressPct}%` }}
                    />
                  </div>
                  <span className="tabular-nums">{hudStats.progressPct}%</span>
                </div>
              )}
            </div>
          )}

          {/* READY / BRIEFING OVERLAY */}
          {phase === 'ready' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center-safe overflow-y-auto bg-[#16100c] p-4">
              {/* Bespoke Google Flow Nano Banana 3 (2K) Elwin Stone Bridge Defense Panorama */}
              <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
                <img
                  src="/dia-assets/ui-vfx/bg_lastwar_bridge.webp"
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#120d0a]/55 via-[#120d0a]/40 to-[#120d0a]/82" />
              </div>
              <div className={`${facilityPanel} relative z-10 w-full max-w-md shrink-0 p-4 sm:p-5`}>
                <div className="text-center">
                  <span className="inline-block text-[10px] font-black text-[#85262c]">
                    {isKo ? '2.5D 생존 아케이드' : '2.5D Survival Arcade'}
                  </span>
                  <h2 className="mt-2 text-lg font-black sm:text-xl">
                    {isKo ? '라스트 워: 엘윈 방어전' : 'LAST WAR: ELWIN DEFENSE'}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#665345]">
                    {isKo ? (
                      <>
                        좌우 드래그<span className="hidden sm:inline">(또는 A/D)</span>로 분대를 조종해 붉은 게이트를 사격해 파란 게이트로 강화하고, 무기 상자를 부숴 화력을 진화시키세요!
                      </>
                    ) : (
                      <>
                        Drag left/right<span className="hidden sm:inline"> (or A/D)</span> to steer your squad! Shoot red gates to flip them blue, smash weapon crates to evolve firepower, and crush the Titan Boss!
                      </>
                    )}
                  </p>
                </div>

                {/* Hero Select */}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="lastwar-hero-kadan"
                    aria-pressed={hero === 'kadan'}
                    onClick={() => setHero('kadan')}
                    className={`flex min-h-[78px] items-center gap-2.5 rounded-sm border p-2 text-left transition ${
                      hero === 'kadan'
                         ? facilitySelected
                         : 'border-[#d5c9bb] hover:border-[#a12f35]'
                    }`}
                  >
                    <img
                      src="/quest-assets/minigames/lastwar/lw_soldier_blue.webp"
                      alt={isKo ? '카단 특공대' : 'Kadan Squad'}
                      className="h-12 w-12 shrink-0 object-contain"
                    />
                    <div className="min-w-0 text-[11px]">
                      <div className="font-black">{isKo ? '카단 특공대' : 'Kadan Squad'}</div>
                      <div className="text-[10px] text-[#665345]">
                        {isKo ? '고화력 집중 라이플' : 'High-DPS Rifle'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="lastwar-hero-celia"
                    aria-pressed={hero === 'celia'}
                    onClick={() => setHero('celia')}
                    className={`flex min-h-[78px] items-center gap-2.5 rounded-sm border p-2 text-left transition ${
                      hero === 'celia'
                         ? facilitySelected
                         : 'border-[#d5c9bb] hover:border-[#a12f35]'
                    }`}
                  >
                    <img
                      src="/quest-assets/minigames/lastwar/lw_soldier_celia.webp"
                      alt={isKo ? '실리아 레인저' : 'Celia Ranger'}
                      className="h-12 w-12 shrink-0 object-contain"
                    />
                    <div className="min-w-0 text-[11px]">
                      <div className="font-black">{isKo ? '실리아 레인저' : 'Celia Ranger'}</div>
                      <div className="text-[10px] text-[#665345]">
                        {isKo ? '광역 3갈래 확산탄' : '3-Way Spread'}
                      </div>
                    </div>
                  </button>
                </div>

                {/* Stage Select (Stages 1~5) */}
                <div className="mt-3">
                  <div className="mb-1.5 text-[10px] font-black">
                    {isKo ? '출격 스테이지 선택 (1~5단계)' : 'SELECT STAGE (1–5)'}
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {STAGES.map((st, idx) => (
                      <button
                        key={st.stage}
                        type="button"
                        data-testid={`lastwar-stage-${st.stage}`}
                        aria-pressed={stageIdx === idx}
                        onClick={() => setStageIdx(idx)}
                        className={`flex min-h-[44px] flex-col items-center justify-center rounded-sm border text-[11px] font-black ${
                          stageIdx === idx
                             ? facilitySelected
                             : 'border-[#d5c9bb] hover:border-[#a12f35]'
                        }`}
                      >
                        <span>ST.{st.stage}</span>
                        <span className="text-[9px] opacity-80">{st.rewardGold}G</span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="lastwar-start-btn"
                  onClick={() => startStage(stageIdx, hero)}
                  className={`${facilityAction} mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 px-2 text-sm font-black`}
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>
                    {isKo
                      ? `스테이지 ${curStage.stage} 출격! (보상 ${curStage.rewardGold}G+)`
                      : `DEPLOY STAGE ${curStage.stage}! (+${curStage.rewardGold}G)`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* VICTORY / DEFEAT RESULT OVERLAY */}
          {(phase === 'victory' || phase === 'defeat') && (
            <div
              data-testid="lastwar-result-modal"
              role="dialog"
              aria-modal="true"
              className="absolute inset-0 z-20 flex items-center justify-center bg-black/82 p-4"
            >
              <div className={`${facilityPanel} max-h-full w-full max-w-sm overflow-y-auto p-5 text-center`}>
                {phase === 'victory' ? (
                  <Trophy className="mx-auto h-12 w-12 text-[#805b24]" />
                ) : (
                  <Swords className="mx-auto h-12 w-12 text-[#a12f35]" />
                )}
                <h2 className="mt-2 text-lg font-black">
                  {phase === 'victory'
                    ? isKo
                      ? `STAGE ${curStage.stage} 보스 격파 승리!`
                      : `STAGE ${curStage.stage} BOSS CLEARED!`
                    : isKo
                      ? '분대 전멸 — 재정비 후 재도전!'
                      : 'SQUAD FALLEN — TRY AGAIN!'}
                </h2>
                <div className={`${facilityHud} mt-3 grid grid-cols-2 gap-2 p-3 text-xs`}>
                  <div>
                    <div className="text-[10px] text-slate-400">{isKo ? '격파 수' : 'KILLS'}</div>
                    <div className="font-black text-emerald-300">{hudStats.kills}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">{isKo ? '획득 골드' : 'GOLD EARNED'}</div>
                    <div className="font-black text-amber-300">+{hudStats.earnedGold}G</div>
                  </div>
                </div>
                <div className="mt-4 flex flex-col gap-2">
                  {phase === 'victory' && stageIdx < STAGES.length - 1 && (
                    <button
                      type="button"
                      data-testid="lastwar-next-stage-btn"
                      onClick={() => startStage(stageIdx + 1, hero)}
                      className={`${facilityAction} flex min-h-[48px] w-full items-center justify-center gap-1.5 px-2 text-xs font-black`}
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>
                        {isKo
                          ? `다음 스테이지 (${stageIdx + 2}단계) 도전`
                          : `Play Next Stage (Stage ${stageIdx + 2})`}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="lastwar-retry-btn"
                    onClick={() => startStage(stageIdx, hero)}
                    className={`${facilityControl} w-full`}
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>{isKo ? '다시 출격하기' : 'Play Again'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </FacilityShell>
  );
};

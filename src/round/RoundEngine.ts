import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { ARENA_RADIUS, buildRedCourtArena, RedCourtArena } from './arenaBuilder';
import {
  animateFighterRig,
  buildIgnisModel,
  buildKadanModel,
  FighterAnimState,
  FighterRig,
} from './characterModels';
import { roundSoundFx } from './soundFx';

export type RoundPhase = 'title' | 'playing' | 'victory' | 'defeat';

export type GestureHintType = 'move' | 'tap' | 'charge' | 'swipe' | 'ultimate';

export interface HudSnapshot {
  phase: RoundPhase;
  kadanStocks: number;
  ignisStocks: number;
  kadanHeat: number;
  ignisHeat: number;
  kadanUlt: number;
  ignisUlt: number;
  kadanCharge: number;
  comboCount: number;
  maxCombo: number;
  matchSeconds: number;
  bannerText: string | null;
  bannerTone: 'kadan' | 'ignis' | 'gold' | 'neutral';
  touchVisual: {
    active: boolean;
    originX: number;
    originY: number;
    currX: number;
    currY: number;
    mode: 'none' | 'drag' | 'charge';
    chargeRatio: number;
  };
  usedGestures: Record<GestureHintType, boolean>;
}

interface FighterRuntime {
  id: 'kadan' | 'ignis';
  rig: FighterRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  facing: number;
  stocks: number;
  heat: number;
  ult: number;
  state: FighterAnimState;
  stateTime: number;
  stateDuration: number;
  comboStep: number;
  comboResetTimer: number;
  attackDidHit: boolean;
  chargeRatio: number;
  invulnTimer: number;
  hitFlash: number;
  respawnTimer: number;
  aiThinkTimer: number;
  aiActionCooldown: number;
  aiStrafeDir: number;
}

interface ActiveVfx {
  mesh: THREE.Object3D;
  vel?: THREE.Vector3;
  age: number;
  maxAge: number;
  scaleFrom?: number;
  scaleTo?: number;
  fadeOut?: boolean;
  spinY?: number;
}

const MAX_STOCKS = 3;
const MOVE_SPEED_KADAN = 6.4;
const MOVE_SPEED_IGNIS = 5.4;

export class RoundEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bokehPass: BokehPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private arena: RedCourtArena;

  private kadan: FighterRuntime;
  private ignis: FighterRuntime;
  private vfxList: ActiveVfx[] = [];
  private vfxGroup: THREE.Group;

  private phase: RoundPhase = 'title';
  private lowSpecMode: boolean;
  private rafId: number | null = null;
  private lastTime = 0;
  private worldTime = 0;
  private matchSeconds = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private cameraTarget = new THREE.Vector3(0, 0.9, 0);
  private cameraCurrentPos = new THREE.Vector3(0, 8.2, 13.8);

  private comboCount = 0;
  private comboDecayTimer = 0;
  private maxCombo = 0;

  private bannerText: string | null = null;
  private bannerTone: 'kadan' | 'ignis' | 'gold' | 'neutral' = 'neutral';
  private bannerTimer = 0;

  // Pure Touch / Pointer Gesture State
  private activePointerId: number | null = null;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private pointerCurrX = 0;
  private pointerCurrY = 0;
  private pointerDownTime = 0;
  private gestureMode: 'none' | 'drag' | 'charge' = 'none';
  private moveInput = new THREE.Vector2(0, 0);
  private usedGestures: Record<GestureHintType, boolean> = {
    move: false,
    tap: false,
    charge: false,
    swipe: false,
    ultimate: false,
  };

  private onHudUpdate: (snap: HudSnapshot) => void;
  private lastHudPush = 0;
  private disposed = false;

  // Shared geometries for fast VFX pooling
  private sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  private ringGeo = new THREE.RingGeometry(0.35, 0.65, 36);
  private slashGeo = new THREE.RingGeometry(0.7, 1.55, 24, 1, -Math.PI * 0.48, Math.PI * 0.96);

  constructor(
    container: HTMLElement,
    lowSpecMode: boolean,
    onHudUpdate: (snap: HudSnapshot) => void
  ) {
    this.container = container;
    this.lowSpecMode = lowSpecMode;
    this.onHudUpdate = onHudUpdate;

    // 1. WebGLRenderer with ACESFilmic Tone Mapping & Soft Shadows
    this.renderer = new THREE.WebGLRenderer({
      antialias: !lowSpecMode,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowSpecMode ? 1.25 : 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Atmospheric Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#14060a');
    this.scene.fog = new THREE.FogExp2('#19070c', 0.028);

    // PBR Environment reflections (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.48;
    pmrem.dispose();

    // 3. Camera
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.8 ? 46 : 38, aspect, 0.5, 85);
    this.camera.position.copy(this.cameraCurrentPos);
    this.camera.lookAt(this.cameraTarget);

    // 4. Red Court Arena & Characters
    this.arena = buildRedCourtArena(this.scene);
    this.vfxGroup = new THREE.Group();
    this.scene.add(this.vfxGroup);

    const kadanRig = buildKadanModel();
    const ignisRig = buildIgnisModel();
    this.scene.add(kadanRig.root);
    this.scene.add(ignisRig.root);

    this.kadan = this.createFighterRuntime('kadan', kadanRig, -2.8, 0.4, Math.PI / 2);
    this.ignis = this.createFighterRuntime('ignis', ignisRig, 2.8, -0.4, -Math.PI / 2);

    // 5. Post-Processing Pipeline (Macro Circular Bokeh DoF + UnrealBloom + OutputPass)
    this.setupPostProcessing();

    // 6. Bind Pointer & Resize Events
    this.bindEvents();

    // Start render loop
    this.lastTime = performance.now();
    this.pushHud(true);
    this.loop(this.lastTime);
  }

  private createFighterRuntime(
    id: 'kadan' | 'ignis',
    rig: FighterRig,
    x: number,
    z: number,
    facing: number
  ): FighterRuntime {
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = facing;
    return {
      id,
      rig,
      pos: new THREE.Vector3(x, 0, z),
      vel: new THREE.Vector3(0, 0, 0),
      facing,
      stocks: MAX_STOCKS,
      heat: 0,
      ult: 0,
      state: 'idle',
      stateTime: 0,
      stateDuration: 0,
      comboStep: 0,
      comboResetTimer: 0,
      attackDidHit: false,
      chargeRatio: 0,
      invulnTimer: 0,
      hitFlash: 0,
      respawnTimer: 0,
      aiThinkTimer: 0.4,
      aiActionCooldown: 0.6,
      aiStrafeDir: 1,
    };
  }

  private setupPostProcessing(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (this.lowSpecMode) {
      this.composer = null;
      this.bokehPass = null;
      this.bloomPass = null;
      return;
    }

    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    composer.setSize(w, h);

    const renderPass = new RenderPass(this.scene, this.camera);
    composer.addPass(renderPass);

    // Strong macro circular bokeh Depth of Field (keeps arena fighters razor sharp while melting background pillars/chandeliers/foreground into soft circular bokeh)
    const bokehPass = new BokehPass(this.scene, this.camera, {
      focus: 14.5,
      aperture: 0.0019,
      maxblur: 0.032,
    });
    composer.addPass(bokehPass);

    // Controlled cinematic bloom (only truly emissive runes, flames, sparks, and candle bokeh glow)
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.25, 0.48, 0.94);
    composer.addPass(bloomPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    this.composer = composer;
    this.bokehPass = bokehPass;
    this.bloomPass = bloomPass;
  }

  public setLowSpecMode(enabled: boolean): void {
    if (this.lowSpecMode === enabled) return;
    this.lowSpecMode = enabled;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, enabled ? 1.25 : 2));
    if (enabled) {
      this.composer = null;
      this.bokehPass = null;
      this.bloomPass = null;
    } else {
      this.setupPostProcessing();
    }
  }

  public startMatch(): void {
    roundSoundFx.unlock();
    this.phase = 'playing';
    this.matchSeconds = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.resetFighter(this.kadan, -2.9, 0.2, Math.PI / 2, MAX_STOCKS);
    this.resetFighter(this.ignis, 2.9, -0.2, -Math.PI / 2, MAX_STOCKS);
    this.clearVfx();
    this.showBanner('FIGHT!', 'gold', 1.25);
    this.pushHud(true);
  }

  private resetFighter(
    f: FighterRuntime,
    x: number,
    z: number,
    facing: number,
    stocks: number
  ): void {
    f.pos.set(x, 0, z);
    f.vel.set(0, 0, 0);
    f.facing = facing;
    f.stocks = stocks;
    f.heat = 0;
    f.ult = f.stocks === MAX_STOCKS ? 0 : Math.min(100, f.ult + 20);
    f.state = 'idle';
    f.stateTime = 0;
    f.stateDuration = 0;
    f.comboStep = 0;
    f.attackDidHit = false;
    f.chargeRatio = 0;
    f.invulnTimer = 1.4;
    f.hitFlash = 0;
    f.respawnTimer = 0;
    f.rig.root.position.copy(f.pos);
    f.rig.root.rotation.y = f.facing;
    f.rig.root.visible = true;
  }

  public triggerUltimate(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.kadan.ult < 100) return false;
    if (this.kadan.state === 'ringout' || this.kadan.state === 'hitstun') return false;

    roundSoundFx.unlock();
    roundSoundFx.playUltimate();
    this.usedGestures.ultimate = true;
    this.kadan.ult = 0;
    this.kadan.state = 'ultimate';
    this.kadan.stateTime = 0;
    this.kadan.stateDuration = 0.65;
    this.kadan.invulnTimer = 0.72;
    this.kadan.attackDidHit = false;
    this.faceTarget(this.kadan, this.ignis);

    this.spawnShockwave(this.kadan.pos.x, this.kadan.pos.z, '#62e4ff', 0.8, 5.2, 0.45);
    this.spawnSparks(this.kadan.pos.x, 1.1, this.kadan.pos.z, '#7beeff', 22, 7.5);
    this.showBanner('FROST-HOLY NOVA!', 'kadan', 1.35);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
    this.pushHud(true);
    return true;
  }

  private showBanner(text: string, tone: 'kadan' | 'ignis' | 'gold' | 'neutral', duration = 1.1): void {
    this.bannerText = text;
    this.bannerTone = tone;
    this.bannerTimer = duration;
  }

  // ---------------------------------------------------------------------------
  // Pure Touch / Pointer Gesture Recognition
  // ---------------------------------------------------------------------------
  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    if (this.activePointerId !== null) return;
    roundSoundFx.unlock();

    this.activePointerId = e.pointerId;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.pointerCurrX = e.clientX;
    this.pointerCurrY = e.clientY;
    this.pointerDownTime = performance.now();
    this.gestureMode = 'none';
    this.moveInput.set(0, 0);

    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without real pointer capture
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.activePointerId !== e.pointerId || this.phase !== 'playing') return;
    this.pointerCurrX = e.clientX;
    this.pointerCurrY = e.clientY;

    const dx = this.pointerCurrX - this.pointerDownX;
    const dy = this.pointerCurrY - this.pointerDownY;
    const dist = Math.hypot(dx, dy);
    const heldMs = performance.now() - this.pointerDownTime;

    // If charging, allow gentle aiming without cancelling unless user drags far
    if (this.gestureMode === 'charge') {
      if (dist > 14) {
        this.kadan.facing = Math.atan2(dx, dy);
      }
      return;
    }

    // Enter smooth drag-move mode when finger drags past threshold
    if (dist > 22 && heldMs > 110) {
      this.gestureMode = 'drag';
      this.usedGestures.move = true;
    }

    if (this.gestureMode === 'drag') {
      const maxR = 68;
      const mag = Math.min(1, dist / maxR);
      const nx = dist > 0.001 ? (dx / dist) * mag : 0;
      const ny = dist > 0.001 ? (dy / dist) * mag : 0;
      this.moveInput.set(nx, ny);
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.activePointerId !== e.pointerId) return;

    const dx = e.clientX - this.pointerDownX;
    const dy = e.clientY - this.pointerDownY;
    const dist = Math.hypot(dx, dy);
    const elapsedMs = Math.max(1, performance.now() - this.pointerDownTime);
    const velocity = dist / elapsedMs;

    if (this.phase === 'playing') {
      if (this.gestureMode === 'charge' || this.kadan.state === 'charge') {
        this.releaseChargeSmash();
      } else if (dist >= 36 && elapsedMs <= 270 && velocity >= 0.22) {
        // Quick Swipe -> Dodge Dash in swipe direction
        this.performDodge(this.kadan, dx / dist, dy / dist);
        this.usedGestures.swipe = true;
      } else if (dist < 28 && elapsedMs < 260) {
        // Quick Tap -> Fast 3-hit Combo Slash
        this.performLightAttack(this.kadan);
        this.usedGestures.tap = true;
      }
    }

    this.activePointerId = null;
    this.gestureMode = 'none';
    this.moveInput.set(0, 0);
    this.pushHud(true);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    this.camera.fov = aspect < 0.8 ? 46 : 38;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(w, h);
    }
  };

  private bindEvents(): void {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('resize', this.handleResize);
  }

  // ---------------------------------------------------------------------------
  // Combat Actions
  // ---------------------------------------------------------------------------
  private faceTarget(actor: FighterRuntime, target: FighterRuntime): void {
    const dx = target.pos.x - actor.pos.x;
    const dz = target.pos.z - actor.pos.z;
    if (dx * dx + dz * dz > 0.001) {
      actor.facing = Math.atan2(dx, dz);
    }
  }

  private performLightAttack(f: FighterRuntime): void {
    if (
      f.state === 'ringout' ||
      f.state === 'hitstun' ||
      f.state === 'ultimate' ||
      f.state === 'smash' ||
      (f.state === 'attack' && f.stateTime < 0.16)
    ) {
      return;
    }

    const opp = f.id === 'kadan' ? this.ignis : this.kadan;
    if (opp.state !== 'ringout') {
      this.faceTarget(f, opp);
    }

    f.comboStep = f.comboResetTimer > 0 ? (f.comboStep + 1) % 3 : 0;
    f.comboResetTimer = 0.85;
    f.state = 'attack';
    f.stateTime = 0;
    f.stateDuration = 0.28;
    f.attackDidHit = false;

    // Slight forward lunge
    const lunge = f.comboStep === 2 ? 4.4 : 2.8;
    f.vel.x += Math.sin(f.facing) * lunge;
    f.vel.z += Math.cos(f.facing) * lunge;

    roundSoundFx.playSlash(f.comboStep);
    this.spawnSlashArc(
      f.pos.x + Math.sin(f.facing) * 0.75,
      1.05,
      f.pos.z + Math.cos(f.facing) * 0.75,
      f.facing,
      f.id === 'kadan' ? '#6be8ff' : '#ff6a18',
      1.0 + f.comboStep * 0.16
    );
  }

  private releaseChargeSmash(): void {
    const f = this.kadan;
    if (f.state !== 'charge') return;
    const power = Math.max(0.25, f.chargeRatio);
    this.usedGestures.charge = true;
    this.faceTarget(f, this.ignis);

    f.state = 'smash';
    f.stateTime = 0;
    f.stateDuration = 0.38;
    f.attackDidHit = false;
    f.vel.x += Math.sin(f.facing) * (5.5 + power * 4.5);
    f.vel.z += Math.cos(f.facing) * (5.5 + power * 4.5);

    roundSoundFx.playSlash(2);
    this.spawnSlashArc(
      f.pos.x + Math.sin(f.facing) * 0.9,
      1.1,
      f.pos.z + Math.cos(f.facing) * 0.9,
      f.facing,
      '#8cf2ff',
      1.35 + power * 0.55
    );
    this.spawnShockwave(f.pos.x, f.pos.z, '#5ee6ff', 0.4, 2.6 + power * 1.4, 0.28);
  }

  private performDodge(f: FighterRuntime, dirX: number, dirZ: number): void {
    if (f.state === 'ringout' || f.state === 'hitstun' || f.state === 'ultimate' || f.state === 'dodge') {
      return;
    }
    f.state = 'dodge';
    f.stateTime = 0;
    f.stateDuration = 0.28;
    f.invulnTimer = 0.34;
    f.facing = Math.atan2(dirX, dirZ);
    f.vel.set(dirX * 13.5, 0, dirZ * 13.5);
    roundSoundFx.playDodge();
    this.spawnSparks(f.pos.x, 0.9, f.pos.z, f.id === 'kadan' ? '#7ceeff' : '#ff9838', 10, 4.5);
    if (f.id === 'kadan') {
      this.showBanner('DODGE!', 'kadan', 0.65);
    }
  }

  private checkAttackHit(attacker: FighterRuntime, defender: FighterRuntime): void {
    if (attacker.attackDidHit || defender.state === 'ringout') return;
    if (defender.invulnTimer > 0) return;

    const isLight = attacker.state === 'attack' && attacker.stateTime >= 0.08 && attacker.stateTime <= 0.22;
    const isSmash = attacker.state === 'smash' && attacker.stateTime >= 0.1 && attacker.stateTime <= 0.28;
    const isUlt = attacker.state === 'ultimate' && attacker.stateTime >= 0.18 && attacker.stateTime <= 0.42;

    if (!isLight && !isSmash && !isUlt) return;

    const dx = defender.pos.x - attacker.pos.x;
    const dz = defender.pos.z - attacker.pos.z;
    const dist = Math.hypot(dx, dz);

    const reach = isUlt ? 4.4 : isSmash ? 2.75 : 2.25;
    if (dist > reach) return;

    // Directional cone check (except Ultimate which is 360° radial)
    if (!isUlt && dist > 0.4) {
      const fx = Math.sin(attacker.facing);
      const fz = Math.cos(attacker.facing);
      const dot = (dx * fx + dz * fz) / dist;
      if (dot < 0.15) return;
    }

    attacker.attackDidHit = true;

    // Damage (Heat %) & Knockback calculation
    let heatGain = 9;
    let baseKb = 5.6;
    let heavy = false;

    if (isUlt) {
      heatGain = 38;
      baseKb = 14.5;
      heavy = true;
    } else if (isSmash) {
      const p = Math.max(0.35, attacker.chargeRatio);
      heatGain = Math.round(16 + p * 18);
      baseKb = 9.2 + p * 6.2;
      heavy = true;
    } else if (attacker.comboStep === 2) {
      heatGain = 15;
      baseKb = 9.0;
      heavy = true;
    } else {
      heatGain = 9 + attacker.comboStep * 2;
      baseKb = 5.2 + attacker.comboStep * 1.1;
    }

    defender.heat = Math.min(300, defender.heat + heatGain);
    attacker.ult = Math.min(100, attacker.ult + (isUlt ? 0 : heavy ? 22 : 12));
    defender.ult = Math.min(100, defender.ult + (heavy ? 14 : 8));

    // Classic Smash scaling: higher Heat % -> dramatically stronger knockback!
    const kbScale = 1 + defender.heat / 68;
    const kbMag = baseKb * kbScale;
    const dirX = dist > 0.01 ? dx / dist : Math.sin(attacker.facing);
    const dirZ = dist > 0.01 ? dz / dist : Math.cos(attacker.facing);

    defender.vel.set(dirX * kbMag, heavy ? 3.2 : 1.2, dirZ * kbMag);
    defender.state = 'hitstun';
    defender.stateTime = 0;
    defender.stateDuration = heavy ? 0.44 : 0.24;
    defender.hitFlash = 1.0;

    // Hitstop, camera shake, VFX, SFX
    this.hitstopTimer = isUlt ? 0.095 : heavy ? 0.065 : 0.028;
    this.shakeIntensity = Math.max(this.shakeIntensity, isUlt ? 0.55 : heavy ? 0.34 : 0.14);
    roundSoundFx.playHit(heavy);

    const hitX = (attacker.pos.x + defender.pos.x) * 0.5;
    const hitZ = (attacker.pos.z + defender.pos.z) * 0.5;
    const color = attacker.id === 'kadan' ? '#7ceeff' : '#ff6a18';
    this.spawnSparks(hitX, 1.1, hitZ, color, heavy ? 18 : 10, heavy ? 7.2 : 4.5);
    if (heavy) {
      this.spawnShockwave(hitX, hitZ, color, 0.35, 3.0, 0.3);
    }

    if (attacker.id === 'kadan') {
      this.comboCount += 1;
      this.comboDecayTimer = 2.4;
      if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;
      if (isSmash) {
        this.showBanner(`SMASH! +${heatGain}%`, 'kadan', 0.95);
      } else if (this.comboCount >= 3) {
        this.showBanner(`${this.comboCount} HIT COMBO!`, 'gold', 0.85);
      }
    } else if (heavy) {
      this.showBanner('INFERNO HIT!', 'ignis', 0.85);
    }
  }

  // ---------------------------------------------------------------------------
  // Ignis Boss AI
  // ---------------------------------------------------------------------------
  private updateIgnisAI(dt: number): void {
    const ai = this.ignis;
    const target = this.kadan;
    if (ai.state === 'ringout' || ai.state === 'hitstun' || ai.state === 'ultimate') return;

    ai.aiThinkTimer -= dt;
    ai.aiActionCooldown -= dt;

    // Continue active attack / smash / dodge
    if (ai.state === 'attack' || ai.state === 'smash' || ai.state === 'dodge') return;

    // Handle Ignis Charge Smash release
    if (ai.state === 'charge') {
      ai.chargeRatio = Math.min(1, ai.stateTime / 0.72);
      this.faceTarget(ai, target);
      if (ai.stateTime >= 0.65) {
        ai.state = 'smash';
        ai.stateTime = 0;
        ai.stateDuration = 0.4;
        ai.attackDidHit = false;
        ai.vel.x += Math.sin(ai.facing) * 8.2;
        ai.vel.z += Math.cos(ai.facing) * 8.2;
        roundSoundFx.playSlash(2);
        this.spawnSlashArc(
          ai.pos.x + Math.sin(ai.facing) * 0.9,
          1.1,
          ai.pos.z + Math.cos(ai.facing) * 0.9,
          ai.facing,
          '#ff5514',
          1.6
        );
        ai.aiActionCooldown = 1.05;
      }
      return;
    }

    const radialDist = Math.hypot(ai.pos.x, ai.pos.z);
    const toTargetX = target.pos.x - ai.pos.x;
    const toTargetZ = target.pos.z - ai.pos.z;
    const dist = Math.hypot(toTargetX, toTargetZ);

    // Priority 1: Stay safe from arena edge!
    if (radialDist > ARENA_RADIUS - 1.95) {
      const inX = -ai.pos.x / Math.max(0.01, radialDist);
      const inZ = -ai.pos.z / Math.max(0.01, radialDist);
      ai.vel.x += (inX * MOVE_SPEED_IGNIS - ai.vel.x) * Math.min(1, dt * 8);
      ai.vel.z += (inZ * MOVE_SPEED_IGNIS - ai.vel.z) * Math.min(1, dt * 8);
      ai.facing = Math.atan2(inX, inZ);
      ai.state = 'move';
      return;
    }

    if (target.state === 'ringout') {
      ai.state = 'idle';
      return;
    }

    // Priority 2: Unleash Ignis Ultimate when full & within range
    if (ai.ult >= 100 && dist < 4.0 && ai.aiActionCooldown <= 0) {
      ai.ult = 0;
      ai.state = 'ultimate';
      ai.stateTime = 0;
      ai.stateDuration = 0.65;
      ai.invulnTimer = 0.65;
      ai.attackDidHit = false;
      roundSoundFx.playUltimate();
      this.spawnShockwave(ai.pos.x, ai.pos.z, '#ff5218', 0.8, 5.0, 0.45);
      this.spawnSparks(ai.pos.x, 1.1, ai.pos.z, '#ff9830', 20, 7.0);
      this.showBanner('IGNIS: BLAZING NOVA!', 'ignis', 1.3);
      ai.aiActionCooldown = 1.4;
      return;
    }

    // Priority 3: Close combat decisions
    if (dist < 2.25 && ai.aiActionCooldown <= 0) {
      const roll = Math.random();
      if (roll < 0.34) {
        // Telegraphed Inferno Charge Smash (gives player chance to Swipe Dodge!)
        ai.state = 'charge';
        ai.stateTime = 0;
        ai.chargeRatio = 0;
        this.faceTarget(ai, target);
      } else if (roll < 0.85) {
        this.performLightAttack(ai);
        ai.aiActionCooldown = 0.62;
      } else {
        // Side evade
        const sideX = -toTargetZ / Math.max(0.01, dist);
        const sideZ = toTargetX / Math.max(0.01, dist);
        this.performDodge(ai, sideX * ai.aiStrafeDir, sideZ * ai.aiStrafeDir);
        ai.aiActionCooldown = 0.7;
      }
      return;
    }

    // Priority 4: Approach & strafe
    if (ai.aiThinkTimer <= 0) {
      ai.aiThinkTimer = 0.55 + Math.random() * 0.55;
      ai.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
    }

    const nx = toTargetX / Math.max(0.01, dist);
    const nz = toTargetZ / Math.max(0.01, dist);
    const strafe = dist < 3.6 ? 0.42 * ai.aiStrafeDir : 0.12 * ai.aiStrafeDir;
    const moveX = nx - nz * strafe;
    const moveZ = nz + nx * strafe;
    const mLen = Math.hypot(moveX, moveZ) || 1;

    ai.vel.x += ((moveX / mLen) * MOVE_SPEED_IGNIS - ai.vel.x) * Math.min(1, dt * 7);
    ai.vel.z += ((moveZ / mLen) * MOVE_SPEED_IGNIS - ai.vel.z) * Math.min(1, dt * 7);
    ai.facing = Math.atan2(toTargetX, toTargetZ);
    ai.state = 'move';
  }

  // ---------------------------------------------------------------------------
  // Physics, Ring-Out & State Updates
  // ---------------------------------------------------------------------------
  private updateFighter(f: FighterRuntime, dt: number): void {
    f.stateTime += dt;
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt * 5.5);
    if (f.comboResetTimer > 0) f.comboResetTimer = Math.max(0, f.comboResetTimer - dt);

    // Handle Ring-Out fall & respawn
    if (f.state === 'ringout') {
      f.vel.y -= 24 * dt;
      f.pos.addScaledVector(f.vel, dt);
      f.respawnTimer -= dt;
      f.rig.contactShadow.visible = false;
      f.rig.auraRing.visible = false;

      if (f.respawnTimer <= 0 && this.phase === 'playing') {
        if (f.stocks > 0) {
          this.resetFighter(f, f.id === 'kadan' ? -1.4 : 1.4, 0, f.id === 'kadan' ? Math.PI / 2 : -Math.PI / 2, f.stocks);
          f.pos.y = 3.2;
          f.rig.contactShadow.visible = true;
          f.rig.auraRing.visible = true;
          this.spawnShockwave(f.pos.x, f.pos.z, f.id === 'kadan' ? '#62e4ff' : '#ff6820', 0.4, 2.4, 0.35);
        }
      }
      f.rig.root.position.copy(f.pos);
      animateFighterRig(f.rig, 'ringout', f.stateTime, this.worldTime, 0, 0, 0, f.hitFlash);
      return;
    }

    // Player touch-hold Charge detection
    if (f.id === 'kadan' && this.phase === 'playing' && this.activePointerId !== null) {
      const heldMs = performance.now() - this.pointerDownTime;
      const dragDist = Math.hypot(this.pointerCurrX - this.pointerDownX, this.pointerCurrY - this.pointerDownY);
      if (
        this.gestureMode === 'none' &&
        heldMs >= 260 &&
        dragDist < 24 &&
        (f.state === 'idle' || f.state === 'move')
      ) {
        this.gestureMode = 'charge';
        f.state = 'charge';
        f.stateTime = 0;
        f.chargeRatio = 0;
        this.faceTarget(f, this.ignis);
      }
    }

    // Update Charge Ratio
    if (f.state === 'charge') {
      f.chargeRatio = Math.min(1, f.stateTime / 0.92);
      f.vel.multiplyScalar(Math.pow(0.05, dt));
    } else if (
      (f.state === 'attack' ||
        f.state === 'smash' ||
        f.state === 'dodge' ||
        f.state === 'ultimate' ||
        f.state === 'hitstun') &&
      f.stateTime >= f.stateDuration
    ) {
      f.state = 'idle';
      f.stateTime = 0;
      f.chargeRatio = 0;
    }

    // Player drag-move velocity
    if (f.id === 'kadan' && this.phase === 'playing' && (f.state === 'idle' || f.state === 'move')) {
      const len = this.moveInput.length();
      if (len > 0.08) {
        const vx = this.moveInput.x * MOVE_SPEED_KADAN;
        const vz = this.moveInput.y * MOVE_SPEED_KADAN;
        f.vel.x += (vx - f.vel.x) * Math.min(1, dt * 12);
        f.vel.z += (vz - f.vel.z) * Math.min(1, dt * 12);
        f.facing = Math.atan2(this.moveInput.x, this.moveInput.y);
        f.state = 'move';
      } else {
        f.state = 'idle';
      }
    }

    // Friction & Gravity
    const friction = f.state === 'hitstun' ? 0.14 : f.state === 'dodge' ? 0.18 : 0.004;
    f.vel.x *= Math.pow(friction, dt);
    f.vel.z *= Math.pow(friction, dt);

    if (f.pos.y > 0 || f.vel.y !== 0) {
      f.vel.y -= 24 * dt;
      f.pos.y += f.vel.y * dt;
      if (f.pos.y <= 0) {
        f.pos.y = 0;
        f.vel.y = 0;
      }
    }

    f.pos.x += f.vel.x * dt;
    f.pos.z += f.vel.z * dt;

    // Check Ring-Out past circular Red Court perimeter!
    const distFromCenter = Math.hypot(f.pos.x, f.pos.z);
    if (distFromCenter > ARENA_RADIUS + 0.18 && this.phase === 'playing') {
      this.triggerRingOut(f);
      return;
    }

    // Apply transform & animation
    f.rig.root.position.copy(f.pos);
    f.rig.root.rotation.y = f.facing;
    f.rig.contactShadow.visible = true;
    f.rig.contactShadow.position.y = Math.max(0.02, 0.025 - f.pos.y);
    const shadowScale = Math.max(0.45, 1 - f.pos.y * 0.18);
    f.rig.contactShadow.scale.setScalar(shadowScale);
    f.rig.auraRing.visible = true;

    // Always keep fighter mesh 100% visible (show invulnerability via bright aura ring shimmer instead of blinking invisible)
    f.rig.bodyPivot.visible = true;
    if (f.invulnTimer > 0) {
      const auraMat = f.rig.auraRing.material as THREE.MeshBasicMaterial;
      auraMat.opacity = 0.65 + 0.3 * Math.sin(this.worldTime * 24);
    }

    const speedNorm = Math.min(1, Math.hypot(f.vel.x, f.vel.z) / MOVE_SPEED_KADAN);
    animateFighterRig(
      f.rig,
      f.state,
      f.stateTime,
      this.worldTime,
      speedNorm,
      f.comboStep,
      f.chargeRatio,
      f.hitFlash
    );
  }

  private resolveFighterSeparation(): void {
    if (this.kadan.state === 'ringout' || this.ignis.state === 'ringout') return;
    const dx = this.ignis.pos.x - this.kadan.pos.x;
    const dz = this.ignis.pos.z - this.kadan.pos.z;
    const dist = Math.hypot(dx, dz);
    const minDist = 1.05;
    if (dist > 0.001 && dist < minDist) {
      const push = (minDist - dist) * 0.5;
      const nx = dx / dist;
      const nz = dz / dist;
      this.kadan.pos.x -= nx * push;
      this.kadan.pos.z -= nz * push;
      this.ignis.pos.x += nx * push;
      this.ignis.pos.z += nz * push;
    }
  }

  private triggerRingOut(f: FighterRuntime): void {
    f.state = 'ringout';
    f.stateTime = 0;
    f.respawnTimer = 1.35;
    f.stocks = Math.max(0, f.stocks - 1);
    f.vel.y = 4.2;

    roundSoundFx.playRingOut();
    this.shakeIntensity = 0.65;
    this.hitstopTimer = 0.09;

    const burstColor = f.id === 'ignis' ? '#62e4ff' : '#ff4c24';
    this.spawnShockwave(f.pos.x, f.pos.z, burstColor, 0.8, 6.0, 0.55);
    this.spawnSparks(f.pos.x, 0.8, f.pos.z, burstColor, 28, 9.5);

    if (f.id === 'ignis') {
      this.showBanner('RING OUT! IGNIS KO!', 'kadan', 1.6);
      if (f.stocks <= 0) {
        this.phase = 'victory';
      }
    } else {
      this.showBanner('RING OUT! KADAN KO!', 'ignis', 1.6);
      if (f.stocks <= 0) {
        this.phase = 'defeat';
      }
    }
    this.pushHud(true);
  }

  // ---------------------------------------------------------------------------
  // 3D VFX Spawners
  // ---------------------------------------------------------------------------
  private spawnSparks(x: number, y: number, z: number, color: string, count: number, speed: number): void {
    const actualCount = this.lowSpecMode ? Math.max(4, Math.floor(count * 0.45)) : count;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 0; i < actualCount; i++) {
      const m = new THREE.Mesh(this.sparkGeo, mat.clone());
      m.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      const vel = new THREE.Vector3(Math.cos(ang) * spd, 1.5 + Math.random() * speed * 0.65, Math.sin(ang) * spd);
      this.vfxGroup.add(m);
      this.vfxList.push({
        mesh: m,
        vel,
        age: 0,
        maxAge: 0.28 + Math.random() * 0.25,
        scaleFrom: 1.2,
        scaleTo: 0.05,
        fadeOut: true,
      });
    }
  }

  private spawnShockwave(x: number, z: number, color: string, fromS: number, toS: number, duration: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.ringGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.08, z);
    this.vfxGroup.add(m);
    this.vfxList.push({
      mesh: m,
      age: 0,
      maxAge: duration,
      scaleFrom: fromS,
      scaleTo: toS,
      fadeOut: true,
    });
  }

  private spawnSlashArc(x: number, y: number, z: number, facing: number, color: string, scale: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.slashGeo, mat);
    m.position.set(x, y, z);
    m.rotation.set(Math.PI / 2 + 0.12, 0, -facing + Math.PI / 2);
    this.vfxGroup.add(m);
    this.vfxList.push({
      mesh: m,
      age: 0,
      maxAge: 0.2,
      scaleFrom: scale * 0.75,
      scaleTo: scale * 1.35,
      fadeOut: true,
      spinY: 5.5,
    });
  }

  private updateVfx(dt: number): void {
    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const v = this.vfxList[i];
      v.age += dt;
      const t = Math.min(1, v.age / v.maxAge);
      if (v.vel) {
        v.vel.y -= 14 * dt;
        v.mesh.position.addScaledVector(v.vel, dt);
      }
      if (v.scaleFrom !== undefined && v.scaleTo !== undefined) {
        const s = v.scaleFrom + (v.scaleTo - v.scaleFrom) * t;
        v.mesh.scale.setScalar(s);
      }
      if (v.spinY) {
        v.mesh.rotation.z += v.spinY * dt;
      }
      if (v.fadeOut) {
        const mesh = v.mesh as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, 1 - t);
      }
      if (v.age >= v.maxAge) {
        this.vfxGroup.remove(v.mesh);
        const mesh = v.mesh as THREE.Mesh;
        if (mesh.material && !Array.isArray(mesh.material)) {
          mesh.material.dispose();
        }
        this.vfxList.splice(i, 1);
      }
    }
  }

  private clearVfx(): void {
    for (const v of this.vfxList) {
      this.vfxGroup.remove(v.mesh);
    }
    this.vfxList = [];
  }

  // ---------------------------------------------------------------------------
  // Main Animation & Render Loop
  // ---------------------------------------------------------------------------
  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.worldTime += rawDt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
      }
    }

    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= rawDt;
      if (this.comboDecayTimer <= 0) {
        this.comboCount = 0;
      }
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
    } else if (this.phase === 'playing') {
      this.matchSeconds += rawDt;
      this.updateIgnisAI(rawDt);
      this.updateFighter(this.kadan, rawDt);
      this.updateFighter(this.ignis, rawDt);
      this.resolveFighterSeparation();
      this.checkAttackHit(this.kadan, this.ignis);
      this.checkAttackHit(this.ignis, this.kadan);
    } else {
      // Title / Victory / Defeat cinematic idle showcase
      animateFighterRig(this.kadan.rig, 'idle', this.worldTime, this.worldTime, 0, 0, 0, 0);
      animateFighterRig(this.ignis.rig, 'idle', this.worldTime, this.worldTime, 0, 0, 0, 0);
    }

    this.updateVfx(rawDt);

    // Arena danger-rim pulse based on closest fighter to the edge
    const kEdge = Math.hypot(this.kadan.pos.x, this.kadan.pos.z) / ARENA_RADIUS;
    const iEdge = Math.hypot(this.ignis.pos.x, this.ignis.pos.z) / ARENA_RADIUS;
    const dangerLevel = Math.max(0, Math.min(1, (Math.max(kEdge, iEdge) - 0.62) / 0.35));
    this.arena.update(this.worldTime, this.phase === 'playing' ? dangerLevel : 0.25);

    // Dynamic Framing Camera + Auto-Focus Bokeh DoF!
    this.updateCamera(rawDt);

    // Render with Macro Circular Bokeh DoF + Bloom (or lightweight direct render in lowSpecMode)
    if (this.composer && !this.lowSpecMode) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (now - this.lastHudPush >= 60) {
      this.pushHud(false);
      this.lastHudPush = now;
    }
  };

  private updateCamera(dt: number): void {
    const aspect = this.camera.aspect;
    const portraitZoom = aspect < 0.78 ? 1.26 : 1.0;

    if (this.phase === 'title') {
      // Gentle dramatic macro showcase orbit showing both Kadan & Ignis + glowing bokeh background
      const ang = Math.sin(this.worldTime * 0.28) * 0.36;
      const desiredPos = new THREE.Vector3(
        Math.sin(ang) * 12.2 * portraitZoom,
        5.9 * portraitZoom,
        Math.cos(ang) * 12.2 * portraitZoom
      );
      this.cameraCurrentPos.lerp(desiredPos, Math.min(1, dt * 3));
      this.cameraTarget.lerp(new THREE.Vector3(0, 1.05, 0), Math.min(1, dt * 3));
    } else {
      // Dynamic Smash-style framing camera tracking midpoint & separation between Kadan and Ignis
      const kPos = this.kadan.state === 'ringout' ? new THREE.Vector3(0, 0, 0) : this.kadan.pos;
      const iPos = this.ignis.state === 'ringout' ? new THREE.Vector3(0, 0, 0) : this.ignis.pos;

      const midX = (kPos.x + iPos.x) * 0.45;
      const midZ = (kPos.z + iPos.z) * 0.45;
      const sep = Math.hypot(kPos.x - iPos.x, kPos.z - iPos.z);
      const distFactor = (11.8 + Math.min(4.8, sep * 0.46)) * portraitZoom;

      const desiredPos = new THREE.Vector3(
        midX * 0.55,
        (6.8 + Math.min(2.4, sep * 0.22)) * portraitZoom,
        midZ * 0.45 + distFactor
      );
      this.cameraCurrentPos.lerp(desiredPos, Math.min(1, dt * 5.2));
      this.cameraTarget.lerp(new THREE.Vector3(midX, 0.95, midZ), Math.min(1, dt * 6.5));
    }

    // Apply hit camera shake
    let sx = 0;
    let sy = 0;
    if (this.shakeIntensity > 0.005) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.015, dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(
      this.cameraCurrentPos.x + sx,
      this.cameraCurrentPos.y + sy,
      this.cameraCurrentPos.z
    );
    this.camera.lookAt(this.cameraTarget);

    // Keep BokehPass razor-focused right on the fighters' midpoint so background & foreground bloom into rich circular bokeh!
    if (this.bokehPass) {
      const focusDist = this.camera.position.distanceTo(this.cameraTarget);
      const uniforms = this.bokehPass.uniforms as Record<string, { value: number }>;
      if (uniforms.focus) uniforms.focus.value = focusDist;
      if (uniforms.aperture) uniforms.aperture.value = this.phase === 'title' ? 0.0024 : 0.0018;
      if (uniforms.maxblur) uniforms.maxblur.value = this.phase === 'title' ? 0.04 : 0.03;
    }
  }

  private pushHud(force: boolean): void {
    if (this.disposed) return;
    if (!force && !this.onHudUpdate) return;
    this.onHudUpdate({
      phase: this.phase,
      kadanStocks: this.kadan.stocks,
      ignisStocks: this.ignis.stocks,
      kadanHeat: Math.round(this.kadan.heat),
      ignisHeat: Math.round(this.ignis.heat),
      kadanUlt: Math.round(this.kadan.ult),
      ignisUlt: Math.round(this.ignis.ult),
      kadanCharge: this.kadan.state === 'charge' ? this.kadan.chargeRatio : 0,
      comboCount: this.comboCount,
      maxCombo: this.maxCombo,
      matchSeconds: Math.floor(this.matchSeconds),
      bannerText: this.bannerText,
      bannerTone: this.bannerTone,
      touchVisual: {
        active: this.activePointerId !== null && this.phase === 'playing',
        originX: this.pointerDownX,
        originY: this.pointerDownY,
        currX: this.pointerCurrX,
        currY: this.pointerCurrY,
        mode: this.gestureMode,
        chargeRatio: this.kadan.state === 'charge' ? this.kadan.chargeRatio : 0,
      },
      usedGestures: { ...this.usedGestures },
    });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);

    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('resize', this.handleResize);

    this.clearVfx();
    this.renderer.dispose();
    if (el.parentNode) el.parentNode.removeChild(el);
  }
}

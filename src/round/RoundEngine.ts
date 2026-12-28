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
  updateWeaponTrail,
} from './characterModels';
import {
  createMagmaRockTextures,
  loadOriginalVfxTextures,
  OriginalVfxTextures,
} from './textures';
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
  dragonShieldRemaining: number;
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
  ultTriggeredImpact: boolean;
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
  spinZ?: number;
}

interface DragonShieldZone {
  group: THREE.Group;
  runeRing: THREE.Mesh;
  domeMesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface FallingMeteor {
  group: THREE.Group;
  warningRing: THREE.Mesh;
  targetX: number;
  targetZ: number;
  startPos: THREE.Vector3;
  age: number;
  fallDuration: number;
  impacted: boolean;
}

interface LavaCraterZone {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  burnCooldown: number;
}

const MAX_STOCKS = 3;
const MOVE_SPEED_KADAN = 6.5;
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
  private origVfx: OriginalVfxTextures;
  private magmaTex: { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture };

  private kadan: FighterRuntime;
  private ignis: FighterRuntime;
  private vfxList: ActiveVfx[] = [];
  private vfxGroup: THREE.Group;

  // Authentic SNSHero Original-Game Ultimate Objects
  private dragonShieldZone: DragonShieldZone | null = null;
  private fallingMeteors: FallingMeteor[] = [];
  private lavaCraters: LavaCraterZone[] = [];
  private meteorRainTimer = 0;
  private meteorSpawnAcc = 0;
  private ultCamFocusTimer = 0;
  private ultCamTarget = new THREE.Vector3();

  private phase: RoundPhase = 'title';
  private lowSpecMode: boolean;
  private rafId: number | null = null;
  private lastTime = 0;
  private worldTime = 0;
  private matchSeconds = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private cameraTarget = new THREE.Vector3(0, 1.15, 0);
  private cameraCurrentPos = new THREE.Vector3(0, 5.8, 10.6);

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

  // Shared VFX geometries
  private sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  private iceShardGeo = new THREE.ConeGeometry(0.24, 1.45, 5);
  private ringGeo = new THREE.RingGeometry(0.38, 0.72, 42);
  private slashGeo = new THREE.RingGeometry(0.75, 1.68, 28, 1, -Math.PI * 0.52, Math.PI * 1.04);

  constructor(
    container: HTMLElement,
    lowSpecMode: boolean,
    onHudUpdate: (snap: HudSnapshot) => void
  ) {
    this.container = container;
    this.lowSpecMode = lowSpecMode;
    this.onHudUpdate = onHudUpdate;

    // 1. WebGLRenderer with ACESFilmic Tone Mapping & 2048 Soft Shadows
    this.renderer = new THREE.WebGLRenderer({
      antialias: !lowSpecMode,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowSpecMode ? 1.25 : 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Fog & PBR Reflections
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#13050a');
    this.scene.fog = new THREE.FogExp2('#18060c', 0.024);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    // 3. Heroic Fighting-Game Perspective Camera
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.8 ? 43 : 35, aspect, 0.5, 95);
    this.camera.position.copy(this.cameraCurrentPos);
    this.camera.lookAt(this.cameraTarget);

    // 4. Red Court Arena, Original VFX Textures & Sculpted Characters
    this.origVfx = loadOriginalVfxTextures();
    this.magmaTex = createMagmaRockTextures();
    this.arena = buildRedCourtArena(this.scene);
    this.vfxGroup = new THREE.Group();
    this.scene.add(this.vfxGroup);

    const kadanRig = buildKadanModel();
    const ignisRig = buildIgnisModel();
    this.scene.add(kadanRig.root, ignisRig.root);
    this.scene.add(kadanRig.trail.mesh, ignisRig.trail.mesh);

    this.kadan = this.createFighterRuntime('kadan', kadanRig, -2.55, 0.25, Math.PI / 2);
    this.ignis = this.createFighterRuntime('ignis', ignisRig, 2.55, -0.25, -Math.PI / 2);

    // 5. Post-Processing Pipeline (Macro Circular Bokeh DoF + Controlled Bloom + OutputPass)
    this.setupPostProcessing();

    // 6. Bind Pointer & Resize Events
    this.bindEvents();

    // Lightweight test/inspection helper for E2E verification
    (window as unknown as Record<string, unknown>).__ROUND_ENGINE__ = {
      triggerKadanUlt: () => {
        this.kadan.ult = 100;
        return this.triggerUltimate();
      },
      triggerIgnisUlt: () => {
        this.ignis.ult = 100;
        this.castIgnisMeteorSummon();
      },
      getState: () => ({
        phase: this.phase,
        kadanPos: this.kadan.pos.toArray(),
        ignisPos: this.ignis.pos.toArray(),
        kadanHeat: this.kadan.heat,
        ignisHeat: this.ignis.heat,
        kadanStocks: this.kadan.stocks,
        ignisStocks: this.ignis.stocks,
        hasShieldDome: Boolean(this.dragonShieldZone),
        meteors: this.fallingMeteors.length,
        craters: this.lavaCraters.length,
      }),
    };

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
      ultTriggeredImpact: false,
      chargeRatio: 0,
      invulnTimer: 0,
      hitFlash: 0,
      respawnTimer: 0,
      aiThinkTimer: 0.4,
      aiActionCooldown: 0.65,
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

    composer.addPass(new RenderPass(this.scene, this.camera));

    // Distinct macro circular bokeh Depth of Field focused tightly on Kadan & Ignis
    const bokehPass = new BokehPass(this.scene, this.camera, {
      focus: 11.8,
      aperture: 0.00175,
      maxblur: 0.028,
    });
    composer.addPass(bokehPass);

    // Controlled bloom ONLY on emissive sword runes, flames, meteors, shield dome, and candle orbs
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.45, 0.92);
    composer.addPass(bloomPass);

    composer.addPass(new OutputPass());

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
    this.ultCamFocusTimer = 0;
    this.meteorRainTimer = 0;
    this.resetFighter(this.kadan, -2.7, 0.2, Math.PI / 2, MAX_STOCKS);
    this.resetFighter(this.ignis, 2.7, -0.2, -Math.PI / 2, MAX_STOCKS);
    this.clearVfxAndZones();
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
    f.ult = f.stocks === MAX_STOCKS ? 0 : Math.min(100, f.ult + 25);
    f.state = 'idle';
    f.stateTime = 0;
    f.stateDuration = 0;
    f.comboStep = 0;
    f.attackDidHit = false;
    f.ultTriggeredImpact = false;
    f.chargeRatio = 0;
    f.invulnTimer = 1.3;
    f.hitFlash = 0;
    f.respawnTimer = 0;
    f.rig.root.position.copy(f.pos);
    f.rig.root.rotation.y = f.facing;
    f.rig.root.visible = true;
    f.rig.bodyPivot.visible = true;
  }

  // ---------------------------------------------------------------------------
  // Authentic Original-Game ULTIMATES
  // 1) Kadan: 용의 숨결 (Dragon's Breath) — Giant Planted Snowflake Shield + 3.8s Barrier Dome
  // 2) Ignis: 운석 소환 (Meteor Summon) — 5 Skyfall Magma Meteors + 3s Burning Lava Craters
  // ---------------------------------------------------------------------------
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
    this.kadan.stateDuration = 0.85;
    this.kadan.invulnTimer = 1.1;
    this.kadan.attackDidHit = false;
    this.kadan.ultTriggeredImpact = false;
    this.faceTarget(this.kadan, this.ignis);

    this.ultCamFocusTimer = 0.72;
    this.ultCamTarget.copy(this.kadan.pos);
    this.showBanner("DRAGON'S BREATH!", 'kadan', 1.65);
    this.spawnSparks(this.kadan.pos.x, 1.4, this.kadan.pos.z, '#7beeff', 18, 6.2);
    this.pushHud(true);
    return true;
  }

  private spawnDragonShieldSanctuary(x: number, z: number): void {
    // Remove previous shield dome if still active
    if (this.dragonShieldZone) {
      this.vfxGroup.remove(this.dragonShieldZone.group);
      this.dragonShieldZone = null;
    }

    const radius = 3.25;
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);

    // 1. Original SNSHero Rotating Golden Star-Dragon Magic Circle on the stone floor!
    const runeMat = new THREE.MeshBasicMaterial({
      map: this.origVfx.starCircle,
      color: '#bfefff',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const runeRing = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.15, radius * 2.15), runeMat);
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 0.045;
    grp.add(runeRing);

    // 2. Original SNSHero Frost Nova Crystalline Seal beneath
    const frostMat = new THREE.MeshBasicMaterial({
      map: this.origVfx.frostNova,
      color: '#7beeff',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const frostFloor = new THREE.Mesh(new THREE.PlaneGeometry(radius * 1.85, radius * 1.85), frostMat);
    frostFloor.rotation.x = -Math.PI / 2;
    frostFloor.position.y = 0.038;
    grp.add(frostFloor);

    // 3. Translucent 3D Cyan-Gold Protective Energy Barrier Dome (Hemisphere!)
    const domeMat = new THREE.MeshPhysicalMaterial({
      color: '#5ce4ff',
      emissive: new THREE.Color('#2cb8f5'),
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const domeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
      domeMat
    );
    grp.add(domeMesh);

    // Glowing golden meridian ring orbiting the dome rim
    const domeRim = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.075, 10, 48),
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    domeRim.rotation.x = Math.PI / 2;
    domeRim.position.y = 0.09;
    grp.add(domeRim);

    // 4. Giant Planted Original SNSHero Logo Shield Monument (`ult_kadan_shield.webp`)!
    const shieldMat = new THREE.MeshBasicMaterial({
      map: this.origVfx.kadanShield,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shieldMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), shieldMat);
    shieldMesh.position.set(0, 1.12, 0);
    grp.add(shieldMesh);

    // 5. Erupting 3D Crystalline Ice Pillars around the Barrier Perimeter
    this.spawnIceCrystalRing(x, z, radius * 0.85, 8);
    this.spawnShockwave(x, z, '#7beeff', 0.6, 5.8, 0.48);
    this.spawnShockwave(x, z, '#fde047', 0.4, 4.4, 0.42);
    this.spawnSparks(x, 1.0, z, '#7beeff', 26, 8.8);

    this.vfxGroup.add(grp);
    this.dragonShieldZone = {
      group: grp,
      runeRing,
      domeMesh,
      shieldMesh,
      x,
      z,
      radius,
      life: 3.8,
      maxLife: 3.8,
    };

    // Massive Initial Shield-Plant Shockwave knocks Ignis away!
    roundSoundFx.playHit(true);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.58);
    this.hitstopTimer = 0.085;

    if (this.ignis.state !== 'ringout') {
      const dx = this.ignis.pos.x - x;
      const dz = this.ignis.pos.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius + 2.1) {
        this.applyCombatHit(this.kadan, this.ignis, 38, 15.2, true, dx, dz, dist);
      }
    }
  }

  private castIgnisMeteorSummon(): void {
    if (this.phase !== 'playing' || this.ignis.state === 'ringout') return;
    this.ignis.ult = 0;
    this.ignis.state = 'ultimate';
    this.ignis.stateTime = 0;
    this.ignis.stateDuration = 0.9;
    this.ignis.invulnTimer = 0.95;
    this.ignis.attackDidHit = false;
    this.ignis.ultTriggeredImpact = false;
    this.faceTarget(this.ignis, this.kadan);

    roundSoundFx.playUltimate();
    this.ultCamFocusTimer = 0.65;
    this.ultCamTarget.copy(this.ignis.pos);
    this.showBanner('IGNIS: METEOR SUMMON!', 'ignis', 1.65);

    // Roaring crimson-gold flame pillar around Ignis as he raises his blade
    this.spawnShockwave(this.ignis.pos.x, this.ignis.pos.z, '#ff5514', 0.6, 4.5, 0.45);
    this.spawnSparks(this.ignis.pos.x, 1.4, this.ignis.pos.z, '#ff9830', 22, 7.5);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.4);
  }

  private spawnFallingMeteor(targetX: number, targetZ: number): void {
    // Clamp target within playable circular arena
    const d = Math.hypot(targetX, targetZ);
    const maxR = ARENA_RADIUS - 0.9;
    let tx = targetX;
    let tz = targetZ;
    if (d > maxR) {
      tx = (targetX / d) * maxR;
      tz = (targetZ / d) * maxR;
    }

    // Glowing Molten Warning Target Ring on arena floor
    const warnMat = new THREE.MeshBasicMaterial({
      color: '#ff5218',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const warningRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.48, 36), warnMat);
    warningRing.rotation.x = -Math.PI / 2;
    warningRing.position.set(tx, 0.045, tz);
    this.vfxGroup.add(warningRing);

    // Sculpted 3D Magma-Cracked Meteor Boulder + Blazing Flame Tail!
    const mGroup = new THREE.Group();
    const startPos = new THREE.Vector3(tx + (Math.random() - 0.5) * 4.5, 13.5, tz - 3.2);
    mGroup.position.copy(startPos);

    const rockMat = new THREE.MeshStandardMaterial({
      map: this.magmaTex.map,
      emissive: new THREE.Color('#ff6210'),
      emissiveMap: this.magmaTex.emissiveMap,
      emissiveIntensity: 2.2,
      roughness: 0.65,
      metalness: 0.15,
    });
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), rockMat);
    mGroup.add(boulder);

    // Blazing cone flame tail trailing upward along velocity vector
    const tailOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.76, 3.2, 10),
      new THREE.MeshBasicMaterial({
        color: '#ff4800',
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    tailOuter.position.y = 1.65;
    const tailInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 2.3, 8),
      new THREE.MeshBasicMaterial({
        color: '#ffe066',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    tailInner.position.y = 1.15;
    mGroup.add(tailOuter, tailInner);

    this.vfxGroup.add(mGroup);
    this.fallingMeteors.push({
      group: mGroup,
      warningRing,
      targetX: tx,
      targetZ: tz,
      startPos,
      age: 0,
      fallDuration: 0.72,
      impacted: false,
    });
  }

  private spawnLavaCrater(x: number, z: number, radius = 1.75, duration = 3.0): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.origVfx.ignisCrater,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.15, radius * 2.15), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.036, z);
    this.vfxGroup.add(mesh);

    this.lavaCraters.push({
      mesh,
      x,
      z,
      radius,
      life: duration,
      maxLife: duration,
      burnCooldown: 0,
    });
  }

  private isKadanProtectedByShield(): boolean {
    if (!this.dragonShieldZone) return false;
    const d = Math.hypot(
      this.kadan.pos.x - this.dragonShieldZone.x,
      this.kadan.pos.z - this.dragonShieldZone.z
    );
    return d <= this.dragonShieldZone.radius + 0.35;
  }

  private showBanner(text: string, tone: 'kadan' | 'ignis' | 'gold' | 'neutral', duration = 1.15): void {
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
      // Ignore synthetic pointer capture failure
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

    if (this.gestureMode === 'charge') {
      if (dist > 14) {
        this.kadan.facing = Math.atan2(dx, dy);
      }
      return;
    }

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
        this.performDodge(this.kadan, dx / dist, dy / dist);
        this.usedGestures.swipe = true;
      } else if (dist < 28 && elapsedMs < 260) {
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
    this.camera.fov = aspect < 0.8 ? 43 : 35;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.setSize(w, h);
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
  // Combat Actions (Authentic Original-Game Movesets!)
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
      (f.state === 'attack' && f.stateTime < 0.17)
    ) {
      return;
    }

    const opp = f.id === 'kadan' ? this.ignis : this.kadan;
    if (opp.state !== 'ringout') this.faceTarget(f, opp);

    f.comboStep = f.comboResetTimer > 0 ? (f.comboStep + 1) % 3 : 0;
    f.comboResetTimer = 0.9;
    f.state = 'attack';
    f.stateTime = 0;
    f.stateDuration = f.comboStep === 2 ? 0.38 : 0.3;
    f.attackDidHit = false;

    const lunge = f.comboStep === 2 ? 5.2 : 3.2;
    f.vel.x += Math.sin(f.facing) * lunge;
    f.vel.z += Math.cos(f.facing) * lunge;

    roundSoundFx.playSlash(f.comboStep);
    const arcX = f.pos.x + Math.sin(f.facing) * 0.85;
    const arcZ = f.pos.z + Math.cos(f.facing) * 0.85;
    const col = f.id === 'kadan' ? '#6be8ff' : '#ff6818';
    this.spawnSlashArc(arcX, 1.12, arcZ, f.facing, col, 1.05 + f.comboStep * 0.2);

    // Kadan Combo Finisher (Hit 3): Frost-Nova crystalline burst + ice spikes!
    if (f.id === 'kadan' && f.comboStep === 2) {
      this.spawnFrostNovaBurst(arcX, arcZ, 1.85);
    }
  }

  private releaseChargeSmash(): void {
    const f = this.kadan;
    if (f.state !== 'charge') return;
    const power = Math.max(0.3, f.chargeRatio);
    this.usedGestures.charge = true;
    this.faceTarget(f, this.ignis);

    f.state = 'smash';
    f.stateTime = 0;
    f.stateDuration = 0.4;
    f.attackDidHit = false;

    // Original SNSHero Kadan Aegis Charge — piercing dash-through cleave!
    const lunge = 8.2 + power * 5.8;
    f.vel.x += Math.sin(f.facing) * lunge;
    f.vel.z += Math.cos(f.facing) * lunge;

    roundSoundFx.playSlash(2);
    const fxX = f.pos.x + Math.sin(f.facing) * 1.1;
    const fxZ = f.pos.z + Math.cos(f.facing) * 1.1;
    this.spawnSlashArc(fxX, 1.18, fxZ, f.facing, '#fde047', 1.45 + power * 0.65);
    this.spawnShockwave(f.pos.x, f.pos.z, '#62e4ff', 0.45, 3.0 + power * 1.5, 0.32);
    this.spawnIceCrystalRing(fxX, fxZ, 1.35, 5);
    this.showBanner('AEGIS CHARGE!', 'kadan', 0.85);
  }

  private performDodge(f: FighterRuntime, dirX: number, dirZ: number): void {
    if (f.state === 'ringout' || f.state === 'hitstun' || f.state === 'ultimate' || f.state === 'dodge') {
      return;
    }
    f.state = 'dodge';
    f.stateTime = 0;
    f.stateDuration = 0.28;
    f.invulnTimer = 0.38;
    f.facing = Math.atan2(dirX, dirZ);
    f.vel.set(dirX * 14.2, 0, dirZ * 14.2);
    roundSoundFx.playDodge();

    // Check Perfect Dodge for Kadan against incoming Ignis attacks or falling Meteors!
    let perfect = false;
    if (f.id === 'kadan') {
      const oppDist = Math.hypot(this.ignis.pos.x - f.pos.x, this.ignis.pos.z - f.pos.z);
      const ignisStriking =
        (this.ignis.state === 'attack' || this.ignis.state === 'smash' || this.ignis.state === 'charge') &&
        oppDist < 3.6;
      const nearMeteor = this.fallingMeteors.some(
        (m) => !m.impacted && m.age > 0.35 && Math.hypot(m.targetX - f.pos.x, m.targetZ - f.pos.z) < 2.2
      );
      if (ignisStriking || nearMeteor) {
        perfect = true;
        f.ult = Math.min(100, f.ult + 25);
        this.hitstopTimer = 0.055;
        this.spawnShockwave(f.pos.x, f.pos.z, '#fde047', 0.4, 3.2, 0.35);
        this.spawnSparks(f.pos.x, 1.1, f.pos.z, '#7beeff', 18, 6.8);
        this.showBanner('PERFECT DODGE! +25% ULT', 'gold', 1.1);
      } else {
        this.spawnSparks(f.pos.x, 0.9, f.pos.z, '#7ceeff', 10, 4.5);
        this.showBanner('DODGE!', 'kadan', 0.65);
      }
    } else {
      this.spawnSparks(f.pos.x, 0.9, f.pos.z, '#ff9838', 10, 4.5);
    }

    if (!perfect && f.id === 'kadan') {
      this.spawnShockwave(f.pos.x, f.pos.z, '#7ceeff', 0.25, 1.6, 0.22);
    }
  }

  private applyCombatHit(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    heatGain: number,
    baseKb: number,
    heavy: boolean,
    dx: number,
    dz: number,
    dist: number
  ): void {
    // Original SNSHero Dragon's Breath 3.8s Barrier Dome grants Kadan complete invulnerability inside!
    if (defender.id === 'kadan' && this.isKadanProtectedByShield()) {
      this.spawnShockwave(defender.pos.x, defender.pos.z, '#7beeff', 0.5, 2.2, 0.26);
      this.spawnSparks(defender.pos.x, 1.2, defender.pos.z, '#fde047', 12, 5.0);
      this.showBanner('SHIELD BLOCKED!', 'kadan', 0.75);
      roundSoundFx.playDodge();
      return;
    }

    defender.heat = Math.min(300, defender.heat + heatGain);
    attacker.ult = Math.min(100, attacker.ult + (heavy ? 20 : 12));
    defender.ult = Math.min(100, defender.ult + (heavy ? 14 : 8));

    const kbScale = 1 + defender.heat / 66;
    const kbMag = baseKb * kbScale;
    const dirX = dist > 0.01 ? dx / dist : Math.sin(attacker.facing);
    const dirZ = dist > 0.01 ? dz / dist : Math.cos(attacker.facing);

    defender.vel.set(dirX * kbMag, heavy ? 3.5 : 1.35, dirZ * kbMag);
    defender.state = 'hitstun';
    defender.stateTime = 0;
    defender.stateDuration = heavy ? 0.45 : 0.25;
    defender.hitFlash = 1.0;

    this.hitstopTimer = Math.max(this.hitstopTimer, heavy ? 0.068 : 0.028);
    this.shakeIntensity = Math.max(this.shakeIntensity, heavy ? 0.36 : 0.15);
    roundSoundFx.playHit(heavy);

    const hitX = (attacker.pos.x + defender.pos.x) * 0.5;
    const hitZ = (attacker.pos.z + defender.pos.z) * 0.5;
    const color = attacker.id === 'kadan' ? '#7ceeff' : '#ff6818';
    this.spawnSparks(hitX, 1.15, hitZ, color, heavy ? 20 : 11, heavy ? 7.6 : 4.8);
    if (heavy) {
      this.spawnShockwave(hitX, hitZ, color, 0.38, 3.2, 0.32);
    }

    if (attacker.id === 'kadan') {
      this.comboCount += 1;
      this.comboDecayTimer = 2.5;
      if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;
      if (attacker.state === 'smash') {
        this.showBanner(`SMASH! +${heatGain}%`, 'kadan', 0.95);
      } else if (this.comboCount >= 3) {
        this.showBanner(`${this.comboCount} HIT COMBO!`, 'gold', 0.85);
      }
    } else if (heavy) {
      this.showBanner('INFERNO HIT!', 'ignis', 0.85);
    }
  }

  private checkAttackHit(attacker: FighterRuntime, defender: FighterRuntime): void {
    if (attacker.attackDidHit || defender.state === 'ringout') return;
    if (defender.invulnTimer > 0) return;

    const isLight = attacker.state === 'attack' && attacker.stateTime >= 0.08 && attacker.stateTime <= 0.25;
    const isSmash = attacker.state === 'smash' && attacker.stateTime >= 0.09 && attacker.stateTime <= 0.3;

    if (!isLight && !isSmash) return;

    const dx = defender.pos.x - attacker.pos.x;
    const dz = defender.pos.z - attacker.pos.z;
    const dist = Math.hypot(dx, dz);

    const reach = isSmash ? 3.05 : attacker.comboStep === 2 ? 2.7 : 2.4;
    if (dist > reach) return;

    if (dist > 0.45) {
      const fx = Math.sin(attacker.facing);
      const fz = Math.cos(attacker.facing);
      const dot = (dx * fx + dz * fz) / dist;
      if (dot < 0.12) return;
    }

    attacker.attackDidHit = true;

    let heatGain = 9;
    let baseKb = 5.6;
    let heavy = false;

    if (isSmash) {
      const p = Math.max(0.35, attacker.chargeRatio);
      heatGain = Math.round(18 + p * 18);
      baseKb = 9.8 + p * 6.5;
      heavy = true;
    } else if (attacker.comboStep === 2) {
      heatGain = 16;
      baseKb = 9.4;
      heavy = true;
    } else {
      heatGain = 9 + attacker.comboStep * 2;
      baseKb = 5.4 + attacker.comboStep * 1.2;
    }

    // Kadan empowered while fighting inside Dragon's Breath Barrier!
    if (attacker.id === 'kadan' && this.isKadanProtectedByShield()) {
      heatGain = Math.round(heatGain * 1.25);
      baseKb *= 1.18;
    }

    this.applyCombatHit(attacker, defender, heatGain, baseKb, heavy, dx, dz, dist);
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

    if (ai.state === 'attack' || ai.state === 'smash' || ai.state === 'dodge') return;

    // Telegraphed Blazing Wake Charge Smash -> leaves a glowing molten crater!
    if (ai.state === 'charge') {
      ai.chargeRatio = Math.min(1, ai.stateTime / 0.72);
      this.faceTarget(ai, target);
      if (ai.stateTime >= 0.66) {
        ai.state = 'smash';
        ai.stateTime = 0;
        ai.stateDuration = 0.42;
        ai.attackDidHit = false;
        ai.vel.x += Math.sin(ai.facing) * 8.6;
        ai.vel.z += Math.cos(ai.facing) * 8.6;
        roundSoundFx.playSlash(2);
        const fxX = ai.pos.x + Math.sin(ai.facing) * 1.05;
        const fxZ = ai.pos.z + Math.cos(ai.facing) * 1.05;
        this.spawnSlashArc(fxX, 1.15, fxZ, ai.facing, '#ff5514', 1.7);
        this.spawnLavaCrater(fxX, fxZ, 1.35, 2.2);
        ai.aiActionCooldown = 1.05;
      }
      return;
    }

    const radialDist = Math.hypot(ai.pos.x, ai.pos.z);
    const toTargetX = target.pos.x - ai.pos.x;
    const toTargetZ = target.pos.z - ai.pos.z;
    const dist = Math.hypot(toTargetX, toTargetZ);

    // Stay safe from ring-out edge
    if (radialDist > ARENA_RADIUS - 1.9) {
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

    // Cast Ignis Signature Ultimate: Meteor Summon when Ult hits 100%!
    if (ai.ult >= 100 && ai.aiActionCooldown <= 0) {
      this.castIgnisMeteorSummon();
      ai.aiActionCooldown = 1.6;
      return;
    }

    if (dist < 2.35 && ai.aiActionCooldown <= 0) {
      const roll = Math.random();
      if (roll < 0.35) {
        ai.state = 'charge';
        ai.stateTime = 0;
        ai.chargeRatio = 0;
        this.faceTarget(ai, target);
      } else if (roll < 0.85) {
        this.performLightAttack(ai);
        ai.aiActionCooldown = 0.62;
      } else {
        const sideX = -toTargetZ / Math.max(0.01, dist);
        const sideZ = toTargetX / Math.max(0.01, dist);
        this.performDodge(ai, sideX * ai.aiStrafeDir, sideZ * ai.aiStrafeDir);
        ai.aiActionCooldown = 0.72;
      }
      return;
    }

    if (ai.aiThinkTimer <= 0) {
      ai.aiThinkTimer = 0.55 + Math.random() * 0.55;
      ai.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
    }

    const nx = toTargetX / Math.max(0.01, dist);
    const nz = toTargetZ / Math.max(0.01, dist);
    const strafe = dist < 3.6 ? 0.42 * ai.aiStrafeDir : 0.14 * ai.aiStrafeDir;
    const moveX = nx - nz * strafe;
    const moveZ = nz + nx * strafe;
    const mLen = Math.hypot(moveX, moveZ) || 1;

    ai.vel.x += ((moveX / mLen) * MOVE_SPEED_IGNIS - ai.vel.x) * Math.min(1, dt * 7);
    ai.vel.z += ((moveZ / mLen) * MOVE_SPEED_IGNIS - ai.vel.z) * Math.min(1, dt * 7);
    ai.facing = Math.atan2(toTargetX, toTargetZ);
    ai.state = 'move';
  }

  // ---------------------------------------------------------------------------
  // Fighter Physics, Ultimate Impact Triggers & Ring-Out
  // ---------------------------------------------------------------------------
  private updateFighter(f: FighterRuntime, dt: number): void {
    f.stateTime += dt;
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt * 5.5);
    if (f.comboResetTimer > 0) f.comboResetTimer = Math.max(0, f.comboResetTimer - dt);

    if (f.state === 'ringout') {
      f.vel.y -= 24 * dt;
      f.pos.addScaledVector(f.vel, dt);
      f.respawnTimer -= dt;
      f.rig.contactShadow.visible = false;
      f.rig.auraRing.visible = false;

      if (f.respawnTimer <= 0 && this.phase === 'playing' && f.stocks > 0) {
        this.resetFighter(f, f.id === 'kadan' ? -1.4 : 1.4, 0, f.id === 'kadan' ? Math.PI / 2 : -Math.PI / 2, f.stocks);
        f.pos.y = 3.2;
        f.rig.contactShadow.visible = true;
        f.rig.auraRing.visible = true;
        this.spawnShockwave(f.pos.x, f.pos.z, f.id === 'kadan' ? '#62e4ff' : '#ff6820', 0.4, 2.5, 0.35);
      }
      f.rig.root.position.copy(f.pos);
      animateFighterRig(f.rig, 'ringout', f.stateTime, this.worldTime, 0, 0, 0, f.hitFlash);
      updateWeaponTrail(f.rig, false, dt);
      return;
    }

    // Trigger Ultimate climax midpoint moments!
    if (f.state === 'ultimate' && !f.ultTriggeredImpact) {
      if (f.id === 'kadan' && f.stateTime >= 0.38) {
        f.ultTriggeredImpact = true;
        this.spawnDragonShieldSanctuary(f.pos.x, f.pos.z);
      } else if (f.id === 'ignis' && f.stateTime >= 0.36) {
        f.ultTriggeredImpact = true;
        this.meteorRainTimer = 3.2;
        this.meteorSpawnAcc = 0.56; // Immediately call first meteor!
      }
    }

    // Player hold-to-charge detection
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

    if (f.state === 'charge') {
      f.chargeRatio = Math.min(1, f.stateTime / 0.9);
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

    // Ring-Out check past arena radius
    if (Math.hypot(f.pos.x, f.pos.z) > ARENA_RADIUS + 0.18 && this.phase === 'playing') {
      this.triggerRingOut(f);
      return;
    }

    f.rig.root.position.copy(f.pos);
    f.rig.root.rotation.y = f.facing;
    f.rig.contactShadow.visible = true;
    f.rig.contactShadow.position.y = Math.max(0.02, 0.025 - f.pos.y);
    f.rig.contactShadow.scale.setScalar(Math.max(0.45, 1 - f.pos.y * 0.18));
    f.rig.auraRing.visible = true;
    f.rig.bodyPivot.visible = true;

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

    if (f.invulnTimer > 0) {
      const auraMat = f.rig.auraRing.material as THREE.MeshBasicMaterial;
      auraMat.opacity = 0.65 + 0.3 * Math.sin(this.worldTime * 24);
    }

    // Update live 3D weapon ribbon trail during slashes, smashes, and ultimates!
    f.rig.root.updateMatrixWorld(true);
    const emitTrail =
      (f.state === 'attack' && f.stateTime >= 0.04 && f.stateTime <= 0.28) ||
      (f.state === 'smash' && f.stateTime >= 0.04 && f.stateTime <= 0.34) ||
      (f.state === 'ultimate' && f.stateTime >= 0.15);
    updateWeaponTrail(f.rig, emitTrail, dt);
  }

  private updateUltimateZonesAndMeteors(dt: number): void {
    // 1. Update Kadan Dragon's Breath 3D Shield Sanctuary Dome
    if (this.dragonShieldZone) {
      const dz = this.dragonShieldZone;
      dz.life -= dt;
      dz.runeRing.rotation.z += dt * 1.15;
      // Gently face planted shield toward camera
      dz.shieldMesh.lookAt(this.camera.position.x, dz.shieldMesh.position.y, this.camera.position.z);
      const fade = Math.min(1, dz.life / 0.45);
      (dz.domeMesh.material as THREE.MeshPhysicalMaterial).opacity =
        (0.2 + 0.05 * Math.sin(this.worldTime * 6)) * fade;
      (dz.runeRing.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
      (dz.shieldMesh.material as THREE.MeshBasicMaterial).opacity = 0.95 * fade;

      if (dz.life <= 0) {
        this.vfxGroup.remove(dz.group);
        this.dragonShieldZone = null;
      }
    }

    // 2. Spawn Ignis Meteor Summon wave
    if (this.meteorRainTimer > 0 && this.phase === 'playing') {
      this.meteorRainTimer -= dt;
      this.meteorSpawnAcc += dt;
      if (this.meteorSpawnAcc >= 0.56) {
        this.meteorSpawnAcc = 0;
        const spreadX = (Math.random() - 0.5) * 4.2;
        const spreadZ = (Math.random() - 0.5) * 4.2;
        this.spawnFallingMeteor(this.kadan.pos.x + spreadX, this.kadan.pos.z + spreadZ);
      }
    }

    // 3. Update Falling 3D Magma Meteors
    for (let i = this.fallingMeteors.length - 1; i >= 0; i--) {
      const m = this.fallingMeteors[i];
      m.age += dt;
      const t = Math.min(1, m.age / m.fallDuration);
      const eased = t * t; // Gravity acceleration!

      m.group.position.set(
        m.startPos.x + (m.targetX - m.startPos.x) * eased,
        m.startPos.y * (1 - eased) + 0.5 * eased,
        m.startPos.z + (m.targetZ - m.startPos.z) * eased
      );
      m.group.rotation.y += dt * 4.5;
      m.warningRing.scale.setScalar(1.35 - t * 0.55);
      (m.warningRing.material as THREE.MeshBasicMaterial).opacity = 0.4 + t * 0.58;

      if (t >= 1 && !m.impacted) {
        m.impacted = true;
        this.vfxGroup.remove(m.group);
        this.vfxGroup.remove(m.warningRing);
        this.fallingMeteors.splice(i, 1);

        // Meteor Impact Explosion + Burning Lava Crater!
        roundSoundFx.playHit(true);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.44);
        this.spawnShockwave(m.targetX, m.targetZ, '#ff5818', 0.45, 3.8, 0.42);
        this.spawnSparks(m.targetX, 0.8, m.targetZ, '#ff8820', 22, 8.5);
        this.spawnLavaCrater(m.targetX, m.targetZ, 1.85, 3.0);

        if (this.phase === 'playing' && this.kadan.state !== 'ringout' && this.kadan.invulnTimer <= 0) {
          const dx = this.kadan.pos.x - m.targetX;
          const dz = this.kadan.pos.z - m.targetZ;
          const dist = Math.hypot(dx, dz);
          if (dist < 2.15) {
            this.applyCombatHit(this.ignis, this.kadan, 26, 11.8, true, dx, dz, dist);
          }
        }
      }
    }

    // 4. Update Persisting Burning Lava Craters
    for (let i = this.lavaCraters.length - 1; i >= 0; i--) {
      const c = this.lavaCraters[i];
      c.life -= dt;
      c.burnCooldown = Math.max(0, c.burnCooldown - dt);
      const fade = Math.min(1, c.life / 0.55);
      (c.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;

      // Burn Kadan if standing in lava crater (unless protected by Dragon's Breath Shield!)
      if (
        this.phase === 'playing' &&
        c.burnCooldown <= 0 &&
        this.kadan.state !== 'ringout' &&
        this.kadan.invulnTimer <= 0 &&
        !this.isKadanProtectedByShield()
      ) {
        const dx = this.kadan.pos.x - c.x;
        const dz = this.kadan.pos.z - c.z;
        const dist = Math.hypot(dx, dz);
        if (dist < c.radius * 0.85) {
          c.burnCooldown = 0.75;
          this.kadan.heat = Math.min(300, this.kadan.heat + 7);
          this.kadan.hitFlash = 0.7;
          this.spawnSparks(this.kadan.pos.x, 0.6, this.kadan.pos.z, '#ff6818', 7, 4.0);
        }
      }

      if (c.life <= 0) {
        this.vfxGroup.remove(c.mesh);
        (c.mesh.material as THREE.MeshBasicMaterial).dispose();
        this.lavaCraters.splice(i, 1);
      }
    }
  }

  private resolveFighterSeparation(): void {
    if (this.kadan.state === 'ringout' || this.ignis.state === 'ringout') return;
    const dx = this.ignis.pos.x - this.kadan.pos.x;
    const dz = this.ignis.pos.z - this.kadan.pos.z;
    const dist = Math.hypot(dx, dz);
    const minDist = 1.12;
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
    f.vel.y = 4.4;

    roundSoundFx.playRingOut();
    this.shakeIntensity = 0.68;
    this.hitstopTimer = 0.095;

    const burstColor = f.id === 'ignis' ? '#62e4ff' : '#ff4c24';
    this.spawnShockwave(f.pos.x, f.pos.z, burstColor, 0.8, 6.2, 0.58);
    this.spawnSparks(f.pos.x, 0.8, f.pos.z, burstColor, 28, 9.8);

    if (f.id === 'ignis') {
      this.showBanner('RING OUT! IGNIS KO!', 'kadan', 1.6);
      if (f.stocks <= 0) this.phase = 'victory';
    } else {
      this.showBanner('RING OUT! KADAN KO!', 'ignis', 1.6);
      if (f.stocks <= 0) this.phase = 'defeat';
    }
    this.pushHud(true);
  }

  // ---------------------------------------------------------------------------
  // 3D Combat VFX Spawners
  // ---------------------------------------------------------------------------
  private spawnFrostNovaBurst(x: number, z: number, radius: number): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.origVfx.frostNova,
      color: '#9cf2ff',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.05, z);
    this.vfxGroup.add(m);
    this.vfxList.push({
      mesh: m,
      age: 0,
      maxAge: 0.52,
      scaleFrom: 0.45,
      scaleTo: 1.45,
      fadeOut: true,
      spinZ: 1.8,
    });
    this.spawnIceCrystalRing(x, z, radius * 0.72, 6);
  }

  private spawnIceCrystalRing(x: number, z: number, radius: number, count: number): void {
    const actual = this.lowSpecMode ? Math.max(3, Math.floor(count * 0.5)) : count;
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#a8f0ff',
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.92,
    });

    for (let i = 0; i < actual; i++) {
      const a = (i / actual) * Math.PI * 2 + Math.random() * 0.25;
      const shard = new THREE.Mesh(this.iceShardGeo, mat.clone());
      shard.position.set(x + Math.cos(a) * radius, 0.45, z + Math.sin(a) * radius);
      shard.rotation.set(Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42);
      this.vfxGroup.add(shard);
      this.vfxList.push({
        mesh: shard,
        age: 0,
        maxAge: 0.58,
        scaleFrom: 0.35,
        scaleTo: 1.15,
        fadeOut: true,
      });
    }
  }

  private spawnSparks(x: number, y: number, z: number, color: string, count: number, speed: number): void {
    const actualCount = this.lowSpecMode ? Math.max(4, Math.floor(count * 0.45)) : count;
    const baseMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 0; i < actualCount; i++) {
      const m = new THREE.Mesh(this.sparkGeo, baseMat.clone());
      m.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      const vel = new THREE.Vector3(Math.cos(ang) * spd, 1.5 + Math.random() * speed * 0.65, Math.sin(ang) * spd);
      this.vfxGroup.add(m);
      this.vfxList.push({
        mesh: m,
        vel,
        age: 0,
        maxAge: 0.28 + Math.random() * 0.26,
        scaleFrom: 1.25,
        scaleTo: 0.05,
        fadeOut: true,
      });
    }
  }

  private spawnShockwave(x: number, z: number, color: string, fromS: number, toS: number, duration: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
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
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.slashGeo, mat);
    m.position.set(x, y, z);
    m.rotation.set(Math.PI / 2 + 0.14, 0, -facing + Math.PI / 2);
    this.vfxGroup.add(m);
    this.vfxList.push({
      mesh: m,
      age: 0,
      maxAge: 0.22,
      scaleFrom: scale * 0.75,
      scaleTo: scale * 1.4,
      fadeOut: true,
      spinY: 6.2,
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
      if (v.spinY) v.mesh.rotation.z += v.spinY * dt;
      if (v.spinZ) v.mesh.rotation.z += v.spinZ * dt;
      if (v.fadeOut) {
        const mesh = v.mesh as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        if ('opacity' in mat) mat.opacity = Math.max(0, 1 - t);
      }
      if (v.age >= v.maxAge) {
        this.vfxGroup.remove(v.mesh);
        const mesh = v.mesh as THREE.Mesh;
        if (mesh.material && !Array.isArray(mesh.material)) mesh.material.dispose();
        this.vfxList.splice(i, 1);
      }
    }
  }

  private clearVfxAndZones(): void {
    for (const v of this.vfxList) this.vfxGroup.remove(v.mesh);
    this.vfxList = [];
    if (this.dragonShieldZone) {
      this.vfxGroup.remove(this.dragonShieldZone.group);
      this.dragonShieldZone = null;
    }
    for (const m of this.fallingMeteors) {
      this.vfxGroup.remove(m.group);
      this.vfxGroup.remove(m.warningRing);
    }
    this.fallingMeteors = [];
    for (const c of this.lavaCraters) this.vfxGroup.remove(c.mesh);
    this.lavaCraters = [];
  }

  // ---------------------------------------------------------------------------
  // Main Loop & Heroic Cinematic Camera
  // ---------------------------------------------------------------------------
  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.worldTime += rawDt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= rawDt;
      if (this.comboDecayTimer <= 0) this.comboCount = 0;
    }
    if (this.ultCamFocusTimer > 0) {
      this.ultCamFocusTimer = Math.max(0, this.ultCamFocusTimer - rawDt);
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
      this.updateUltimateZonesAndMeteors(rawDt);
    } else {
      animateFighterRig(this.kadan.rig, 'idle', this.worldTime, this.worldTime, 0, 0, 0, 0);
      animateFighterRig(this.ignis.rig, 'idle', this.worldTime, this.worldTime, 0, 0, 0, 0);
      updateWeaponTrail(this.kadan.rig, false, rawDt);
      updateWeaponTrail(this.ignis.rig, false, rawDt);
    }

    this.updateVfx(rawDt);

    const kEdge = Math.hypot(this.kadan.pos.x, this.kadan.pos.z) / ARENA_RADIUS;
    const iEdge = Math.hypot(this.ignis.pos.x, this.ignis.pos.z) / ARENA_RADIUS;
    const dangerLevel = Math.max(0, Math.min(1, (Math.max(kEdge, iEdge) - 0.62) / 0.35));
    this.arena.update(this.worldTime, this.phase === 'playing' ? dangerLevel : 0.25);

    this.updateCamera(rawDt);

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
    const portraitZoom = aspect < 0.78 ? 1.44 : 1.0;

    if (this.phase === 'title') {
      // Closer heroic showcase showing sculpted Kadan & Ignis + gothic Red Court bokeh behind them!
      const ang = Math.sin(this.worldTime * 0.26) * 0.32;
      const desiredPos = new THREE.Vector3(
        Math.sin(ang) * 9.8 * portraitZoom,
        4.6 * portraitZoom,
        Math.cos(ang) * 9.8 * portraitZoom
      );
      this.cameraCurrentPos.lerp(desiredPos, Math.min(1, dt * 3.2));
      this.cameraTarget.lerp(new THREE.Vector3(0, 1.2, 0), Math.min(1, dt * 3.2));
    } else if (this.ultCamFocusTimer > 0) {
      // Dramatic Ultimate Close-Up Camera Punch!
      const desiredPos = new THREE.Vector3(
        this.ultCamTarget.x * 0.7,
        4.1 * portraitZoom,
        this.ultCamTarget.z + 7.6 * portraitZoom
      );
      this.cameraCurrentPos.lerp(desiredPos, Math.min(1, dt * 7.5));
      this.cameraTarget.lerp(
        new THREE.Vector3(this.ultCamTarget.x, 1.35, this.ultCamTarget.z),
        Math.min(1, dt * 8.5)
      );
    } else {
      // Closer heroic 3D arena-fighter perspective
      const kPos = this.kadan.state === 'ringout' ? new THREE.Vector3(0, 0, 0) : this.kadan.pos;
      const iPos = this.ignis.state === 'ringout' ? new THREE.Vector3(0, 0, 0) : this.ignis.pos;

      const midX = (kPos.x + iPos.x) * 0.48;
      const midZ = (kPos.z + iPos.z) * 0.48;
      const sep = Math.hypot(kPos.x - iPos.x, kPos.z - iPos.z);
      const distFactor = (9.4 + Math.min(4.2, sep * 0.44)) * portraitZoom;

      const desiredPos = new THREE.Vector3(
        midX * 0.58,
        (5.0 + Math.min(2.0, sep * 0.2)) * portraitZoom,
        midZ * 0.45 + distFactor
      );
      this.cameraCurrentPos.lerp(desiredPos, Math.min(1, dt * 5.5));
      this.cameraTarget.lerp(new THREE.Vector3(midX, 1.12, midZ), Math.min(1, dt * 6.8));
    }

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

    // Dynamically lock circular macro bokeh DoF razor-sharp onto Kadan & Ignis
    if (this.bokehPass) {
      const focusDist = this.camera.position.distanceTo(this.cameraTarget);
      const uniforms = this.bokehPass.uniforms as Record<string, { value: number }>;
      if (uniforms.focus) uniforms.focus.value = focusDist;
      if (uniforms.aperture) uniforms.aperture.value = this.phase === 'title' ? 0.0022 : 0.0017;
      if (uniforms.maxblur) uniforms.maxblur.value = this.phase === 'title' ? 0.036 : 0.028;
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
      dragonShieldRemaining: this.dragonShieldZone ? Number(this.dragonShieldZone.life.toFixed(1)) : 0,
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

    this.clearVfxAndZones();
    this.renderer.dispose();
    if (el.parentNode) el.parentNode.removeChild(el);
  }
}

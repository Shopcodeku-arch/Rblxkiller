import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CarPartKind,
  GAME_CONFIG,
  GenChallengeState,
  HudSnapshot,
  KILLER_SKILLS,
  KillerClassDef,
  MAPS,
  MapId,
  MatchPhase,
  MatchResult,
  PlayerProfile,
  PromptState,
  RoleType,
  StruggleState,
  ToastMessage,
} from '../types/game';
import { kvsAudio } from '../audio/kvsAudio';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { buildKillerMesh, buildSurvivorMesh, HumanoidRig } from './models';
import { BoxCollider, buildMapScene, BuiltMap, InteractableObject } from './maps';

// Pre-allocated math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();

interface ActorEntity {
  id: string;
  name: string;
  role: RoleType;
  isPlayer: boolean;
  rig: HumanoidRig;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  downed: boolean;
  dead: boolean;
  bleedoutTimer: number;
  downGrace: number;
  slowUntil: number;
  slowMult: number;
  hidingLockerId: string | null;
  heldPart: CarPartKind | null;
  stamina: number;
  staminaMax: number;
  staminaWaitUntil: number;
  sprinting: boolean;
  flashOn: boolean;
  flashBattery: number;
  swingTimer: number;
  walkPhase: number;
  // AI fields
  aiTargetPos: THREE.Vector3;
  aiTargetTimer: number;
  aiTaskTimer: number;
  aiInteractTargetId: string | null;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToast: (toast: ToastMessage) => void;
  onMatchEnd: (result: MatchResult) => void;
}

export class KvSGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private tex: ProceduralTextureSet;
  private mapData: BuiltMap;

  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private hudThrottle = 0;
  private toastSeq = 1;

  // Match State
  private mapId: MapId;
  private playerRole: RoleType;
  private killerClass: KillerClassDef;
  private profile: PlayerProfile;
  private phase: MatchPhase = 'HIDING';
  private elapsed = 0;
  private dawnRemaining: number = GAME_CONFIG.SURVIVE_TIME;
  private dawnTotal: number = GAME_CONFIG.SURVIVE_TIME;
  private carState = { engine: false, fuel: false, tire: false, started: false };

  // Player & Actors
  private actors: ActorEntity[] = [];
  private playerActor!: ActorEntity;
  private killerActor!: ActorEntity;

  // Camera & Controls
  private camYaw = Math.PI;
  private camPitch = 0.34;
  private camPos = new THREE.Vector3(0, 6, 12);
  private camLook = new THREE.Vector3(0, 1.5, 0);
  private camTrauma = 0;
  private keys = new Set<string>();
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private isPointerLocked = false;

  // Combat & Cooldowns
  private killerAttackReadyAt = 0;
  private killerSkillReadyAt = 0;
  private killerChokeReadyAt = 0;
  private killerBlindedUntil = 0;
  private killerDashUntil = 0;

  // Stats for Result
  private coinsEarned = 0;
  private killsCount = 0;
  private missionsCount = 0;
  private revivesCount = 0;

  // Interactive Minigames
  private activePrompt: PromptState | null = null;
  private genChallenge: GenChallengeState = {
    active: false,
    targetId: '',
    hits: 0,
    totalHits: 3,
    needlePos: 0,
    zoneStart: 0.35,
    zoneWidth: 0.2,
  };
  private genNeedleDir = 1;

  private struggle: StruggleState = {
    active: false,
    opponentName: '',
    score: 50,
    remaining: 7,
  };
  private struggleSurvivor: ActorEntity | null = null;
  private lastStruggleTap = 0;

  // Banner
  private banner: HudSnapshot['banner'] = null;
  private bannerUntil = 0;

  // Shockwave VFX pool
  private vfxRings: { mesh: THREE.Mesh; age: number; maxAge: number; maxScale: number }[] = [];

  constructor(
    container: HTMLElement,
    options: {
      mapId: MapId;
      playerRole: RoleType;
      killerClass: KillerClassDef;
      profile: PlayerProfile;
    },
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.mapId = options.mapId;
    this.playerRole = options.playerRole;
    this.killerClass = options.killerClass;
    this.profile = options.profile;

    const mapDef = MAPS.find((m) => m.id === this.mapId) || MAPS[0];

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(mapDef.skyNight);
    this.scene.fog = new THREE.FogExp2(mapDef.fogColor, 0.024);

    this.camera = new THREE.PerspectiveCamera(
      65,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.2,
      240
    );

    // Mandatory studio environment map for PBR specular reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.25;
    pmrem.dispose();

    // Balanced warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x526b96, 0x1d1a16, 0.55);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xaec6ff, 0.85);
    this.dirLight.position.set(35, 55, 25);
    if (!this.isSoftwareGl) {
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.set(1024, 1024);
      this.dirLight.shadow.camera.near = 5;
      this.dirLight.shadow.camera.far = 160;
      const d = 55;
      this.dirLight.shadow.camera.left = -d;
      this.dirLight.shadow.camera.right = d;
      this.dirLight.shadow.camera.top = d;
      this.dirLight.shadow.camera.bottom = -d;
      this.dirLight.shadow.bias = -0.0005;
      this.dirLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.dirLight);

    this.tex = createProceduralTextures(this.renderer);
    this.mapData = buildMapScene(this.mapId, this.tex);
    this.scene.add(this.mapData.root);

    this.spawnActors();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    kvsAudio.startDrone();

    if (this.playerRole === 'SURVIVOR') {
      this.showBanner(
        'SURVIVOR',
        `Jeep rusak! Cari Mesin, Bensin & Ban lalu kabur! Killer keluar ${GAME_CONFIG.KILLER_HEADSTART} dtk`,
        'survivor',
        4.4
      );
      this.toast('Nyalakan [F] Senter, kumpulkan Mesin/Bensin/Ban & pasang ke Jeep [E]!', 'info');
    } else {
      this.showBanner(
        this.killerClass.name.toUpperCase(),
        `Bersiap berburu! Kamu dilepas dalam ${GAME_CONFIG.KILLER_HEADSTART} detik`,
        'killer',
        4.2
      );
      this.toast(
        `Skill [Q]: ${KILLER_SKILLS[this.killerClass.skill].name} | Serang [Klik/Space] | Cekik [R]`,
        'info'
      );
    }

    this.lastTime = performance.now();
    this.tick();
  }

  private spawnActors(): void {
    const owned = new Set(this.profile.owned);
    const survBonus = owned.has('speed2') ? 2.4 : owned.has('speed1') ? 1.2 : 0;
    const killerBonus = owned.has('hunter1') ? 1.2 : 0;

    // 4 Survivors (either player + 3 bots, or 4 bots)
    const botNames = ['Raka', 'Dina', 'Bagas', 'Sari'];
    for (let i = 0; i < 4; i++) {
      const isPlayer = this.playerRole === 'SURVIVOR' && i === 0;
      const rig = buildSurvivorMesh(i, this.tex.contactShadow, true);
      const spawn = this.mapData.survivorSpawns[i].clone();
      rig.root.position.copy(spawn);
      this.scene.add(rig.root);

      const actor: ActorEntity = {
        id: isPlayer ? 'player' : `surv_bot_${i}`,
        name: isPlayer ? 'Kamu' : botNames[i],
        role: 'SURVIVOR',
        isPlayer,
        rig,
        pos: spawn,
        yaw: 0,
        hp: 100,
        maxHp: 100,
        downed: false,
        dead: false,
        bleedoutTimer: GAME_CONFIG.BLEEDOUT_TIME,
        downGrace: 0,
        slowUntil: 0,
        slowMult: 1,
        hidingLockerId: null,
        heldPart: null,
        stamina: GAME_CONFIG.SPRINT_SURVIVOR_MAX,
        staminaMax: GAME_CONFIG.SPRINT_SURVIVOR_MAX,
        staminaWaitUntil: 0,
        sprinting: false,
        flashOn: isPlayer,
        flashBattery: 100,
        swingTimer: 0,
        walkPhase: i * 1.3,
        aiTargetPos: spawn.clone(),
        aiTargetTimer: 0,
        aiTaskTimer: 0,
        aiInteractTargetId: null,
      };
      if (isPlayer) {
        this.playerActor = actor;
        this.camYaw = 0;
        // subtle perk boost stored via speed helper
        if (survBonus > 0) {
          this.toast(`Perk Sepatu aktif (+${survBonus.toFixed(1)} kecepatan)`, 'good');
        }
      }
      this.actors.push(actor);
    }

    // 1 Killer
    const isPlayerKiller = this.playerRole === 'KILLER';
    const kRig = buildKillerMesh(this.killerClass, this.tex.contactShadow);
    const kSpawn = this.mapData.killerSpawn.clone();
    kRig.root.position.copy(kSpawn);
    this.scene.add(kRig.root);

    const kActor: ActorEntity = {
      id: isPlayerKiller ? 'player' : 'killer_bot',
      name: isPlayerKiller ? 'Kamu' : this.killerClass.name,
      role: 'KILLER',
      isPlayer: isPlayerKiller,
      rig: kRig,
      pos: kSpawn,
      yaw: Math.PI,
      hp: 999,
      maxHp: 999,
      downed: false,
      dead: false,
      bleedoutTimer: 0,
      downGrace: 0,
      slowUntil: 0,
      slowMult: 1,
      hidingLockerId: null,
      heldPart: null,
      stamina: 0,
      staminaMax: 0,
      staminaWaitUntil: 0,
      sprinting: false,
      flashOn: false,
      flashBattery: 100,
      swingTimer: 0,
      walkPhase: 0,
      aiTargetPos: kSpawn.clone(),
      aiTargetTimer: 0,
      aiTaskTimer: 0,
      aiInteractTargetId: null,
    };
    this.killerActor = kActor;
    if (isPlayerKiller) {
      this.playerActor = kActor;
      this.camYaw = Math.PI;
      if (killerBonus > 0) {
        this.toast(`Sepatu Pemburu aktif (+${killerBonus.toFixed(1)} kecepatan)`, 'good');
      }
    }
    this.actors.push(kActor);

    // Initialize camera behind player
    this.camPos.set(
      this.playerActor.pos.x - Math.sin(this.camYaw) * 6,
      4.5,
      this.playerActor.pos.z - Math.cos(this.camYaw) * 6
    );
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    if (document.pointerLockElement === dom) {
      document.exitPointerLock();
    }
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerLockChange = (): void => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase === 'ENDED') return;
    if (e.button === 0) {
      if (this.playerRole === 'KILLER' && this.isPointerLocked && !this.struggle.active) {
        this.triggerKillerAttack();
        return;
      }
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.disposed) return;
    if (this.isPointerLocked) {
      this.camYaw -= e.movementX * 0.0026;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0022, 0.08, 0.92);
    } else if (this.isDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, 0.08, 0.92);
    }
  };

  private handlePointerUp = (): void => {
    this.isDragging = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keys.add(code);

    if (this.phase === 'ENDED') return;

    if (this.struggle.active && (code === 'Space' || code === 'KeyE')) {
      e.preventDefault();
      this.tapStruggle();
      return;
    }

    if (this.genChallenge.active) {
      if (code === 'Space' || code === 'KeyE') {
        e.preventDefault();
        this.tapGenChallenge();
      } else if (code === 'Escape') {
        this.cancelGenChallenge();
      }
      return;
    }

    if (code === 'KeyE') {
      this.triggerInteract();
    } else if (code === 'KeyF' && this.playerRole === 'SURVIVOR') {
      this.toggleFlashlight();
    } else if (code === 'KeyQ' && this.playerRole === 'KILLER') {
      this.triggerKillerSkill();
    } else if (code === 'KeyR' && this.playerRole === 'KILLER') {
      this.triggerKillerChoke();
    } else if (code === 'Space' && this.playerRole === 'KILLER') {
      e.preventDefault();
      this.triggerKillerAttack();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public requestPointerLock(): void {
    try {
      this.renderer.domElement.requestPointerLock();
    } catch {
      // fallback drag camera still works
    }
  }

  public toggleFlashlight(): void {
    if (this.playerRole !== 'SURVIVOR' || this.playerActor.dead || this.playerActor.downed) return;
    if (!this.playerActor.flashOn && this.playerActor.flashBattery <= 2) {
      this.toast('Baterai senter habis! Tunggu sebentar untuk mengisi.', 'bad');
      return;
    }
    this.playerActor.flashOn = !this.playerActor.flashOn;
    kvsAudio.playFlashlightClick();
  }

  public exitLocker(): void {
    if (!this.playerActor.hidingLockerId) return;
    const locker = this.mapData.interactables.find((it) => it.id === this.playerActor.hidingLockerId);
    this.playerActor.hidingLockerId = null;
    if (locker) {
      locker.occupantId = null;
      const outX = locker.position.x + Math.sin(locker.facingYaw) * 2.2;
      const outZ = locker.position.z + Math.cos(locker.facingYaw) * 2.2;
      this.playerActor.pos.set(outX, 0, outZ);
    }
    kvsAudio.playCue('locker');
    this.toast('Keluar dari lemari.', 'info');
  }

  public triggerInteract(): void {
    if (this.playerActor.dead || this.playerActor.downed || this.struggle.active) return;

    if (this.playerActor.hidingLockerId) {
      this.exitLocker();
      return;
    }

    const prompt = this.activePrompt;
    if (!prompt) return;

    if (prompt.type === 'revive') {
      const target = this.actors.find((a) => a.id === prompt.id);
      if (target && target.downed && !target.dead) {
        target.downed = false;
        target.hp = 60;
        target.bleedoutTimer = GAME_CONFIG.BLEEDOUT_TIME;
        this.revivesCount += 1;
        this.coinsEarned += GAME_CONFIG.COIN_REVIVE;
        kvsAudio.playGenSuccess();
        this.toast(`Berhasil menolong ${target.name}! +${GAME_CONFIG.COIN_REVIVE} Coins`, 'good');
      }
      return;
    }

    const item = this.mapData.interactables.find((it) => it.id === prompt.id);
    if (!item) return;

    if (item.type === 'locker') {
      if (this.playerRole === 'KILLER') {
        if (item.occupantId) {
          const occ = this.actors.find((a) => a.id === item.occupantId);
          if (occ) {
            occ.hidingLockerId = null;
            item.occupantId = null;
            occ.pos.set(
              item.position.x + Math.sin(item.facingYaw) * 2.2,
              0,
              item.position.z + Math.cos(item.facingYaw) * 2.2
            );
            this.toast(`Menemukan ${occ.name} di dalam lemari!`, 'good');
            this.damageActor(occ, GAME_CONFIG.HIT_DAMAGE);
          }
        } else {
          this.toast('Lemari ini kosong.', 'info');
        }
        return;
      }
      if (item.occupantId) {
        this.toast('Lemari sudah dipakai!', 'info');
        return;
      }
      item.occupantId = this.playerActor.id;
      this.playerActor.hidingLockerId = item.id;
      this.playerActor.flashOn = false;
      this.playerActor.pos.copy(item.position);
      kvsAudio.playCue('locker');
      this.toast('Bersembunyi di lemari! Tekan [E] untuk keluar.', 'info');
      return;
    }

    if (this.playerRole !== 'SURVIVOR' || item.done) return;

    if (item.type === 'carpart' && item.partKind) {
      if (this.playerActor.heldPart) {
        this.toast('Kamu sedang membawa komponen! Pasang dulu ke Jeep.', 'info');
        return;
      }
      if (item.carriedBy) return;
      item.carriedBy = this.playerActor.id;
      item.group.visible = false;
      this.playerActor.heldPart = item.partKind;
      kvsAudio.playGenSuccess();
      this.toast(`Mengambil ${item.partLabel}! Bawa & pasang ke Jeep rusak!`, 'good');
      return;
    }

    if (item.type === 'jeep') {
      const carDone =
        (this.carState.engine ? 1 : 0) + (this.carState.fuel ? 1 : 0) + (this.carState.tire ? 1 : 0);
      if (carDone >= 3) {
        this.startRepairedJeep(item, this.playerActor);
        return;
      }
      const held = this.playerActor.heldPart;
      if (!held) {
        const missing: string[] = [];
        if (!this.carState.engine) missing.push('Mesin');
        if (!this.carState.fuel) missing.push('Bensin');
        if (!this.carState.tire) missing.push('Ban');
        this.toast(`Jeep butuh: ${missing.join(', ')}. Cari komponennya dulu!`, 'info');
        return;
      }
      if (held === 'engine') {
        this.genChallenge = {
          active: true,
          targetId: item.id,
          hits: 0,
          totalHits: 3,
          needlePos: 0,
          zoneStart: 0.25 + Math.random() * 0.45,
          zoneWidth: 0.2,
        };
        this.genNeedleDir = 1;
        return;
      }
      this.installCarPart(item, this.playerActor, held);
      return;
    }

    if (item.type === 'medkit') {
      if (this.playerActor.hp >= this.playerActor.maxHp) {
        this.toast('HP kamu sudah penuh!', 'info');
        return;
      }
      item.done = true;
      item.group.visible = false;
      this.playerActor.hp = Math.min(this.playerActor.maxHp, this.playerActor.hp + 40);
      kvsAudio.playGenSuccess();
      this.toast('Medkit dipakai! +40 HP', 'good');
      return;
    }

    if (item.type === 'chest') {
      item.done = true;
      if (item.lid) item.lid.rotation.x = -1.25;
      if (item.light) item.light.intensity = 0;
      this.playerActor.hp = Math.min(this.playerActor.maxHp, this.playerActor.hp + 35);
      this.coinsEarned += 10;
      kvsAudio.playGenSuccess();
      this.toast('Peti dibuka! Menemukan Perban (+35 HP) & +10 Coins!', 'good');
    }
  }

  public tapGenChallenge(): void {
    if (!this.genChallenge.active) return;
    const { needlePos, zoneStart, zoneWidth } = this.genChallenge;
    const hit = needlePos >= zoneStart - 0.025 && needlePos <= zoneStart + zoneWidth + 0.025;
    if (hit) {
      this.genChallenge.hits += 1;
      kvsAudio.playUiClick();
      if (this.genChallenge.hits >= this.genChallenge.totalHits) {
        const jeep = this.mapData.interactables.find((it) => it.id === this.genChallenge.targetId);
        this.genChallenge.active = false;
        if (jeep && this.playerActor.heldPart === 'engine' && !this.carState.engine) {
          this.installCarPart(jeep, this.playerActor, 'engine');
        }
      } else {
        this.genChallenge.zoneStart = 0.15 + Math.random() * 0.62;
        this.genChallenge.zoneWidth = Math.max(0.14, 0.2 - this.genChallenge.hits * 0.025);
      }
    } else {
      kvsAudio.playGenSpark();
      this.camTrauma = Math.min(1, this.camTrauma + 0.35);
      this.toast('Mesin korslet! Tekan tepat di zona hijau! Killer mendengar!', 'bad');
      const jeep = this.mapData.interactables.find((it) => it.id === this.genChallenge.targetId);
      if (jeep && !this.killerActor.isPlayer) {
        this.killerActor.aiTargetPos.copy(jeep.position);
        this.killerActor.aiTargetTimer = 5;
      }
    }
  }

  public cancelGenChallenge(): void {
    this.genChallenge.active = false;
  }

  private returnHeldPart(actor: ActorEntity, silent = false): void {
    const kind = actor.heldPart;
    if (!kind) return;
    actor.heldPart = null;
    const part = this.mapData.interactables.find((it) => it.id === `carpart_${kind}`);
    if (part && !part.done) {
      part.carriedBy = null;
      part.group.visible = true;
      if (!silent) {
        this.toast(`${part.partLabel || kind} terjatuh kembali ke tempat asalnya!`, 'info');
      }
    }
  }

  private installCarPart(jeep: InteractableObject, byActor: ActorEntity, kind: CarPartKind): void {
    if (this.carState[kind]) return;
    this.carState[kind] = true;
    byActor.heldPart = null;
    const srcPart = this.mapData.interactables.find((it) => it.id === `carpart_${kind}`);
    if (srcPart) srcPart.done = true;

    if (kind === 'engine' && jeep.hood) {
      jeep.hood.rotation.set(0, 0, 0);
      jeep.hood.position.set(0, 1.4, -2.5);
    } else if (kind === 'tire' && jeep.missingWheel) {
      jeep.missingWheel.visible = true;
    }

    if (byActor.isPlayer) {
      this.missionsCount += 1;
      this.coinsEarned += GAME_CONFIG.COIN_MISSION;
    }
    kvsAudio.playGenSuccess();
    const doneCount =
      (this.carState.engine ? 1 : 0) + (this.carState.fuel ? 1 : 0) + (this.carState.tire ? 1 : 0);
    const label = kind === 'engine' ? 'Mesin' : kind === 'fuel' ? 'Bensin' : 'Ban';
    this.toast(`${byActor.name} memasang ${label} ke Jeep! (${doneCount}/3)`, 'good');

    if (doneCount >= 3) {
      const green = 0x41eb7d;
      if (jeep.orb) {
        const m = jeep.orb.material as THREE.MeshStandardMaterial;
        m.color.setHex(green);
        m.emissive.setHex(green);
      }
      if (jeep.beacon) {
        (jeep.beacon.material as THREE.MeshBasicMaterial).color.setHex(green);
      }
      if (jeep.light) jeep.light.color.setHex(green);
      this.showBanner('MOBIL SIAP!', 'Nyalakan Jeep dekat gerbang untuk kabur!', 'survivor', 3.6);
      this.toast('Semua komponen terpasang! Nyalakan Jeep sekarang!', 'good');
      if (!this.killerActor.isPlayer) {
        this.killerActor.aiTargetPos.copy(jeep.position);
        this.killerActor.aiTargetTimer = 6;
      }
    }
  }

  private startRepairedJeep(jeep: InteractableObject, byActor: ActorEntity): void {
    if (this.carState.started) return;
    this.carState.started = true;
    jeep.done = true;
    if (jeep.headlights) {
      jeep.headlights.forEach((hl) => {
        hl.intensity = 10;
      });
    }
    if (byActor.isPlayer) {
      this.coinsEarned += 25;
    }
    kvsAudio.playGenSuccess();
    this.finishMatch('SURVIVOR', `${byActor.name} menyalakan Jeep yang sudah diperbaiki! Semua selamat kabur!`);
  }

  public triggerKillerAttack(): void {
    if (this.phase !== 'HUNTING' || this.playerRole !== 'KILLER') return;
    if (this.struggle.active) return;
    if (this.elapsed < this.killerAttackReadyAt || this.elapsed < this.killerBlindedUntil) return;

    this.killerAttackReadyAt = this.elapsed + GAME_CONFIG.ATTACK_COOLDOWN;
    this.killerActor.swingTimer = 0.35;
    kvsAudio.playSlash();

    const owned = new Set(this.profile.owned);
    const range = GAME_CONFIG.KILL_RANGE + (owned.has('claw1') ? 1.4 : 0);
    this.performKillerMeleeHit(this.killerActor, range, GAME_CONFIG.HIT_DAMAGE);
  }

  public triggerKillerSkill(): void {
    if (this.phase !== 'HUNTING' || this.playerRole !== 'KILLER') return;
    if (this.struggle.active || this.elapsed < this.killerSkillReadyAt) return;

    const skill = KILLER_SKILLS[this.killerClass.skill];
    this.killerSkillReadyAt = this.elapsed + skill.cd;
    this.executeKillerSkill(this.killerActor, skill.id);
  }

  private executeKillerSkill(killer: ActorEntity, skillId: string): void {
    if (skillId === 'cleave') {
      killer.swingTimer = 0.55;
      kvsAudio.playSlash();
      this.spawnRingVfx(killer.pos, 0xe83e28, 7.5);
      this.actors.forEach((s) => {
        if (s.role === 'SURVIVOR' && !s.dead && !s.hidingLockerId) {
          if (s.pos.distanceTo(killer.pos) <= 6.2) {
            this.damageActor(s, 36);
          }
        }
      });
    } else if (skillId === 'slam') {
      killer.swingTimer = 0.45;
      kvsAudio.playHit();
      this.camTrauma = Math.min(1, this.camTrauma + 0.55);
      this.spawnRingVfx(killer.pos, 0xff9f1a, 9.0);
      this.actors.forEach((s) => {
        if (s.role === 'SURVIVOR' && !s.dead && !s.hidingLockerId) {
          if (s.pos.distanceTo(killer.pos) <= 7.8) {
            s.slowUntil = this.elapsed + 3.0;
            s.slowMult = 0.48;
            this.damageActor(s, 28);
          }
        }
      });
    } else if (skillId === 'dash') {
      this.killerDashUntil = this.elapsed + 0.65;
      kvsAudio.playSlash();
      this.spawnRingVfx(killer.pos, 0x94a3b8, 5.5);
    } else {
      // scream
      kvsAudio.playSkillScream();
      this.spawnRingVfx(killer.pos, 0xa855f7, 13.0);
      this.actors.forEach((s) => {
        if (s.role === 'SURVIVOR' && !s.dead && !s.hidingLockerId) {
          if (s.pos.distanceTo(killer.pos) <= 13.5) {
            s.slowUntil = this.elapsed + 3.8;
            s.slowMult = 0.58;
            if (s.isPlayer) {
              this.camTrauma = Math.min(1, this.camTrauma + 0.45);
              this.toast('JERITAN GELAP! Gerakanmu melambat!', 'bad');
            }
          }
        }
      });
    }
  }

  public triggerKillerChoke(): void {
    if (this.phase !== 'HUNTING' || this.playerRole !== 'KILLER') return;
    if (this.struggle.active || this.elapsed < this.killerChokeReadyAt) return;

    let nearest: ActorEntity | null = null;
    let bestD = 5.4;
    for (const s of this.actors) {
      if (s.role === 'SURVIVOR' && !s.dead && !s.downed && !s.hidingLockerId) {
        const d = s.pos.distanceTo(this.killerActor.pos);
        if (d < bestD) {
          bestD = d;
          nearest = s;
        }
      }
    }
    if (!nearest) {
      this.toast('Tidak ada survivor cukup dekat untuk dicekik!', 'info');
      return;
    }

    this.killerChokeReadyAt = this.elapsed + 14;
    this.startStruggle(nearest);
  }

  private startStruggle(survivor: ActorEntity): void {
    this.struggleSurvivor = survivor;
    this.struggle = {
      active: true,
      opponentName: this.playerRole === 'KILLER' ? survivor.name : this.killerClass.name,
      score: 50,
      remaining: 7.0,
    };
    this.toast(
      this.playerRole === 'SURVIVOR'
        ? 'TERCEKIK! Tekan SPACE / tombol secepatnya!'
        : `MENCEKIK ${survivor.name}! Tekan SPACE / tombol!`,
      'bad'
    );
  }

  public tapStruggle(): void {
    if (!this.struggle.active) return;
    const now = performance.now();
    if (now - this.lastStruggleTap < 55) return;
    this.lastStruggleTap = now;
    kvsAudio.playUiClick();

    if (this.playerRole === 'SURVIVOR') {
      this.struggle.score = Math.min(100, this.struggle.score + 7.5);
    } else {
      this.struggle.score = Math.max(0, this.struggle.score - 7.5);
    }
  }

  private performKillerMeleeHit(killer: ActorEntity, range: number, damage: number): void {
    const fwdX = Math.sin(killer.yaw);
    const fwdZ = Math.cos(killer.yaw);
    let hitAny = false;

    for (const s of this.actors) {
      if (s.role !== 'SURVIVOR' || s.dead || s.hidingLockerId) continue;
      const dx = s.pos.x - killer.pos.x;
      const dz = s.pos.z - killer.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= range) {
        const dot = dist > 0.05 ? (dx / dist) * fwdX + (dz / dist) * fwdZ : 1;
        if (dist < 2.1 || dot > 0.15) {
          this.damageActor(s, damage);
          hitAny = true;
        }
      }
    }

    if (hitAny && killer.isPlayer) {
      this.camTrauma = Math.min(1, this.camTrauma + 0.35);
    }
  }

  private damageActor(target: ActorEntity, damage: number): void {
    if (target.dead) return;
    kvsAudio.playHit();

    if (target.downed) {
      if (this.elapsed < target.downGrace) return;
      this.returnHeldPart(target);
      target.dead = true;
      target.hp = 0;
      target.rig.root.rotation.x = -Math.PI / 2;
      target.rig.root.position.y = 0.25;
      this.killsCount += 1;
      if (this.playerRole === 'KILLER') {
        this.coinsEarned += GAME_CONFIG.COIN_KILL;
      }
      this.toast(`${target.name} tereliminasi!`, 'bad');
      return;
    }

    const nextHp = target.hp - damage;
    if (target.isPlayer) {
      this.camTrauma = Math.min(1, this.camTrauma + 0.72);
    }
    if (nextHp <= 0) {
      this.returnHeldPart(target);
      const otherStanding = this.actors.some(
        (a) => a.role === 'SURVIVOR' && a.id !== target.id && !a.dead && !a.downed
      );
      if (otherStanding) {
        target.downed = true;
        target.hp = 0;
        target.bleedoutTimer = GAME_CONFIG.BLEEDOUT_TIME;
        target.downGrace = this.elapsed + 1.6;
        this.toast(`${target.name} SEKARAT! Butuh pertolongan!`, 'bad');
      } else {
        target.dead = true;
        target.hp = 0;
        target.rig.root.rotation.x = -Math.PI / 2;
        target.rig.root.position.y = 0.25;
        this.killsCount += 1;
        if (this.playerRole === 'KILLER') {
          this.coinsEarned += GAME_CONFIG.COIN_KILL;
        }
        this.toast(`${target.name} tereliminasi!`, 'bad');
      }
      return;
    }

    target.hp = nextHp;
    target.slowUntil = this.elapsed + 0.9;
    target.slowMult = 0.55;
  }

  private spawnRingVfx(origin: THREE.Vector3, colorHex: number, maxScale: number): void {
    const geo = new THREE.RingGeometry(0.4, 0.75, 24);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(origin.x, 0.15, origin.z);
    this.scene.add(mesh);
    this.vfxRings.push({ mesh, age: 0, maxAge: 0.55, maxScale });
  }

  private showBanner(
    title: string,
    sub: string,
    tone: 'killer' | 'survivor' | 'neutral',
    duration = 3.5
  ): void {
    this.banner = { title, sub, tone };
    this.bannerUntil = this.elapsed + duration;
  }

  private toast(text: string, kind: 'info' | 'good' | 'bad'): void {
    this.callbacks.onToast({ id: this.toastSeq++, text, kind });
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.08, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.phase !== 'ENDED') {
      this.updateGame(dt);
    }
    this.updateVisuals(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.065) {
      this.hudThrottle = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateGame(dt: number): void {
    this.elapsed += dt;

    // Phase transition: HIDING -> HUNTING
    if (this.phase === 'HIDING' && this.elapsed >= GAME_CONFIG.KILLER_HEADSTART) {
      this.phase = 'HUNTING';
      kvsAudio.playCue('released');
      this.showBanner(
        'KILLER DILEPAS!',
        this.playerRole === 'SURVIVOR'
          ? 'Cari Mesin, Bensin & Ban lalu nyalakan Jeep!'
          : 'Hadang & buru semua survivor sebelum Jeep menyala!',
        'killer',
        3.6
      );
      this.toast('KILLER TELAH DILEPAS! Hati-hati!', 'bad');
    }

    if (this.phase === 'HUNTING') {
      this.dawnRemaining = Math.max(0, this.dawnRemaining - dt);
    }

    // Banner expiry
    if (this.banner && this.elapsed >= this.bannerUntil) {
      this.banner = null;
    }

    // Struggle duel update
    if (this.struggle.active && this.struggleSurvivor) {
      this.struggle.remaining -= dt;
      // AI opponent pushes back smoothly
      if (this.playerRole === 'SURVIVOR') {
        this.struggle.score = Math.max(0, this.struggle.score - 22 * dt);
      } else {
        this.struggle.score = Math.min(100, this.struggle.score + 24 * dt);
      }

      if (this.struggle.score >= 100) {
        this.toast(`${this.struggleSurvivor.name} berhasil melepaskan diri!`, 'good');
        this.killerBlindedUntil = Math.max(this.killerBlindedUntil, this.elapsed + 1.4);
        this.struggle.active = false;
        this.struggleSurvivor = null;
      } else if (this.struggle.score <= 0 || this.struggle.remaining <= 0) {
        const victim = this.struggleSurvivor;
        this.struggle.active = false;
        this.struggleSurvivor = null;
        if (this.struggle.score < 50) {
          this.damageActor(victim, 60);
        } else {
          this.toast(`${victim.name} lolos dari cekikan!`, 'good');
        }
      }
    }

    // Generator Skill-Check needle update
    if (this.genChallenge.active) {
      const speed = 0.85 + this.genChallenge.hits * 0.22;
      this.genChallenge.needlePos += this.genNeedleDir * speed * dt;
      if (this.genChallenge.needlePos >= 1) {
        this.genChallenge.needlePos = 1;
        this.genNeedleDir = -1;
      } else if (this.genChallenge.needlePos <= 0) {
        this.genChallenge.needlePos = 0;
        this.genNeedleDir = 1;
      }
    }

    // Update Player + AI Actors
    this.updatePlayerMovement(dt);
    this.updateAiBots(dt);
    this.updateSurvivorStatusAndFlashlights(dt);

    // Check Win Conditions
    const aliveSurvivors = this.actors.filter((a) => a.role === 'SURVIVOR' && !a.dead);
    if (aliveSurvivors.length === 0) {
      this.finishMatch('KILLER', 'Semua survivor telah tertangkap!');
    } else if (this.dawnRemaining <= 0) {
      this.finishMatch('KILLER', 'Waktu malam habis! Mobil Jeep gagal diperbaiki.');
    }
  }

  private updatePlayerMovement(dt: number): void {
    const p = this.playerActor;
    if (p.dead || p.hidingLockerId || this.struggle.active || this.genChallenge.active) {
      p.sprinting = false;
      this.regenStamina(p, dt);
      return;
    }

    if (p.role === 'KILLER' && this.phase === 'HIDING') {
      p.sprinting = false;
      return;
    }

    // Dash override for killer
    if (p.role === 'KILLER' && this.elapsed < this.killerDashUntil) {
      const speed = 23;
      this.moveActorWithCollision(p, Math.sin(p.yaw) * speed * dt, Math.cos(p.yaw) * speed * dt);
      this.performKillerMeleeHit(p, 2.4, 34);
      return;
    }

    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveR -= 1;

    const moving = moveF !== 0 || moveR !== 0;
    // Killer cannot sprint (walk-only steady hunter pace); Survivors sprint fast with stamina
    const wantSprint =
      p.role === 'SURVIVOR' &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      moving &&
      !p.downed;

    if (wantSprint && p.stamina > 0.5) {
      p.sprinting = true;
      p.stamina = Math.max(0, p.stamina - GAME_CONFIG.SPRINT_SURVIVOR_DRAIN * dt);
      p.staminaWaitUntil =
        this.elapsed +
        (p.stamina <= 0 ? GAME_CONFIG.SPRINT_SURVIVOR_EXHAUST_DELAY : GAME_CONFIG.SPRINT_SURVIVOR_DELAY);
    } else {
      if (p.sprinting) {
        p.sprinting = false;
        p.staminaWaitUntil = Math.max(
          p.staminaWaitUntil,
          this.elapsed +
            (p.stamina <= 0 ? GAME_CONFIG.SPRINT_SURVIVOR_EXHAUST_DELAY : GAME_CONFIG.SPRINT_SURVIVOR_DELAY)
        );
      }
      this.regenStamina(p, dt);
    }

    let speed = this.getActorSpeed(p);
    if (p.role === 'KILLER' && this.elapsed < this.killerBlindedUntil) {
      speed *= 0.35;
    }

    if (moving) {
      const len = Math.hypot(moveF, moveR);
      const nf = moveF / len;
      const nr = moveR / len;
      // Camera forward on XZ plane is (-sin(camYaw), -cos(camYaw))? Let's align cleanly:
      const camFwdX = -Math.sin(this.camYaw);
      const camFwdZ = -Math.cos(this.camYaw);
      const camRightX = Math.cos(this.camYaw);
      const camRightZ = -Math.sin(this.camYaw);

      const dirX = camFwdX * nf + camRightX * nr;
      const dirZ = camFwdZ * nf + camRightZ * nr;
      const targetYaw = Math.atan2(dirX, dirZ);
      p.yaw = lerpAngle(p.yaw, targetYaw, 1 - Math.exp(-14 * dt));

      this.moveActorWithCollision(p, dirX * speed * dt, dirZ * speed * dt);
      p.walkPhase += dt * (p.sprinting ? 14 : 9);
    }

    // Update contextual prompt for player
    this.activePrompt = this.computePlayerPrompt();
  }

  private computePlayerPrompt(): PromptState | null {
    const p = this.playerActor;
    if (p.dead || p.downed) return null;
    if (p.hidingLockerId) {
      return { id: p.hidingLockerId, type: 'locker', label: 'Keluar dari Lemari [E]' };
    }

    // Check downed allies for revive first
    if (p.role === 'SURVIVOR') {
      for (const s of this.actors) {
        if (s.role === 'SURVIVOR' && s.id !== p.id && s.downed && !s.dead) {
          if (s.pos.distanceTo(p.pos) <= 3.3) {
            return { id: s.id, type: 'revive', label: `Tolong ${s.name} [E]`, subLabel: '+25 Coins' };
          }
        }
      }
    }

    let best: InteractableObject | null = null;
    let bestD = 3.5;
    for (const item of this.mapData.interactables) {
      if (p.role === 'KILLER' && item.type !== 'locker') continue;
      if (p.role === 'SURVIVOR' && item.type !== 'locker' && item.done) continue;
      const d = item.position.distanceTo(p.pos);
      if (d < bestD) {
        bestD = d;
        best = item;
      }
    }
    if (!best) return null;

    if (best.type === 'carpart') {
      return {
        id: best.id,
        type: 'carpart',
        label: `Ambil ${best.partLabel || 'Komponen'} [E]`,
        subLabel: 'Bawa ke Jeep',
      };
    }
    if (best.type === 'jeep') {
      const carDone =
        (this.carState.engine ? 1 : 0) + (this.carState.fuel ? 1 : 0) + (this.carState.tire ? 1 : 0);
      if (carDone >= 3) {
        return { id: best.id, type: 'jeep', label: 'NYALAKAN JEEP & KABUR! [E]', subLabel: '3/3 Siap' };
      }
      return {
        id: best.id,
        type: 'jeep',
        label: p.heldPart ? 'Pasang Komponen ke Jeep [E]' : `Jeep Rusak (${carDone}/3) [E]`,
        subLabel: p.heldPart ? 'Pasang sekarang' : 'Butuh Mesin, Bensin & Ban',
      };
    }
    if (best.type === 'medkit') {
      return { id: best.id, type: 'medkit', label: 'Gunakan Medkit [E]', subLabel: '+40 HP' };
    }
    if (best.type === 'chest') {
      return { id: best.id, type: 'chest', label: 'Buka Peti Perban [E]', subLabel: '+35 HP & Koin' };
    }
    return {
      id: best.id,
      type: 'locker',
      label: p.role === 'KILLER' ? 'Periksa Lemari [E]' : 'Sembunyi di Lemari [E]',
    };
  }

  private getActorSpeed(a: ActorEntity): number {
    const owned = new Set(this.profile.owned);
    let base = a.role === 'KILLER' ? GAME_CONFIG.KILLER_SPEED : GAME_CONFIG.SURVIVOR_SPEED;
    if (a.isPlayer) {
      if (a.role === 'SURVIVOR') {
        base += owned.has('speed2') ? 2.4 : owned.has('speed1') ? 1.2 : 0;
      } else {
        base += owned.has('hunter1') ? 1.2 : 0;
      }
    }
    if (a.downed) return 2.4;
    const mult = a.sprinting && a.role === 'SURVIVOR' ? GAME_CONFIG.SPRINT_SURVIVOR_MULT : 1;
    const slow = this.elapsed < a.slowUntil ? a.slowMult : 1;
    return base * mult * slow;
  }

  private regenStamina(a: ActorEntity, dt: number): void {
    if (a.role !== 'SURVIVOR') return;
    if (this.elapsed < a.staminaWaitUntil) return;
    a.stamina = Math.min(a.staminaMax, a.stamina + GAME_CONFIG.SPRINT_SURVIVOR_REGEN * dt);
  }

  private updateAiBots(dt: number): void {
    for (const bot of this.actors) {
      if (bot.isPlayer || bot.dead) continue;
      if (this.struggle.active && (bot === this.struggleSurvivor || bot.role === 'KILLER')) {
        continue;
      }

      if (bot.role === 'KILLER') {
        this.updateKillerAi(bot, dt);
      } else {
        this.updateSurvivorAi(bot, dt);
      }
    }
  }

  private updateKillerAi(bot: ActorEntity, dt: number): void {
    if (this.phase === 'HIDING') return;

    if (this.elapsed < this.killerDashUntil) {
      this.moveActorWithCollision(bot, Math.sin(bot.yaw) * 21 * dt, Math.cos(bot.yaw) * 21 * dt);
      this.performKillerMeleeHit(bot, 2.5, 34);
      return;
    }

    // Find closest visible/non-hiding survivor
    let chaseTarget: ActorEntity | null = null;
    let bestD = 30;
    for (const s of this.actors) {
      if (s.role !== 'SURVIVOR' || s.dead || s.hidingLockerId) continue;
      const d = s.pos.distanceTo(bot.pos);
      const detectRange = s.flashOn ? 32 : 22;
      if (d < detectRange && d < bestD) {
        bestD = d;
        chaseTarget = s;
      }
    }

    if (chaseTarget) {
      bot.aiTargetPos.copy(chaseTarget.pos);
      bot.sprinting = false; // Killer always walks steadily without sprint
      if (bestD < 11 && this.elapsed >= this.killerSkillReadyAt && Math.random() < 0.04) {
        const skill = KILLER_SKILLS[this.killerClass.skill];
        this.killerSkillReadyAt = this.elapsed + skill.cd;
        this.executeKillerSkill(bot, skill.id);
      }
      if (bestD <= GAME_CONFIG.KILL_RANGE - 0.5 && this.elapsed >= this.killerAttackReadyAt && this.elapsed >= this.killerBlindedUntil) {
        this.killerAttackReadyAt = this.elapsed + GAME_CONFIG.ATTACK_COOLDOWN;
        bot.swingTimer = 0.35;
        kvsAudio.playSlash();
        this.performKillerMeleeHit(bot, GAME_CONFIG.KILL_RANGE, GAME_CONFIG.HIT_DAMAGE);
      }
    } else {
      bot.sprinting = false;
      bot.aiTargetTimer -= dt;
      if (bot.aiTargetTimer <= 0 || bot.pos.distanceTo(bot.aiTargetPos) < 2.8) {
        const pts = this.mapData.patrolPoints;
        const pick = pts[Math.floor(Math.random() * pts.length)];
        bot.aiTargetPos.copy(pick);
        bot.aiTargetTimer = 5 + Math.random() * 4;
      }
    }

    let speed = this.getActorSpeed(bot);
    if (this.elapsed < this.killerBlindedUntil) speed *= 0.35;
    this.steerBotToward(bot, bot.aiTargetPos, speed, dt);
  }

  private updateSurvivorAi(bot: ActorEntity, dt: number): void {
    if (bot.downed) {
      bot.sprinting = false;
      return;
    }

    const distToKiller = bot.pos.distanceTo(this.killerActor.pos);
    if (this.phase === 'HUNTING' && distToKiller < 18 && !bot.hidingLockerId) {
      // Flee away from killer
      _v1.subVectors(bot.pos, this.killerActor.pos).setY(0);
      if (_v1.lengthSq() < 0.01) _v1.set(1, 0, 0);
      _v1.normalize().multiplyScalar(14).add(bot.pos);
      bot.aiTargetPos.copy(_v1);
      bot.sprinting = bot.stamina > 12;
      bot.aiTaskTimer = 0;
    } else {
      bot.sprinting = false;
      const downedAlly = this.actors.find(
        (a) => a.role === 'SURVIVOR' && a.id !== bot.id && a.downed && !a.dead
      );
      if (downedAlly && distToKiller > 14) {
        bot.aiTargetPos.copy(downedAlly.pos);
        if (bot.pos.distanceTo(downedAlly.pos) < 2.6) {
          bot.aiTaskTimer += dt;
          if (bot.aiTaskTimer >= 2.2) {
            bot.aiTaskTimer = 0;
            downedAlly.downed = false;
            downedAlly.hp = 55;
            downedAlly.bleedoutTimer = GAME_CONFIG.BLEEDOUT_TIME;
            this.toast(`${bot.name} menolong ${downedAlly.name}!`, 'good');
          }
        }
      } else {
        const jeep = this.mapData.interactables.find((it) => it.type === 'jeep');
        const carDone =
          (this.carState.engine ? 1 : 0) + (this.carState.fuel ? 1 : 0) + (this.carState.tire ? 1 : 0);

        if (jeep && (bot.heldPart || carDone >= 3)) {
          bot.aiTargetPos.copy(jeep.position);
          if (bot.pos.distanceTo(jeep.position) < 4.2) {
            bot.aiTaskTimer += dt;
            if (carDone >= 3) {
              if (bot.aiTaskTimer >= 2.4) {
                bot.aiTaskTimer = 0;
                this.startRepairedJeep(jeep, bot);
              }
            } else if (bot.heldPart) {
              const needTime = bot.heldPart === 'engine' ? 7.0 : 3.2;
              if (bot.aiTaskTimer >= needTime) {
                bot.aiTaskTimer = 0;
                this.installCarPart(jeep, bot, bot.heldPart);
              }
            }
            return;
          }
        } else {
          // Pick an available carpart
          let mission = this.mapData.interactables.find(
            (it) => it.id === bot.aiInteractTargetId && !it.done && !it.carriedBy
          );
          if (!mission) {
            const avail = this.mapData.interactables.filter(
              (it) => it.type === 'carpart' && !it.done && !it.carriedBy
            );
            mission = avail.length > 0 ? avail[Math.floor(Math.random() * avail.length)] : undefined;
            bot.aiInteractTargetId = mission ? mission.id : null;
          }
          if (mission && mission.partKind) {
            bot.aiTargetPos.copy(mission.position);
            if (bot.pos.distanceTo(mission.position) < 3.0) {
              bot.aiTaskTimer += dt;
              if (bot.aiTaskTimer >= 1.8) {
                bot.aiTaskTimer = 0;
                mission.carriedBy = bot.id;
                mission.group.visible = false;
                bot.heldPart = mission.partKind;
                this.toast(`${bot.name} membawa ${mission.partLabel} menuju Jeep!`, 'info');
              }
              return;
            }
          } else {
            bot.aiTargetTimer -= dt;
            if (bot.aiTargetTimer <= 0 || bot.pos.distanceTo(bot.aiTargetPos) < 2.5) {
              const pts = this.mapData.patrolPoints;
              bot.aiTargetPos.copy(pts[Math.floor(Math.random() * pts.length)]);
              bot.aiTargetTimer = 5;
            }
          }
        }
      }
    }

    if (bot.sprinting) {
      bot.stamina = Math.max(0, bot.stamina - GAME_CONFIG.SPRINT_SURVIVOR_DRAIN * dt);
      bot.staminaWaitUntil =
        this.elapsed +
        (bot.stamina <= 0 ? GAME_CONFIG.SPRINT_SURVIVOR_EXHAUST_DELAY : GAME_CONFIG.SPRINT_SURVIVOR_DELAY);
    } else {
      this.regenStamina(bot, dt);
    }
    this.steerBotToward(bot, bot.aiTargetPos, this.getActorSpeed(bot), dt);
  }

  private steerBotToward(bot: ActorEntity, target: THREE.Vector3, speed: number, dt: number): void {
    const dx = target.x - bot.pos.x;
    const dz = target.z - bot.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.6) return;

    const dirX = dx / dist;
    const dirZ = dz / dist;
    bot.yaw = lerpAngle(bot.yaw, Math.atan2(dirX, dirZ), 1 - Math.exp(-10 * dt));

    const prevX = bot.pos.x;
    const prevZ = bot.pos.z;
    this.moveActorWithCollision(bot, dirX * speed * dt, dirZ * speed * dt);

    // Simple obstacle avoidance nudge if stuck
    if (Math.hypot(bot.pos.x - prevX, bot.pos.z - prevZ) < speed * dt * 0.25) {
      const sideX = -dirZ;
      const sideZ = dirX;
      this.moveActorWithCollision(bot, sideX * speed * dt, sideZ * speed * dt);
    }
    bot.walkPhase += dt * (bot.sprinting ? 13 : 8.5);
  }

  private moveActorWithCollision(actor: ActorEntity, dx: number, dz: number): void {
    const radius = actor.role === 'KILLER' ? 0.65 : 0.52;
    const maxR = this.mapData.arenaRadius - 1.5;

    // X step
    let nextX = THREE.MathUtils.clamp(actor.pos.x + dx, -maxR, maxR);
    if (!this.collidesAny(nextX, actor.pos.z, radius, this.mapData.colliders)) {
      actor.pos.x = nextX;
    }

    // Z step
    let nextZ = THREE.MathUtils.clamp(actor.pos.z + dz, -maxR, maxR);
    if (!this.collidesAny(actor.pos.x, nextZ, radius, this.mapData.colliders)) {
      actor.pos.z = nextZ;
    }
  }

  private collidesAny(x: number, z: number, r: number, colliders: BoxCollider[]): boolean {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private updateSurvivorStatusAndFlashlights(dt: number): void {
    for (const s of this.actors) {
      if (s.role !== 'SURVIVOR' || s.dead) continue;

      if (s.downed) {
        s.bleedoutTimer -= dt;
        if (s.bleedoutTimer <= 0) {
          this.returnHeldPart(s);
          s.dead = true;
          s.downed = false;
          s.rig.root.rotation.x = -Math.PI / 2;
          s.rig.root.position.y = 0.25;
          this.killsCount += 1;
          this.toast(`${s.name} kehabisan darah!`, 'bad');
        }
      }

      // Flashlight battery & Killer blind cone check
      if (s.rig.flashlightSpot && s.rig.flashlightLens) {
        if (s.flashOn && !s.downed && !s.hidingLockerId) {
          s.flashBattery = Math.max(0, s.flashBattery - GAME_CONFIG.FLASH_DRAIN * dt);
          if (s.flashBattery <= 0) s.flashOn = false;
          const flicker = s.flashBattery < 20 && Math.random() < 0.28 ? 0.35 : 1;
          s.rig.flashlightSpot.intensity = 38 * flicker;
          (s.rig.flashlightLens.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.4 * flicker;

          // Check if shining directly at Killer within 12m
          if (this.phase === 'HUNTING' && this.elapsed >= this.killerBlindedUntil + 5) {
            _v1.subVectors(this.killerActor.pos, s.pos).setY(0);
            const dist = _v1.length();
            if (dist < 11.5 && dist > 1.2) {
              _v1.normalize();
              const fwdX = Math.sin(s.yaw);
              const fwdZ = Math.cos(s.yaw);
              if (_v1.x * fwdX + _v1.z * fwdZ > 0.88) {
                this.killerBlindedUntil = this.elapsed + 2.2;
                if (s.isPlayer) {
                  this.toast('Senter menyilaukan Killer! (2.2 dtk)', 'good');
                }
              }
            }
          }
        } else {
          s.flashBattery = Math.min(100, s.flashBattery + GAME_CONFIG.FLASH_RECHARGE * dt);
          s.rig.flashlightSpot.intensity = 0;
          (s.rig.flashlightLens.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.1;
        }
      }
    }
  }

  private updateVisuals(dt: number): void {
    // 1. Night horror lighting stays atmospheric (no forced dawn transition)

    // 2. Campfire flicker & generator coil spin
    if (this.mapData.campfireLight) {
      this.mapData.campfireLight.intensity = 7.2 + Math.sin(this.elapsed * 14) * 1.4;
    }
    this.mapData.campfireFlames.forEach((f, idx) => {
      const s = 0.88 + Math.sin(this.elapsed * (11 + idx * 4)) * 0.16;
      f.scale.set(1, s, 1);
    });
    this.mapData.interactables.forEach((it) => {
      if (it.coil) {
        it.coil.rotation.y += dt * (it.done ? 7.5 : 1.5);
      }
    });

    // 3. Ring VFX updates
    for (let i = this.vfxRings.length - 1; i >= 0; i--) {
      const r = this.vfxRings[i];
      r.age += dt;
      const t = r.age / r.maxAge;
      if (t >= 1) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.vfxRings.splice(i, 1);
      } else {
        const sc = 1 + t * r.maxScale;
        r.mesh.scale.set(sc, sc, 1);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t);
      }
    }

    // 4. Actor procedural limb animations
    for (const a of this.actors) {
      if (a.hidingLockerId) {
        a.rig.root.visible = false;
        continue;
      }
      a.rig.root.visible = true;
      if (!a.dead) {
        a.rig.root.position.set(a.pos.x, a.downed ? 0.18 : 0, a.pos.z);
        a.rig.root.rotation.set(a.downed ? -0.95 : 0, a.yaw + Math.PI, 0);

        const swing = Math.sin(a.walkPhase) * (a.sprinting ? 0.8 : 0.48);
        a.rig.leftLeg.rotation.x = swing;
        a.rig.rightLeg.rotation.x = -swing;

        if (a.swingTimer > 0) {
          a.swingTimer = Math.max(0, a.swingTimer - dt);
          a.rig.rightArm.rotation.x = 1.65 - (0.35 - a.swingTimer) * 4.5;
        } else {
          a.rig.leftArm.rotation.x = -swing * 0.7;
          a.rig.rightArm.rotation.x = a.flashOn ? 1.35 : swing * 0.7;
        }
      }
    }

    // 5. Heartbeat & Trauma Shake
    let heartLevel = 0;
    if (this.playerRole === 'SURVIVOR' && !this.playerActor.dead && this.phase === 'HUNTING') {
      const dist = this.playerActor.pos.distanceTo(this.killerActor.pos);
      heartLevel = THREE.MathUtils.clamp(1 - (dist - 4) / 26, 0, 1);
    }
    kvsAudio.updateDroneTension(heartLevel);
    kvsAudio.tickHeartbeat(dt, heartLevel);

    this.camTrauma = Math.max(heartLevel * 0.22, this.camTrauma - dt * 0.85);

    // 6. Smooth 3rd-person camera follow
    const p = this.playerActor;
    const distBack = p.hidingLockerId ? 0.4 : 6.2;
    const height = p.hidingLockerId ? 2.1 : 2.8 + this.camPitch * 3.8;

    const targetPosX = p.pos.x + Math.sin(this.camYaw) * distBack;
    const targetPosZ = p.pos.z + Math.cos(this.camYaw) * distBack;
    _v1.set(targetPosX, height, targetPosZ);
    _v2.set(p.pos.x, p.downed ? 0.8 : 1.75, p.pos.z);

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _v1.x, 12, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _v1.y, 12, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _v1.z, 12, dt);

    this.camLook.x = THREE.MathUtils.damp(this.camLook.x, _v2.x, 14, dt);
    this.camLook.y = THREE.MathUtils.damp(this.camLook.y, _v2.y, 14, dt);
    this.camLook.z = THREE.MathUtils.damp(this.camLook.z, _v2.z, 14, dt);

    const shake = this.camTrauma * this.camTrauma * 0.26;
    _v3.set(
      (Math.random() - 0.5) * shake,
      (Math.random() - 0.5) * shake,
      (Math.random() - 0.5) * shake
    );
    this.camera.position.copy(this.camPos).add(_v3);
    this.camera.lookAt(this.camLook);

    const targetFov = p.sprinting ? 74 : 65;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 8, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud(): void {
    const survivors = this.actors.filter((a) => a.role === 'SURVIVOR');

    let heartLevel = 0;
    if (this.playerRole === 'SURVIVOR' && !this.playerActor.dead && this.phase === 'HUNTING') {
      const d = this.playerActor.pos.distanceTo(this.killerActor.pos);
      heartLevel = THREE.MathUtils.clamp(1 - (d - 4) / 26, 0, 1);
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      role: this.playerRole,
      mapName: MAPS.find((m) => m.id === this.mapId)?.name ?? 'Desa Terkutuk',
      killerClass: this.killerClass,
      headstartRemaining: Math.max(0, GAME_CONFIG.KILLER_HEADSTART - this.elapsed),
      dawnRemaining: this.dawnRemaining,
      dawnTotal: this.dawnTotal,
      hp: Math.ceil(this.playerActor.hp),
      maxHp: this.playerActor.maxHp,
      downed: this.playerActor.downed,
      bleedoutRemaining: Math.max(0, this.playerActor.bleedoutTimer),
      dead: this.playerActor.dead,
      hidingInLocker: Boolean(this.playerActor.hidingLockerId),
      stamina: this.playerActor.stamina,
      staminaMax: this.playerActor.staminaMax,
      sprinting: this.playerActor.sprinting,
      flashOn: this.playerActor.flashOn,
      flashBattery: Math.round(this.playerActor.flashBattery),
      heartLevel,
      blindedSeconds: Math.max(0, this.killerBlindedUntil - this.elapsed),
      attackCooldown: Math.max(0, this.killerAttackReadyAt - this.elapsed),
      skillCooldown: Math.max(0, this.killerSkillReadyAt - this.elapsed),
      chokeCooldown: Math.max(0, this.killerChokeReadyAt - this.elapsed),
      carEngine: this.carState.engine,
      carFuel: this.carState.fuel,
      carTire: this.carState.tire,
      heldPart: this.playerActor.heldPart,
      aliveSurvivors: survivors.filter((s) => !s.dead).length,
      totalSurvivors: survivors.length,
      survivorsStatus: survivors.map((s) => ({
        id: s.id,
        name: s.name,
        hp: Math.ceil(s.hp),
        maxHp: s.maxHp,
        downed: s.downed,
        dead: s.dead,
        hiding: Boolean(s.hidingLockerId),
        isPlayer: s.isPlayer,
      })),
      prompt: this.activePrompt,
      genChallenge: { ...this.genChallenge },
      struggle: { ...this.struggle },
      banner: this.banner,
      isPointerLocked: this.isPointerLocked,
    });
  }

  private finishMatch(winner: RoleType, reason: string): void {
    if (this.phase === 'ENDED') return;
    this.phase = 'ENDED';
    this.genChallenge.active = false;
    this.struggle.active = false;
    kvsAudio.stopDrone();

    const playerWon =
      (winner === 'KILLER' && this.playerRole === 'KILLER') ||
      (winner === 'SURVIVOR' && this.playerRole === 'SURVIVOR' && !this.playerActor.dead);

    kvsAudio.playCue(playerWon ? 'win' : 'lose');

    let totalCoins = GAME_CONFIG.COIN_PLAY + this.coinsEarned;
    if (playerWon) {
      totalCoins +=
        this.playerRole === 'KILLER' ? GAME_CONFIG.COIN_KILLER_WIN : GAME_CONFIG.COIN_SURVIVOR_WIN;
    }

    this.emitHud();
    this.callbacks.onMatchEnd({
      winner,
      reason,
      playerRole: this.playerRole,
      playerWon,
      mapName: MAPS.find((m) => m.id === this.mapId)?.name ?? 'Desa Terkutuk',
      killerName: this.killerClass.name,
      coinsEarned: totalCoins,
      kills: this.killsCount,
      missionsCompleted: this.missionsCount,
      revives: this.revivesCount,
      durationSeconds: Math.round(this.elapsed),
    });
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    kvsAudio.stopDrone();
    this.unbindEvents();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose());
      }
    });

    this.tex.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export type RoleType = 'SURVIVOR' | 'KILLER';
export type MapId = 'forest' | 'asylum' | 'campground';
export type KillerClassId = 'penjagal' | 'pemukul' | 'senyap' | 'hantu';
export type KillerSkillId = 'cleave' | 'slam' | 'dash' | 'scream';
export type WeaponStyleId = 'machete' | 'bat' | 'knife' | 'nightfang';

export interface MapDefinition {
  id: MapId;
  name: string;
  sub: string;
  skyNight: number;
  fogColor: number;
  groundColor: number;
  accentColor: string;
}

export const MAPS: MapDefinition[] = [
  {
    id: 'forest',
    name: 'Desa Terkutuk',
    sub: 'Hutan kabut & desa terbengkalai',
    skyNight: 0x090b12,
    fogColor: 0x0e121b,
    groundColor: 0x222d20,
    accentColor: '#e83e28',
  },
  {
    id: 'asylum',
    name: 'Rumah Sakit Tua',
    sub: 'Kompleks karantina terbengkalai',
    skyNight: 0x0b0d14,
    fogColor: 0x141720,
    groundColor: 0x2d3038,
    accentColor: '#60a5fa',
  },
  {
    id: 'campground',
    name: 'Danau Kelam',
    sub: 'Perkemahan tepi danau & menara jaga',
    skyNight: 0x070c14,
    fogColor: 0x0c1622,
    groundColor: 0x1e2c24,
    accentColor: '#3cd278',
  },
];

export interface KillerSkillDef {
  id: KillerSkillId;
  name: string;
  shortName: string;
  cd: number;
  desc: string;
}

export const KILLER_SKILLS: Record<KillerSkillId, KillerSkillDef> = {
  cleave: {
    id: 'cleave',
    name: 'Tebasan Putar',
    shortName: 'PUTAR',
    cd: 12,
    desc: 'Berputar dan menebas semua survivor di sekitarmu',
  },
  slam: {
    id: 'slam',
    name: 'Hantaman Bumi',
    shortName: 'HANTAM',
    cd: 15,
    desc: 'Menghantam tanah: survivor di dekatmu tersungkur',
  },
  dash: {
    id: 'dash',
    name: 'Terjang Bayangan',
    shortName: 'TERJANG',
    cd: 11,
    desc: 'Menerjang cepat ke depan dan melukai yang tertabrak',
  },
  scream: {
    id: 'scream',
    name: 'Jeritan Gelap',
    shortName: 'JERIT',
    cd: 14,
    desc: 'Teriakan yang memperlambat survivor di sekitar',
  },
};

export interface KillerClassDef {
  id: KillerClassId;
  name: string;
  weapon: WeaponStyleId;
  weaponName: string;
  skill: KillerSkillId;
  maskColor: number;
  coatColor: number;
  hood: boolean;
  apron?: boolean;
  spikes?: boolean;
  robe?: boolean;
  glow?: boolean;
}

export const KILLER_CLASSES: KillerClassDef[] = [
  {
    id: 'penjagal',
    name: 'Si Penjagal',
    weapon: 'machete',
    weaponName: 'Golok Berkarat',
    skill: 'cleave',
    maskColor: 0xb28e5e,
    coatColor: 0x2c2420,
    hood: true,
    apron: true,
  },
  {
    id: 'pemukul',
    name: 'Si Pemukul',
    weapon: 'bat',
    weaponName: 'Pentungan Paku',
    skill: 'slam',
    maskColor: 0xded4be,
    coatColor: 0x261e1a,
    hood: false,
    spikes: true,
  },
  {
    id: 'senyap',
    name: 'Pembunuh Senyap',
    weapon: 'knife',
    weaponName: 'Belati Porselen',
    skill: 'dash',
    maskColor: 0xf0eee6,
    coatColor: 0x16181e,
    hood: true,
  },
  {
    id: 'hantu',
    name: 'Hantu Nightfang',
    weapon: 'nightfang',
    weaponName: 'Pedang Nightfang',
    skill: 'scream',
    maskColor: 0x0c0c10,
    coatColor: 0x100c16,
    hood: true,
    robe: true,
    glow: true,
  },
];

export interface ShopItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  cat: 'Boost' | 'Gelar' | 'Warna';
  effect?: {
    survivorSpeed?: number;
    killerSpeed?: number;
    killRange?: number;
  };
  title?: string;
  color?: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'speed1',
    name: 'Sepatu Lari',
    desc: '+2 kecepatan saat jadi Survivor',
    price: 400,
    cat: 'Boost',
    effect: { survivorSpeed: 2 },
  },
  {
    id: 'speed2',
    name: 'Sepatu Bayangan',
    desc: '+4 kecepatan saat jadi Survivor',
    price: 1200,
    cat: 'Boost',
    effect: { survivorSpeed: 4 },
  },
  {
    id: 'claw1',
    name: 'Cakar Panjang',
    desc: '+2 jangkauan serang Killer',
    price: 500,
    cat: 'Boost',
    effect: { killRange: 2 },
  },
  {
    id: 'hunter1',
    name: 'Sepatu Pemburu',
    desc: '+2 kecepatan saat jadi Killer',
    price: 600,
    cat: 'Boost',
    effect: { killerSpeed: 2 },
  },
  {
    id: 'title_hunter',
    name: 'PEMBURU',
    desc: 'Gelar di atas kepalamu',
    price: 300,
    cat: 'Gelar',
    title: 'PEMBURU',
  },
  {
    id: 'title_ghost',
    name: 'HANTU',
    desc: 'Gelar di atas kepalamu',
    price: 500,
    cat: 'Gelar',
    title: 'HANTU',
  },
  {
    id: 'title_survivor',
    name: 'PENYINTAS',
    desc: 'Gelar di atas kepalamu',
    price: 800,
    cat: 'Gelar',
    title: 'PENYINTAS',
  },
  {
    id: 'title_legend',
    name: 'LEGENDA',
    desc: 'Gelar paling bergengsi',
    price: 1500,
    cat: 'Gelar',
    title: 'LEGENDA',
  },
  {
    id: 'color_red',
    name: 'Merah Darah',
    desc: 'Warna nama pemain',
    price: 200,
    cat: 'Warna',
    color: '#ff4646',
  },
  {
    id: 'color_cyan',
    name: 'Biru Es',
    desc: 'Warna nama pemain',
    price: 200,
    cat: 'Warna',
    color: '#50dcff',
  },
  {
    id: 'color_green',
    name: 'Hijau Racun',
    desc: 'Warna nama pemain',
    price: 200,
    cat: 'Warna',
    color: '#5aff82',
  },
  {
    id: 'color_gold',
    name: 'Emas',
    desc: 'Warna nama pemain',
    price: 600,
    cat: 'Warna',
    color: '#ffcd46',
  },
  {
    id: 'color_purple',
    name: 'Ungu Gelap',
    desc: 'Warna nama pemain',
    price: 400,
    cat: 'Warna',
    color: '#be64ff',
  },
];

export const BUILTIN_CODES: Record<string, { coins: number; label: string }> = {
  KILLER2026: { coins: 300, label: 'Kode Spesial Rilis (+300 Coins)' },
  FAJARBARU: { coins: 200, label: 'Bonus Penyintas (+200 Coins)' },
};

export const GAME_CONFIG = {
  SURVIVE_TIME: 360, // 6 menit batas malam untuk perbaiki Jeep & kabur
  KILLER_HEADSTART: 16,
  KILL_RANGE: 4.4,
  ATTACK_COOLDOWN: 2.2,
  ATTACK_WINDUP: 0.18,
  HIT_DAMAGE: 42,
  BLEEDOUT_TIME: 28,
  REVIVE_TIME: 2.6,
  KILLER_SPEED: 11.4,
  SURVIVOR_SPEED: 9.0,
  SPRINT_SURVIVOR_MAX: 100,
  SPRINT_SURVIVOR_DRAIN: 26,
  SPRINT_SURVIVOR_REGEN: 9.5,
  SPRINT_SURVIVOR_DELAY: 1.15,
  SPRINT_SURVIVOR_EXHAUST_DELAY: 1.85,
  SPRINT_SURVIVOR_MULT: 1.48,
  FLASH_DRAIN: 6.5,
  FLASH_RECHARGE: 11,
  COIN_PLAY: 25,
  COIN_KILL: 30,
  COIN_REVIVE: 25,
  COIN_MISSION: 25,
  COIN_KILLER_WIN: 100,
  COIN_SURVIVOR_WIN: 120,
};

export interface PlayerProfile {
  coins: number;
  kills: number;
  wins: number;
  joins: number;
  owned: string[];
  equippedTitle: string;
  equippedColor: string;
  redeemed: string[];
}

export type MatchPhase = 'HIDING' | 'HUNTING' | 'ENDED';
export type CarPartKind = 'engine' | 'fuel' | 'tire';

export interface ToastMessage {
  id: number;
  text: string;
  kind: 'info' | 'good' | 'bad';
}

export interface PromptState {
  id: string;
  type: 'carpart' | 'jeep' | 'medkit' | 'chest' | 'locker' | 'revive';
  label: string;
  subLabel?: string;
}

export interface GenChallengeState {
  active: boolean;
  targetId: string;
  hits: number;
  totalHits: number;
  needlePos: number; // 0..1
  zoneStart: number; // 0..1
  zoneWidth: number; // e.g. 0.18
}

export interface StruggleState {
  active: boolean;
  opponentName: string;
  score: number; // 0 (killer wins) .. 100 (survivor escapes)
  remaining: number;
}

export interface HudSnapshot {
  phase: MatchPhase;
  role: RoleType;
  mapName: string;
  killerClass: KillerClassDef;
  headstartRemaining: number;
  dawnRemaining: number;
  dawnTotal: number;
  hp: number;
  maxHp: number;
  downed: boolean;
  bleedoutRemaining: number;
  dead: boolean;
  hidingInLocker: boolean;
  stamina: number;
  staminaMax: number;
  sprinting: boolean;
  flashOn: boolean;
  flashBattery: number;
  heartLevel: number; // 0..1
  blindedSeconds: number;
  attackCooldown: number;
  skillCooldown: number;
  chokeCooldown: number;
  carEngine: boolean;
  carFuel: boolean;
  carTire: boolean;
  heldPart: CarPartKind | null;
  aliveSurvivors: number;
  totalSurvivors: number;
  survivorsStatus: {
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    downed: boolean;
    dead: boolean;
    hiding: boolean;
    isPlayer: boolean;
  }[];
  prompt: PromptState | null;
  genChallenge: GenChallengeState;
  struggle: StruggleState;
  banner: { title: string; sub: string; tone: 'killer' | 'survivor' | 'neutral' } | null;
  isPointerLocked: boolean;
}

export interface MatchResult {
  winner: RoleType;
  reason: string;
  playerRole: RoleType;
  playerWon: boolean;
  mapName: string;
  killerName: string;
  coinsEarned: number;
  kills: number;
  missionsCompleted: number;
  revives: number;
  durationSeconds: number;
}

export type SystemId = 'drop' | 'stat' | 'perk' | 'crit' | 'devour';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type EquipSlot = 'weapon' | 'armor' | 'helm' | 'ring' | 'pet' | 'title';

export type PerkPath = 'thunder' | 'sword' | 'blood' | 'greed';

export type EliteAffix = 'swift' | 'armored' | 'thorns' | 'barrage';

export type SpriteKind =
  | 'hero_f'
  | 'hero_a'
  | 'hero_god'
  | 'slime'
  | 'boar'
  | 'puppet'
  | 'goblin'
  | 'bomber'
  | 'skeleton'
  | 'necromancer'
  | 'disciple'
  | 'enforcer'
  | 'gold_goblin'
  | 'boss_slime'
  | 'boss_goblin'
  | 'boss_orc'
  | 'boss_dragon'
  | 'boss_elder'
  | 'boss_aotian'
  | 'boss_golem'
  | 'boss_thunder'
  | 'boss_chaos';

export interface SystemDef {
  id: SystemId;
  name: string;
  shortName: string;
  tagline: string;
  iconKey: string;
  accent: string;
  lv1Desc: string;
  lv5Desc: string;
  lv10Desc: string;
}

export interface PerkDef {
  id: string;
  name: string;
  path: PerkPath;
  maxStacks: number;
  rarity: Rarity;
  desc: string;
}

export interface RealmDef {
  index: number;
  name: string;
  title: string;
  reqLevel: number;
  reqAbyssFloor: number;
  statMult: number;
  bossName: string;
  bossSprite: SpriteKind;
  bossPortrait: string;
  heroPortrait: string;
  heroSprite: 'hero_f' | 'hero_a' | 'hero_god';
  color: string;
  unlockNote: string;
}

export interface MapDef {
  index: number;
  name: string;
  subtitle: string;
  tileKey: string;
  reqRealm: number;
  floorPrimary: string;
  floorSecondary: string;
  floorAccent: string;
  gridColor: string;
  enemyKinds: SpriteKind[];
  baseEnemyHp: number;
  baseEnemyDef: number;
  baseEnemyAtk: number;
  baseExp: number;
  baseGold: number;
  mapBossName: string;
  mapBossSprite: SpriteKind;
  mapBossPortrait: string;
  isAbyss?: boolean;
}

export interface EquipmentItem {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  level: number;
  enhance: number;
  atk: number;
  def: number;
  hp: number;
  critRate: number;
  critDmg: number;
  speedBonus: number;
  specialText?: string;
  powerScore: number;
}

export interface StoryChoice {
  id: string;
  label: string;
  hint: string;
  style: 'cyan' | 'gold' | 'red';
  action: 'faceslap' | 'laylow' | 'gamble' | 'treasure';
}

export interface StoryEventDef {
  id: string;
  title: string;
  speaker: string;
  portraitKey: string;
  dialogue: string;
  systemComment: string;
  choices: StoryChoice[];
}

export interface ActiveChallenge {
  id: string;
  title: string;
  targetKills: number;
  currentKills: number;
  timeLeft: number;
  maxTime: number;
  rewardGold: number;
  rewardCounterPoints: number;
  guaranteedRarity: Rarity;
}

export interface StoryLogEntry {
  id: string;
  timestamp: number;
  tag: '叮！系統' | '打臉' | '爆裝' | '渡劫' | '秘境';
  text: string;
  accent: string;
}

export interface ComputedStats {
  maxHp: number;
  atk: number;
  def: number;
  critRate: number;
  critDmg: number;
  moveSpeed: number;
  attackCooldown: number;
  pickupRadius: number;
  combatPower: number;
  resonances: PerkPath[];
}

export interface SkillCooldowns {
  dash: number;
  dashMax: number;
  skill1: number;
  skill1Max: number;
  skill2: number;
  skill2Max: number;
  skill3: number;
  skill3Max: number;
}

export interface BossHudInfo {
  name: string;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  phase: 1 | 2;
  staggeredTimer: number;
  currentCastName: string | null;
  isTribulation: boolean;
  portraitKey: string;
  realmName: string;
}

export interface PersistedProgress {
  displayName: string;
  systemId: SystemId;
  systemLevel: number;
  realmIndex: number;
  level: number;
  exp: number;
  gold: number;
  counterPoints: number;
  enhanceStones: number;
  totalKills: number;
  faceSlaps: number;
  mapIndex: number;
  abyssFloor: number;
  bonusAtk: number;
  bonusDef: number;
  bonusHp: number;
  perks: Record<string, number>;
  equipped: Partial<Record<EquipSlot, EquipmentItem>>;
  inventory: EquipmentItem[];
  devouredBosses: string[];
  updatedAt: number;
}

export interface LeaderboardRecord {
  ownerId: string;
  displayName: string;
  systemId: SystemId;
  systemLevel: number;
  realmIndex: number;
  combatPower: number;
  abyssFloor: number;
  totalKills: number;
  updatedAt: number;
}

export interface HudSnapshot {
  started: boolean;
  paused: boolean;
  autoPilot: boolean;
  autoEquip: boolean;
  muted: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  qi: number;
  maxQi: number;
  meleeComboStep: number;
  chargeRatio: number;
  bulletTimeActive: boolean;
  guaranteedSuperCrit: boolean;
  exp: number;
  expToNext: number;
  level: number;
  realmIndex: number;
  systemId: SystemId;
  systemLevel: number;
  gold: number;
  counterPoints: number;
  enhanceStones: number;
  totalKills: number;
  comboKills: number;
  faceSlaps: number;
  mapIndex: number;
  waveNumber: number;
  waveTimer: number;
  abyssFloor: number;
  abyssTimer: number;
  enemyCount: number;
  buffLayLowTimer: number;
  buffBerserkTimer: number;
  bonusAtk: number;
  bonusDef: number;
  bonusHp: number;
  stats: ComputedStats;
  cooldowns: SkillCooldowns;
  perks: Record<string, number>;
  equipped: Partial<Record<EquipSlot, EquipmentItem>>;
  inventory: EquipmentItem[];
  devouredBosses: string[];
  activeBoss: BossHudInfo | null;
  bossIntroBanner: { name: string; subtitle: string; portraitKey: string } | null;
  activeChallenge: ActiveChallenge | null;
  canBreakthrough: boolean;
  pendingPerkChoices: PerkDef[] | null;
  pendingStoryEvent: StoryEventDef | null;
  latestTicker: StoryLogEntry | null;
  storyLogs: StoryLogEntry[];
  displayName: string;
}

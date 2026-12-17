import {
  computeItemPower,
  createStarterWeapon,
  generateEquipment,
  getEnhanceCost,
  RARITY_META,
  rarityRank,
} from '../data/equipment';
import { BOSS_CATALOG } from '../data/bosses';
import { MAPS } from '../data/maps';
import { PERK_PATH_META, rollPerkChoices } from '../data/perks';
import { REALMS } from '../data/realms';
import { generateComboTicker, randomStoryEvent } from '../data/storyEvents';
import { getSystemUpgradeCost, SYSTEM_MAP } from '../data/systems';
import { artAssets } from './artLoader';
import { sfx } from './audio';
import { getBakedSprite } from './pixelSprites';
import type {
  ActiveChallenge,
  BossHudInfo,
  ComputedStats,
  EliteAffix,
  EquipSlot,
  EquipmentItem,
  HudSnapshot,
  PerkDef,
  PerkPath,
  PersistedProgress,
  Rarity,
  SpriteKind,
  StoryEventDef,
  StoryLogEntry,
  SystemId,
} from './types';

interface EnemyEntity {
  id: number;
  kind: SpriteKind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  def: number;
  armorRatio: number; // 0..0.45 damage reduction on tanks
  atk: number;
  speed: number;
  expValue: number;
  goldValue: number;
  isElite: boolean;
  eliteAffix?: EliteAffix;
  isBoss: boolean;
  isTribulation: boolean;
  isGoldGoblin: boolean;
  realmIndex: number;
  portraitKey?: string;
  flashTimer: number;
  specialTimer: number;
  // Charger state (boar)
  chargeWindup: number;
  chargeDirX: number;
  chargeDirY: number;
  chargeDashTimer: number;
  // Multi-phase Boss mechanics
  bossShield: number;
  bossMaxShield: number;
  bossPhase: 1 | 2;
  staggeredTimer: number;
  bossPatternIdx: number;
  currentCastName: string | null;
  castDisplayTimer: number;
}

interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  shatter: number;
  isCrit: boolean;
  isSuperCrit: boolean;
  pierce: number;
  hitIds: Set<number>;
  life: number;
  color: string;
  fromEnemy: boolean;
  angle: number;
}

type HazardShape = 'circle' | 'cone' | 'line' | 'safezone';

interface HazardZone {
  shape: HazardShape;
  x: number;
  y: number;
  radius: number;
  angle: number;
  spread: number; // for cone (radians)
  length: number; // for line
  width: number; // for line
  timer: number;
  maxTimer: number;
  damage: number;
  color: string;
  label?: string;
  pullStrength?: number;
  leapEntityId?: number;
}

interface SlashArcEffect {
  x: number;
  y: number;
  angle: number;
  radius: number;
  spread: number;
  color: string;
  coreColor: string;
  step: number;
  life: number;
  maxLife: number;
}

interface Afterimage {
  x: number;
  y: number;
  flipLeft: boolean;
  spriteKind: SpriteKind;
  frame: number;
  tint: string;
  life: number;
  maxLife: number;
}

interface LootDrop {
  id: number;
  x: number;
  y: number;
  kind: 'exp' | 'gold' | 'equip';
  value: number;
  item?: EquipmentItem;
  age: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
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

interface LightningBolt {
  points: { x: number; y: number }[];
  color: string;
  life: number;
  maxLife: number;
}

interface RingWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

const WORLD_HALF = 1200;

const AFFIX_LABEL: Record<EliteAffix, string> = {
  swift: '疾行',
  armored: '石膚',
  thorns: '反傷',
  barrage: '連彈',
};

export class PixelGameEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId: number | null = null;
  private lastTime = 0;
  private hudAccum = 0;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  // Input state
  private keys = new Set<string>();
  private joyVec = { x: 0, y: 0 };
  private manualActiveTimer = 0;
  private pointerScreenX = 0;
  private pointerScreenY = 0;
  private hasPointer = false;
  private leftDown = false;
  private rightDown = false;
  private meleeChargeTime = 0;
  private leftDownConsumedAsCharge = false;

  // Player runtime state
  private started = false;
  private paused = false;
  private autoPilot = false; // Default manual dual-combat! Press Q anytime for System Auto-Pilot
  private autoEquip = true;

  private px = 0;
  private py = 0;
  private pFacingX = 1;
  private pFacingY = 0;
  private walkAnim = 0;
  private invulnTimer = 0;
  private dashTimer = 0;
  private dashVx = 0;
  private dashVy = 0;
  private lungeTimer = 0;
  private lungeVx = 0;
  private lungeVy = 0;
  private swingAnimTimer = 0;
  private swingAnimDir = 1;

  private hp = 320;
  private shield = 0;
  private qi = 100;
  private readonly maxQi = 100;

  // Combat rhythm state
  private meleeCooldown = 0;
  private meleeComboStep = 0; // 0..3
  private meleeComboResetTimer = 0;
  private rangedCooldown = 0;
  private bulletTimeTimer = 0;
  private guaranteedSuperCrit = false;

  // Progression
  private displayName = '林凡';
  private systemId: SystemId = 'drop';
  private systemLevel = 1;
  private realmIndex = 0;
  private level = 1;
  private exp = 0;
  private gold = 80;
  private counterPoints = 40;
  private enhanceStones = 15;
  private totalKills = 0;
  private comboKills = 0;
  private comboTimer = 0;
  private faceSlaps = 0;
  private mapIndex = 0;
  private waveNumber = 1;
  private waveTimer = 30;
  private abyssFloor = 1;
  private abyssTimer = 35;

  private bonusAtk = 0;
  private bonusDef = 0;
  private bonusHp = 0;
  private perks: Record<string, number> = {};
  private equipped: Partial<Record<EquipSlot, EquipmentItem>> = {};
  private inventory: EquipmentItem[] = [];
  private devouredBosses: string[] = [];

  // Cooldowns & timers
  private attackCount = 0;
  private orbitAngle = 0;
  private thunderAuraTimer = 3.2;
  private perkAirdropTimer = 42;
  private greedChestTimer = 25;
  private storyEventTimer = 48;
  private spawnTimer = 0.6;
  private dropPityCounter = 0;
  private buffLayLowTimer = 0;
  private buffBerserkTimer = 0;
  private screenShake = 0;
  private hitstopTimer = 0;
  private bossIntroBanner: { name: string; subtitle: string; portraitKey: string; timer: number } | null = null;

  private cdDash = 0;
  private cdSkill1 = 0;
  private cdSkill2 = 0;
  private cdSkill3 = 0;

  // Entities
  private nextEntityId = 1;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private hazards: HazardZone[] = [];
  private slashes: SlashArcEffect[] = [];
  private afterimages: Afterimage[] = [];
  private drops: LootDrop[] = [];
  private texts: FloatingText[] = [];
  private particles: Particle[] = [];
  private bolts: LightningBolt[] = [];
  private rings: RingWave[] = [];

  // Modal / Story states
  private activeChallenge: ActiveChallenge | null = null;
  private pendingPerkChoices: PerkDef[] | null = null;
  private pendingStoryEvent: StoryEventDef | null = null;
  private storyLogs: StoryLogEntry[] = [];
  private logSeq = 1;

  constructor(onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    this.equipped.weapon = createStarterWeapon();
    this.hp = this.computeStats().maxHp;
  }

  public attachCanvas(canvas: HTMLCanvasElement) {
    artAssets.preloadAll();
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.handleResize();
    if (!this.rafId) {
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
    this.emitHud();
  }

  public detachCanvas() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas = null;
    this.ctx = null;
  }

  public handleResize() {
    if (!this.canvas) return;
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    this.canvas.width = Math.max(320, Math.floor(w * dpr));
    this.canvas.height = Math.max(240, Math.floor(h * dpr));
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
    }
  }

  public setPointerPosition(clientX: number, clientY: number) {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointerScreenX = clientX - rect.left;
    this.pointerScreenY = clientY - rect.top;
    this.hasPointer = true;
  }

  public setMouseButton(button: number, down: boolean) {
    if (!this.started || this.paused || this.pendingPerkChoices || this.pendingStoryEvent) {
      if (!down) {
        this.leftDown = false;
        this.rightDown = false;
        this.meleeChargeTime = 0;
      }
      return;
    }
    if (button === 0) {
      if (down && !this.leftDown) {
        this.leftDown = true;
        this.meleeChargeTime = 0;
        this.leftDownConsumedAsCharge = false;
        this.manualActiveTimer = 2.5;
        this.performMeleeAttack();
      } else if (!down && this.leftDown) {
        if (this.meleeChargeTime >= 0.42 && !this.leftDownConsumedAsCharge) {
          this.performChargedIaijutsu();
        }
        this.leftDown = false;
        this.meleeChargeTime = 0;
      }
    } else if (button === 2) {
      this.rightDown = down;
      if (down) {
        this.manualActiveTimer = 2.5;
        this.performRangedAttack();
      }
    }
  }

  public triggerTouchMelee(down: boolean) {
    this.setMouseButton(0, down);
  }

  public triggerTouchRanged(down: boolean) {
    this.setMouseButton(2, down);
  }

  public setKey(code: string, down: boolean) {
    if (down) {
      const wasDown = this.keys.has(code);
      this.keys.add(code);
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        this.manualActiveTimer = 2.5;
      }
      if (code === 'KeyJ' && !wasDown) this.setMouseButton(0, true);
      if (code === 'KeyK') this.setMouseButton(2, true);
      if (code === 'Space') this.triggerDash();
      if (code === 'Digit1') this.triggerSkill1();
      if (code === 'Digit2') this.triggerSkill2();
      if (code === 'Digit3') this.triggerSkill3();
      if (code === 'KeyQ') this.toggleAutoPilot();
      if (code === 'KeyE') this.magnetizeAllDrops();
    } else {
      this.keys.delete(code);
      if (code === 'KeyJ') this.setMouseButton(0, false);
      if (code === 'KeyK') this.setMouseButton(2, false);
    }
  }

  public setJoystick(dx: number, dy: number) {
    this.joyVec.x = dx;
    this.joyVec.y = dy;
    if (Math.hypot(dx, dy) > 0.1) {
      this.manualActiveTimer = 2.5;
    }
  }

  public startNewGame(systemId: SystemId, displayName: string) {
    this.systemId = systemId;
    this.displayName = displayName.trim().slice(0, 24) || '林凡';
    this.started = true;
    this.paused = false;
    this.systemLevel = 1;
    this.realmIndex = 0;
    this.level = 1;
    this.exp = 0;
    this.gold = 80;
    this.counterPoints = 40;
    this.enhanceStones = 15;
    this.totalKills = 0;
    this.comboKills = 0;
    this.faceSlaps = 0;
    this.mapIndex = 0;
    this.waveNumber = 1;
    this.waveTimer = 30;
    this.abyssFloor = 1;
    this.abyssTimer = 35;
    this.bonusAtk = 0;
    this.bonusDef = 0;
    this.bonusHp = 0;
    this.perks = {};
    this.equipped = { weapon: createStarterWeapon() };
    this.inventory = [];
    this.devouredBosses = [];
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.slashes = [];
    this.afterimages = [];
    this.drops = [];
    this.texts = [];
    this.particles = [];
    this.bolts = [];
    this.rings = [];
    this.activeChallenge = null;
    this.pendingPerkChoices = null;
    this.pendingStoryEvent = null;
    this.bossIntroBanner = null;
    this.storyLogs = [];
    this.px = 0;
    this.py = 0;
    this.hp = this.computeStats().maxHp;
    this.shield = 0;
    this.qi = this.maxQi;
    this.meleeComboStep = 0;
    this.bulletTimeTimer = 0;
    this.guaranteedSuperCrit = false;
    this.storyEventTimer = 32;
    this.perkAirdropTimer = 42;

    sfx.playDing();
    const sys = SYSTEM_MAP[systemId];
    this.pushLog(
      '叮！系統',
      `${sys.name} 綁定完成！左鍵/J 近戰三連斬回靈氣、長按蓄力破盾、右鍵/K 遠程禦劍，Space 極限閃避觸發子彈時間！`,
      sys.accent
    );
    for (let i = 0; i < 6; i++) {
      this.spawnEnemy(false);
    }
    this.emitHud();
  }

  public setDisplayName(name: string) {
    this.displayName = name.trim().slice(0, 24) || this.displayName;
    this.emitHud();
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (p) {
      this.leftDown = false;
      this.rightDown = false;
      this.meleeChargeTime = 0;
    }
    this.emitHud();
  }

  public toggleAutoPilot() {
    this.autoPilot = !this.autoPilot;
    this.pushLog(
      '叮！系統',
      this.autoPilot
        ? '系統智能託管【已開啟】：自動近遠雙修刷怪！（打半屏 BOSS 仍建議手動閃招破盾）'
        : '已切換為【手動近遠雙攻】：左鍵/J 近斬、右鍵/K 禦劍、Space 極限閃避！',
      '#00F0FF'
    );
    this.emitHud();
  }

  public toggleAutoEquip() {
    this.autoEquip = !this.autoEquip;
    this.emitHud();
  }

  public toggleMute() {
    sfx.muted = !sfx.muted;
    this.emitHud();
  }

  public getExpToNext(): number {
    return Math.round(75 * Math.pow(1.27, this.level - 1));
  }

  public getPathCount(path: PerkPath): number {
    let count = 0;
    for (const [id, stacks] of Object.entries(this.perks)) {
      if (id.startsWith(`${path}_`) && stacks > 0) count += stacks;
    }
    return count;
  }

  public computeStats(): ComputedStats {
    const realm = REALMS[this.realmIndex] ?? REALMS[0];
    let gearAtk = 0;
    let gearDef = 0;
    let gearHp = 0;
    let gearCritRate = 0;
    let gearCritDmg = 0;
    let gearSpeed = 0;

    for (const item of Object.values(this.equipped)) {
      if (!item) continue;
      const mult = 1 + item.enhance * 0.18;
      gearAtk += item.atk * mult;
      gearDef += item.def * mult;
      gearHp += item.hp * mult;
      gearCritRate += item.critRate;
      gearCritDmg += item.critDmg;
      gearSpeed += item.speedBonus;
    }

    const devourMult =
      this.systemId === 'devour'
        ? 1 + this.devouredBosses.length * (0.08 + this.systemLevel * 0.015)
        : 1 + this.devouredBosses.length * 0.03;

    const pVitality = this.perks['blood_vitality'] || 0;
    const pPierce = this.perks['sword_pierce'] || 0;
    const pSpeed = this.perks['sword_speed'] || 0;
    const pHaste = this.perks['thunder_haste'] || 0;
    const pThunderCrit = this.perks['thunder_crit'] || 0;
    const pGreedPower = this.perks['greed_power'] || 0;
    const pMagnet = this.perks['greed_magnet'] || 0;
    const pBerserk = this.perks['blood_berserk'] || 0;

    const resonances: PerkPath[] = (['thunder', 'sword', 'blood', 'greed'] as PerkPath[]).filter(
      (path) => this.getPathCount(path) >= 3
    );

    const goldAtkBonus =
      pGreedPower > 0 ? Math.min(pGreedPower * 0.9, (this.gold / 500) * 0.04) : 0;
    const critSysGoldBonus =
      this.systemId === 'crit' && this.systemLevel >= 10
        ? Math.min(1.5, (this.gold / 1000) * 0.03)
        : 0;

    const baseHp = (260 + (this.level - 1) * 32 + this.bonusHp + gearHp) * realm.statMult * devourMult;
    const maxHp = Math.round(baseHp * (1 + pVitality * 0.22));

    const hpRatio = maxHp > 0 ? Math.max(0, Math.min(1, this.hp / maxHp)) : 1;
    const lowHpBonus = pBerserk > 0 ? (1 - hpRatio) * (0.35 + pBerserk * 0.28) : 0;
    const berserkBuffMult = this.buffBerserkTimer > 0 ? 1.45 : 1;

    const rawAtk =
      (16 + (this.level - 1) * 4.2 + this.bonusAtk + gearAtk) *
      realm.statMult *
      devourMult *
      (1 + pPierce * 0.18 + goldAtkBonus + critSysGoldBonus + lowHpBonus) *
      (resonances.includes('blood') ? 1.25 : 1) *
      berserkBuffMult;
    const atk = Math.max(6, Math.round(rawAtk));

    const def = Math.round(
      (5 + (this.level - 1) * 1.6 + this.bonusDef + gearDef) *
        realm.statMult *
        devourMult *
        (1 + pVitality * 0.2)
    );

    const critRate =
      10 +
      gearCritRate +
      pThunderCrit * 12 +
      (pBerserk > 0 ? (1 - hpRatio) * 25 : 0) +
      (this.systemId === 'crit' ? this.systemLevel * 2.5 : 0);

    const statSysCritDmg =
      this.systemId === 'stat' && this.systemLevel >= 10 ? Math.min(1.5, this.bonusAtk * 0.002) : 0;
    const critDmg = 1.65 + gearCritDmg / 100 + pSpeed * 0.18 + statSysCritDmg;

    const moveSpeed = Math.round(
      (205 + gearSpeed * 1.6) * (1 + pHaste * 0.1) * (this.buffBerserkTimer > 0 ? 1.2 : 1)
    );

    const hasteMult =
      Math.pow(0.87, pSpeed) *
      Math.pow(0.89, pHaste) *
      (this.buffBerserkTimer > 0 ? 0.68 : 1);
    const attackCooldown = Math.max(0.16, 0.42 * hasteMult);

    const pickupRadius = Math.round(100 * (1 + pMagnet * 0.55));

    const combatPower = Math.round(
      atk * 5 +
        maxHp * 0.4 +
        def * 4 +
        critRate * critDmg * 18 +
        this.systemLevel * 500 +
        this.realmIndex * 1800 +
        Object.values(this.perks).reduce((a, b) => a + b, 0) * 180
    );

    return {
      maxHp,
      atk,
      def,
      critRate,
      critDmg,
      moveSpeed,
      attackCooldown,
      pickupRadius,
      combatPower,
      resonances,
    };
  }

  public canBreakthrough(): boolean {
    if (this.realmIndex >= REALMS.length - 1) return false;
    const next = REALMS[this.realmIndex + 1];
    if (this.level < next.reqLevel) return false;
    if (next.reqAbyssFloor > 0 && this.abyssFloor < next.reqAbyssFloor) return false;
    return !this.enemies.some((e) => e.isTribulation);
  }

  public summonTribulationBoss() {
    if (!this.canBreakthrough()) return;
    const next = REALMS[this.realmIndex + 1];
    this.spawnGiantBoss({
      name: `【渡劫巨獸】${next.bossName}`,
      subtitle: `斬殺此半屏巨獸・逆天晉升【${next.name}】！`,
      kind: next.bossSprite,
      portraitKey: next.bossPortrait,
      realmIndex: next.index,
      isTribulation: true,
    });
  }

  public summonMapBossNow() {
    if (!this.started || this.enemies.some((e) => e.isBoss)) return;
    const map = MAPS[this.mapIndex] ?? MAPS[0];
    this.spawnGiantBoss({
      name: map.mapBossName,
      subtitle: `${map.name} 第 5 波半屏霸主降臨！擊碎金色護盾可觸發 2.2 倍破防虛弱！`,
      kind: map.mapBossSprite,
      portraitKey: map.mapBossPortrait,
      realmIndex: map.reqRealm,
      isTribulation: false,
    });
  }

  public summonChallengeBoss(bossId: string) {
    if (!this.started) return;
    const entry = BOSS_CATALOG.find((b) => b.id === bossId);
    if (!entry) return;
    // Clear any previous boss & hazards so the duel starts clean
    this.enemies = this.enemies.filter((e) => !e.isBoss);
    this.hazards = [];
    this.spawnGiantBoss({
      name: `【諸天巨獸】${entry.name}`,
      subtitle: `獨門絕學：${entry.signatures.join(' / ')} ｜ 二階段：${entry.phase2Skill}`,
      kind: entry.sprite,
      portraitKey: entry.portrait,
      realmIndex: Math.max(this.realmIndex, entry.realmIndex),
      isTribulation: false,
    });
  }

  private spawnGiantBoss(cfg: {
    name: string;
    subtitle: string;
    kind: SpriteKind;
    portraitKey: string;
    realmIndex: number;
    isTribulation: boolean;
  }) {
    const stats = this.computeStats();
    const map = MAPS[this.mapIndex] ?? MAPS[0];
    const abyssScale = map.isAbyss ? Math.pow(1.24, this.abyssFloor - 1) : 1;

    // Tuned for an intense 45-90s multi-phase fight (shield break halves TTK!)
    const bossHp = Math.round(
      Math.max(map.baseEnemyHp * 22 * abyssScale, stats.atk * (cfg.isTribulation ? 95 : 72))
    );
    const bossAtk = Math.round(Math.max(map.baseEnemyAtk * 1.9, stats.maxHp * 0.16));
    const maxShield = Math.round(140 + cfg.realmIndex * 55);

    const angle = Math.random() * Math.PI * 2;
    const dist = 340;
    const bx = Math.max(-WORLD_HALF + 160, Math.min(WORLD_HALF - 160, this.px + Math.cos(angle) * dist));
    const by = Math.max(-WORLD_HALF + 160, Math.min(WORLD_HALF - 160, this.py + Math.sin(angle) * dist));

    this.enemies.push({
      id: this.nextEntityId++,
      kind: cfg.kind,
      name: cfg.name,
      x: bx,
      y: by,
      vx: 0,
      vy: 0,
      radius: 82, // Massive Half-Screen Boss presence!
      hp: bossHp,
      maxHp: bossHp,
      def: Math.round(map.baseEnemyDef * 1.5),
      armorRatio: 0,
      atk: bossAtk,
      speed: 82 + cfg.realmIndex * 4,
      expValue: Math.round(this.getExpToNext() * 0.85),
      goldValue: Math.round(320 * Math.pow(1.65, cfg.realmIndex)),
      isElite: true,
      isBoss: true,
      isTribulation: cfg.isTribulation,
      isGoldGoblin: false,
      realmIndex: cfg.realmIndex,
      portraitKey: cfg.portraitKey,
      flashTimer: 0,
      specialTimer: 2.2,
      chargeWindup: 0,
      chargeDirX: 0,
      chargeDirY: 0,
      chargeDashTimer: 0,
      bossShield: maxShield,
      bossMaxShield: maxShield,
      bossPhase: 1,
      staggeredTimer: 0,
      bossPatternIdx: 0,
      currentCastName: null,
      castDisplayTimer: 0,
    });

    this.bossIntroBanner = {
      name: cfg.name,
      subtitle: cfg.subtitle,
      portraitKey: cfg.portraitKey,
      timer: 2.8,
    };

    this.rings.push({
      x: bx,
      y: by,
      radius: 20,
      maxRadius: 340,
      color: '#FF2E63',
      life: 0.85,
      maxLife: 0.85,
    });
    this.screenShake = 18;
    sfx.playBossWarn();
    this.pushLog('渡劫', `⚠ 半屏巨獸【${cfg.name}】降臨！用近戰重劈與蓄力斬擊碎金色護盾！`, '#FF2E63');
    this.emitHud();
  }

  public selectMap(index: number) {
    const map = MAPS[index];
    if (!map || this.realmIndex < map.reqRealm) return;
    this.mapIndex = index;
    this.waveNumber = 1;
    this.waveTimer = 30;
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.slashes = [];
    this.px = 0;
    this.py = 0;
    this.hp = this.computeStats().maxHp;
    this.qi = this.maxQi;
    if (map.isAbyss) {
      this.abyssTimer = 35;
      this.pushLog('秘境', `已踏入【無盡諸天深淵・第 ${this.abyssFloor} 層】！衝擊全服榜單吧！`, '#FF2E63');
    } else {
      this.pushLog('秘境', `已傳送至【${map.name}】— 第 5 波將降臨半屏霸主【${map.mapBossName}】！`, '#00F0FF');
    }
    for (let i = 0; i < 6; i++) this.spawnEnemy(false);
    this.emitHud();
  }

  public upgradeSystem() {
    if (this.systemLevel >= 10) return;
    const cost = getSystemUpgradeCost(this.systemLevel);
    if (this.counterPoints < cost) return;
    this.counterPoints -= cost;
    this.systemLevel += 1;
    sfx.playBreakthrough();
    this.rings.push({
      x: this.px,
      y: this.py,
      radius: 10,
      maxRadius: 200,
      color: '#00F0FF',
      life: 0.6,
      maxLife: 0.6,
    });
    this.pushLog(
      '叮！系統',
      `${SYSTEM_MAP[this.systemId].name} 升級至 Lv.${this.systemLevel}！外掛權限再次擴張！`,
      '#00F0FF'
    );
    this.emitHud();
  }

  public choosePerk(perkId: string) {
    if (!this.pendingPerkChoices) return;
    const current = this.perks[perkId] || 0;
    this.perks[perkId] = current + 1;
    let extraNote = '';

    if (this.systemId === 'perk' && this.systemLevel >= 5 && Math.random() < 0.35) {
      this.perks[perkId] = current + 2;
      extraNote = '（觸發系統雙倍複製 +2 層！）';
    }

    const chosen = this.pendingPerkChoices.find((p) => p.id === perkId);
    this.pendingPerkChoices = null;
    sfx.playDing();
    if (chosen) {
      this.pushLog('叮！系統', `習得逆天詞條【${chosen.name}】${extraNote}`, '#C084FC');
      const pathCount = this.getPathCount(chosen.path);
      if (pathCount === 3) {
        const meta = PERK_PATH_META[chosen.path];
        this.pushLog('叮！系統', `覺醒 ${meta.resonanceName}！${meta.resonanceDesc}`, meta.color);
      }
    }
    const stats = this.computeStats();
    this.hp = Math.min(stats.maxHp, this.hp + Math.round(stats.maxHp * 0.25));
    this.emitHud();
  }

  public rerollPerks() {
    if (!this.pendingPerkChoices) return;
    const cost = 25;
    if (this.counterPoints < cost) return;
    this.counterPoints -= cost;
    this.pendingPerkChoices = rollPerkChoices(this.perks, true);
    sfx.playDing();
    this.emitHud();
  }

  public resolveStoryChoice(choiceId: string) {
    if (!this.pendingStoryEvent) return;
    const evt = this.pendingStoryEvent;
    const choice = evt.choices.find((c) => c.id === choiceId);
    this.pendingStoryEvent = null;
    if (!choice) return;

    sfx.playDing();
    if (choice.action === 'faceslap') {
      const targetKills = 8 + Math.min(8, this.realmIndex * 2);
      this.activeChallenge = {
        id: evt.id,
        title: `打臉任務：限時斬殺 ${targetKills} 妖魔`,
        targetKills,
        currentKills: 0,
        timeLeft: 24,
        maxTime: 24,
        rewardGold: Math.round(240 * Math.pow(1.5, this.realmIndex)),
        rewardCounterPoints: Math.round(60 + this.realmIndex * 22),
        guaranteedRarity: this.realmIndex >= 3 ? 'legendary' : 'epic',
      };
      for (let i = 0; i < 5; i++) this.spawnEnemy(false);
      this.spawnEnemy(true);
      this.pushLog('打臉', `接下打臉挑戰！24 秒內清場，狠狠震撼【${evt.speaker}】！`, '#FF2E63');
    } else if (choice.action === 'laylow') {
      this.buffLayLowTimer = 30;
      this.hp = this.computeStats().maxHp;
      this.qi = this.maxQi;
      this.pushLog('叮！系統', '啟動【扮豬吃虎】狀態：30 秒內經驗與金幣翻倍，血氣全滿！', '#00F0FF');
    } else if (choice.action === 'gamble') {
      const spend = Math.floor(this.gold * 0.25);
      this.gold = Math.max(0, this.gold - spend);
      if (Math.random() < 0.62) {
        const minR: Rarity = Math.random() < 0.28 ? 'mythic' : 'legendary';
        const item = generateEquipment(this.level + 2, this.realmIndex, this.getLuckBonus() + 1.5, {
          minRarity: minR,
        });
        this.receiveItem(item);
        this.pushLog(
          '爆裝',
          `盲盒金光衝天！開出 ${RARITY_META[item.rarity].label}【${item.name}】！`,
          RARITY_META[item.rarity].color
        );
      } else {
        for (let i = 0; i < 5; i++) this.spawnGoldGoblin();
        this.pushLog('秘境', '盲盒炸開！召出 5 隻【黃金哥布林寶庫怪】，快全數收割！', '#FFD700');
      }
    } else {
      this.enhanceStones += 20 + this.realmIndex * 10;
      this.counterPoints += 35 + this.realmIndex * 12;
      this.pushLog('叮！系統', '白嫖成功！獲得一批強化石與逆襲點數！', '#2AF598');
    }
    this.emitHud();
  }

  public equipItem(itemId: string) {
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = this.inventory[idx];
    const prev = this.equipped[item.slot];
    this.inventory.splice(idx, 1);
    if (prev) this.inventory.unshift(prev);
    this.equipped[item.slot] = item;
    sfx.playLoot(true);
    this.emitHud();
  }

  public enhanceEquipped(slot: EquipSlot) {
    const item = this.equipped[slot];
    if (!item || item.enhance >= 20) return;
    const cost = getEnhanceCost(item.enhance);
    if (this.gold < cost.gold || this.enhanceStones < cost.stones) return;
    this.gold -= cost.gold;
    this.enhanceStones -= cost.stones;
    let jump = 1;
    if (this.systemId === 'crit' && this.systemLevel >= 5 && Math.random() < 0.35) {
      jump = 2;
      this.pushLog('叮！系統', `暴擊強化！【${item.name}】連跳 +2 級！`, '#FFD700');
    }
    item.enhance = Math.min(20, item.enhance + jump);
    item.powerScore = computeItemPower(item);
    sfx.playDing();
    this.emitHud();
  }

  public salvageLowRarity(maxRarity: Rarity = 'rare') {
    const limit = rarityRank(maxRarity);
    let gainedStones = 0;
    let count = 0;
    const kept: EquipmentItem[] = [];
    for (const item of this.inventory) {
      if (rarityRank(item.rarity) <= limit) {
        gainedStones += RARITY_META[item.rarity].salvage;
        count++;
      } else {
        kept.push(item);
      }
    }
    if (count === 0) return;
    this.inventory = kept;
    this.enhanceStones += gainedStones;
    if (this.systemId === 'devour' && this.systemLevel >= 5) {
      this.bonusAtk += count * 2;
      this.bonusHp += count * 12;
    }
    sfx.playLoot(false);
    this.pushLog('叮！系統', `一鍵分解 ${count} 件裝備，獲得強化石 +${gainedStones}！`, '#2AF598');
    this.emitHud();
  }

  private getAimAngle(): number {
    if (this.hasPointer && this.canvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vw = this.canvas.width / dpr;
      const vh = this.canvas.height / dpr;
      const dx = this.pointerScreenX - vw / 2;
      const dy = this.pointerScreenY - vh / 2;
      if (Math.hypot(dx, dy) > 8) return Math.atan2(dy, dx);
    }
    const nearest = this.findNearestEnemy(this.px, this.py, 520);
    if (nearest) return Math.atan2(nearest.y - this.py, nearest.x - this.px);
    return Math.atan2(this.pFacingY, this.pFacingX);
  }

  /** Left Click / J: Melee 3-Hit Combo with lunge, giant luminous slash arc, hitstop & Qi regen */
  public performMeleeAttack(forcedAngle?: number) {
    if (!this.started || this.paused || this.pendingPerkChoices || this.pendingStoryEvent) return;
    if (this.meleeCooldown > 0) return;

    const stats = this.computeStats();
    const angle = forcedAngle ?? this.getAimAngle();
    this.pFacingX = Math.cos(angle);
    this.pFacingY = Math.sin(angle);

    this.meleeComboStep = this.meleeComboResetTimer > 0 ? (this.meleeComboStep % 3) + 1 : 1;
    this.meleeComboResetTimer = 1.15;
    this.meleeCooldown = Math.max(0.16, stats.attackCooldown * (this.meleeComboStep === 3 ? 1.15 : 0.72));

    const step = this.meleeComboStep;
    const range = step === 3 ? 162 : step === 2 ? 132 : 122;
    const spread = step === 3 ? Math.PI * 1.18 : step === 2 ? Math.PI * 0.92 : Math.PI * 0.84;
    const dmgMult = step === 3 ? 2.55 : step === 2 ? 1.65 : 1.35;
    const shatter = step === 3 ? 45 : step === 2 ? 18 : 14;
    const qiPerHit = step === 3 ? 22 : step === 2 ? 14 : 12;

    // Forward melee lunge & swing tilt animation
    const lungeSpd = step === 3 ? 240 : 155;
    this.lungeTimer = step === 3 ? 0.14 : 0.1;
    this.lungeVx = Math.cos(angle) * lungeSpd;
    this.lungeVy = Math.sin(angle) * lungeSpd;
    this.swingAnimTimer = 0.18;
    this.swingAnimDir = step === 2 ? -1 : 1;

    const arcColor = step === 3 ? '#FF2E63' : step === 2 ? '#FFD700' : '#00F0FF';
    const coreColor = step === 3 ? '#FEF08A' : '#FFFFFF';

    this.slashes.push({
      x: this.px,
      y: this.py,
      angle,
      radius: range,
      spread,
      color: arcColor,
      coreColor,
      step,
      life: step === 3 ? 0.24 : 0.18,
      maxLife: step === 3 ? 0.24 : 0.18,
    });

    sfx.playMeleeSlash(step);
    this.attackCount++;

    let hits = 0;
    for (const e of [...this.enemies]) {
      const dx = e.x - this.px;
      const dy = e.y - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist > range + e.radius) continue;
      const angToEnemy = Math.atan2(dy, dx);
      const diff = Math.abs(Math.atan2(Math.sin(angToEnemy - angle), Math.cos(angToEnemy - angle)));
      if (diff <= spread * 0.55 || dist < e.radius + 26) {
        hits++;
        const ignoreArmor = step === 3;
        this.damageEnemy(e, stats.atk * dmgMult, arcColor, false, undefined, undefined, {
          heavy: step === 3,
          shatter,
          ignoreArmor,
          knockDirX: dx / (dist || 1),
          knockDirY: dy / (dist || 1),
          knockForce: step === 3 ? 220 : 115,
        });
        // Thunder strike chance on melee hit
        const tStrike = this.perks['thunder_strike'] || 0;
        if (tStrike > 0 && Math.random() < 0.34) {
          this.strikeLightning(e, stats.atk * (1.0 + tStrike * 0.35), this.perks['thunder_chain'] || 0);
        }
      }
    }

    if (hits > 0) {
      this.qi = Math.min(this.maxQi, this.qi + hits * qiPerHit);
      this.hitstopTimer = Math.max(this.hitstopTimer, step === 3 ? 0.042 : 0.022);
      this.screenShake = Math.max(this.screenShake, step === 3 ? 9 : 4);
    }

    // Sword Resonance: Step 3 unleashes bonus 8-way golden sword burst
    if (step === 3 && stats.resonances.includes('sword')) {
      for (let i = 0; i < 8; i++) {
        this.fireSwordProjectile((Math.PI * 2 * i) / 8, stats.atk * 1.25, 3, '#FFD700', 12);
      }
    }
  }

  /** Hold Left-Click / J >= 0.42s: Charged Armor-Break Iaijutsu Dash-Slash */
  private performChargedIaijutsu() {
    const stats = this.computeStats();
    const angle = this.getAimAngle();
    this.pFacingX = Math.cos(angle);
    this.pFacingY = Math.sin(angle);
    this.leftDownConsumedAsCharge = true;

    const startX = this.px;
    const startY = this.py;
    const dashDist = 250;
    const endX = Math.max(-WORLD_HALF + 40, Math.min(WORLD_HALF - 40, startX + Math.cos(angle) * dashDist));
    const endY = Math.max(-WORLD_HALF + 40, Math.min(WORLD_HALF - 40, startY + Math.sin(angle) * dashDist));

    const realm = REALMS[this.realmIndex] ?? REALMS[0];
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      this.afterimages.push({
        x: startX + (endX - startX) * t,
        y: startY + (endY - startY) * t,
        flipLeft: this.pFacingX < 0,
        spriteKind: realm.heroSprite,
        frame: i % 8,
        tint: '#FFD700',
        life: 0.34 - i * 0.04,
        maxLife: 0.34,
      });
    }

    this.px = endX;
    this.py = endY;
    this.invulnTimer = Math.max(this.invulnTimer, 0.28);
    this.swingAnimTimer = 0.24;

    this.slashes.push({
      x: (startX + endX) / 2,
      y: (startY + endY) / 2,
      angle,
      radius: 170,
      spread: Math.PI * 0.7,
      color: '#FFD700',
      coreColor: '#FFFFFF',
      step: 3,
      life: 0.28,
      maxLife: 0.28,
    });

    sfx.playChargeRelease();
    this.screenShake = 13;
    this.hitstopTimer = 0.05;

    // Hit all enemies along the Iaijutsu path (massive 85 shield shatter + armor-piercing!)
    let hitAny = false;
    for (const e of [...this.enemies]) {
      const dLine = this.pointToSegmentDist(e.x, e.y, startX, startY, endX, endY);
      if (dLine <= e.radius + 54) {
        hitAny = true;
        this.damageEnemy(e, stats.atk * 3.8, '#FFD700', true, undefined, undefined, {
          heavy: true,
          shatter: 85,
          ignoreArmor: true,
          knockDirX: Math.cos(angle),
          knockDirY: Math.sin(angle),
          knockForce: 240,
        });
      }
    }
    if (hitAny) {
      this.qi = Math.min(this.maxQi, this.qi + 35);
      this.addFloatingText(this.px, this.py - 46, '破甲居合斬！', '#FFD700', 17);
    }
  }

  /** Right Click / K: Ranged Spirit Sword Barrage (consumes Spirit Qi; regenerates via melee!) */
  public performRangedAttack(forcedAngle?: number) {
    if (!this.started || this.paused || this.pendingPerkChoices || this.pendingStoryEvent) return;
    if (this.rangedCooldown > 0) return;

    const stats = this.computeStats();
    const angle = forcedAngle ?? this.getAimAngle();
    this.pFacingX = Math.cos(angle);
    this.pFacingY = Math.sin(angle);

    const hasQi = this.qi >= 8;
    if (hasQi) {
      this.qi = Math.max(0, this.qi - 8);
      this.rangedCooldown = Math.max(0.14, stats.attackCooldown * 0.62);
    } else {
      // Out of Qi: slower light sword wave so player is never stuck, nudging melee weave
      this.rangedCooldown = Math.max(0.45, stats.attackCooldown * 1.45);
      if (Math.random() < 0.35) {
        this.addFloatingText(this.px, this.py - 40, '靈氣見底・左鍵近斬回氣!', '#38BDF8', 12);
      }
    }

    const extraSwords = this.perks['sword_multi'] || 0;
    const totalVolley = hasQi ? 1 + extraSwords : 1;
    const pierce = 1 + (this.perks['sword_pierce'] || 0) * 2;
    const spread = 0.16;
    const dmgScale = hasQi ? 1.05 : 0.58;

    for (let i = 0; i < totalVolley; i++) {
      const offset = (i - (totalVolley - 1) / 2) * spread;
      this.fireSwordProjectile(
        angle + offset,
        stats.atk * dmgScale,
        pierce,
        hasQi ? '#00F0FF' : '#94A3B8',
        hasQi ? 8 : 3
      );
    }

    this.attackCount++;
    if (stats.resonances.includes('sword') && this.attackCount % 6 === 0) {
      for (let i = 0; i < 8; i++) {
        this.fireSwordProjectile((Math.PI * 2 * i) / 8, stats.atk * 1.25, 3, '#FFD700', 10);
      }
    }
    sfx.playSlash();
  }

  public triggerDash() {
    if (!this.started || this.paused || this.pendingPerkChoices || this.pendingStoryEvent) return;
    if (this.cdDash > 0) return;

    // Check Perfect Dodge window (near imminent hazard OR near incoming projectile / charging foe)
    const nearHazard = this.hazards.some((h) => {
      if (h.shape === 'safezone' || h.timer > 0.42) return false;
      return this.isPointInHazard(this.px, this.py, h, 35);
    });
    const nearEnemyProj = this.projectiles.some(
      (p) => p.fromEnemy && Math.hypot(p.x - this.px, p.y - this.py) < 68
    );
    const nearCharger = this.enemies.some(
      (e) => (e.chargeDashTimer > 0 || e.isBoss) && Math.hypot(e.x - this.px, e.y - this.py) < e.radius + 58
    );

    this.cdDash = 2.0;
    this.dashTimer = 0.2;
    this.invulnTimer = 0.36;
    const len = Math.hypot(this.pFacingX, this.pFacingY) || 1;
    this.dashVx = (this.pFacingX / len) * 660;
    this.dashVy = (this.pFacingY / len) * 660;

    const realm = REALMS[this.realmIndex] ?? REALMS[0];
    this.afterimages.push({
      x: this.px,
      y: this.py,
      flipLeft: this.pFacingX < 0,
      spriteKind: realm.heroSprite,
      frame: Math.floor(this.walkAnim) % 8,
      tint: '#00F0FF',
      life: 0.32,
      maxLife: 0.32,
    });

    if (nearHazard || nearEnemyProj || nearCharger) {
      this.bulletTimeTimer = 0.7;
      this.qi = this.maxQi;
      this.guaranteedSuperCrit = true;
      sfx.playPerfectDodge();
      this.addFloatingText(this.px, this.py - 52, '叮！極限閃避・子彈時間！', '#00F0FF', 18);
      this.rings.push({
        x: this.px,
        y: this.py,
        radius: 15,
        maxRadius: 210,
        color: '#00F0FF',
        life: 0.45,
        maxLife: 0.45,
      });
    } else {
      sfx.playDash();
    }
    this.spawnParticles(this.px, this.py, '#00F0FF', 10);
  }

  /** Skill 1: 萬劍齊發 (360° golden sword wave burst + high shatter) */
  public triggerSkill1() {
    if (!this.started || this.paused || this.pendingPerkChoices || this.pendingStoryEvent) return;
    if (this.cdSkill1 > 0) return;
    this.cdSkill1 = 5.5;
    const stats = this.computeStats();
    const count = 14 + (this.perks['sword_multi'] || 0) * 2;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      this.fireSwordProjectile(a, stats.atk * 2.2, 4, '#FFD700', 18);
    }
    this.rings.push({
      x: this.px,
      y: this.py,
      radius: 12,
      maxRadius: 170,
      color: '#FFD700',
      life: 0.45,
      maxLife: 0.45,
    });
    this.screenShake = 7;
    sfx.playMeleeSlash(3);
  }

  /** Skill 2: 九霄天雷陣 (multi-target lightning storm + boss shatter) */
  public triggerSkill2() {
    if (!this.started || this.paused || this.pendingPerkChoices || this.pendingStoryEvent) return;
    if (this.cdSkill2 > 0) return;
    this.cdSkill2 = 8.5;
    const stats = this.computeStats();
    const targets = [...this.enemies]
      .sort((a, b) => Math.hypot(a.x - this.px, a.y - this.py) - Math.hypot(b.x - this.px, b.y - this.py))
      .slice(0, 8 + this.systemLevel);
    targets.forEach((e) => {
      this.strikeLightning(e, stats.atk * 3.2, 2, 32);
    });
    this.rings.push({
      x: this.px,
      y: this.py,
      radius: 15,
      maxRadius: 240,
      color: '#00F0FF',
      life: 0.55,
      maxLife: 0.55,
    });
    this.screenShake = 10;
    sfx.playThunder();
  }

  /** Skill 3: 系統超載・神罰 (massive cyber blast + berserk + huge shield break) */
  public triggerSkill3() {
    if (!this.started || this.paused || this.pendingPerkChoices || this.pendingStoryEvent) return;
    if (this.cdSkill3 > 0) return;
    this.cdSkill3 = 16;
    this.buffBerserkTimer = 6.5;
    this.qi = this.maxQi;
    const stats = this.computeStats();
    for (const e of [...this.enemies]) {
      const dist = Math.hypot(e.x - this.px, e.y - this.py);
      if (dist < 460 + e.radius) {
        this.damageEnemy(e, stats.atk * 5.0, '#FF2E63', true, undefined, undefined, {
          heavy: true,
          shatter: 75,
          ignoreArmor: true,
        });
      }
    }
    this.rings.push({
      x: this.px,
      y: this.py,
      radius: 20,
      maxRadius: 460,
      color: '#FF2E63',
      life: 0.75,
      maxLife: 0.75,
    });
    this.screenShake = 16;
    sfx.playBreakthrough();
    this.pushLog('叮！系統', '【系統超載・神罰降臨】！6.5 秒內攻速暴走、靈氣滿溢！', '#FF2E63');
  }

  public magnetizeAllDrops() {
    for (const d of this.drops) {
      d.age = Math.max(d.age, 99);
    }
    sfx.playLoot(false);
  }

  public triggerManualEncounter() {
    if (!this.started || this.pendingStoryEvent || this.pendingPerkChoices) return;
    this.pendingStoryEvent = randomStoryEvent();
    sfx.playDing();
    this.emitHud();
  }

  public exportProgress(): PersistedProgress {
    return {
      displayName: this.displayName,
      systemId: this.systemId,
      systemLevel: this.systemLevel,
      realmIndex: this.realmIndex,
      level: this.level,
      exp: Math.floor(this.exp),
      gold: Math.floor(this.gold),
      counterPoints: Math.floor(this.counterPoints),
      enhanceStones: Math.floor(this.enhanceStones),
      totalKills: this.totalKills,
      faceSlaps: this.faceSlaps,
      mapIndex: this.mapIndex,
      abyssFloor: this.abyssFloor,
      bonusAtk: Math.floor(this.bonusAtk),
      bonusDef: Math.floor(this.bonusDef),
      bonusHp: Math.floor(this.bonusHp),
      perks: { ...this.perks },
      equipped: { ...this.equipped },
      inventory: this.inventory.slice(0, 32),
      devouredBosses: [...this.devouredBosses],
      updatedAt: Date.now(),
    };
  }

  public importProgress(save: PersistedProgress) {
    this.displayName = save.displayName || '林凡';
    this.systemId = SYSTEM_MAP[save.systemId] ? save.systemId : 'drop';
    this.systemLevel = Math.max(1, Math.min(10, save.systemLevel || 1));
    this.realmIndex = Math.max(0, Math.min(REALMS.length - 1, save.realmIndex || 0));
    this.level = Math.max(1, save.level || 1);
    this.exp = Math.max(0, save.exp || 0);
    this.gold = Math.max(0, save.gold || 0);
    this.counterPoints = Math.max(0, save.counterPoints || 0);
    this.enhanceStones = Math.max(0, save.enhanceStones || 0);
    this.totalKills = Math.max(0, save.totalKills || 0);
    this.faceSlaps = Math.max(0, save.faceSlaps || 0);
    this.mapIndex = Math.max(0, Math.min(MAPS.length - 1, save.mapIndex || 0));
    this.abyssFloor = Math.max(1, save.abyssFloor || 1);
    this.bonusAtk = Math.max(0, save.bonusAtk || 0);
    this.bonusDef = Math.max(0, save.bonusDef || 0);
    this.bonusHp = Math.max(0, save.bonusHp || 0);
    this.perks = { ...(save.perks || {}) };
    this.equipped =
      save.equipped && Object.keys(save.equipped).length > 0
        ? { ...save.equipped }
        : { weapon: createStarterWeapon() };
    this.inventory = Array.isArray(save.inventory) ? save.inventory.slice(0, 32) : [];
    this.devouredBosses = Array.isArray(save.devouredBosses) ? [...save.devouredBosses] : [];
    this.started = true;
    this.paused = false;
    this.pendingPerkChoices = null;
    this.pendingStoryEvent = null;
    this.waveNumber = 1;
    this.waveTimer = 30;
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.slashes = [];
    this.drops = [];
    this.px = 0;
    this.py = 0;
    this.hp = this.computeStats().maxHp;
    this.qi = this.maxQi;
    for (let i = 0; i < 6; i++) this.spawnEnemy(false);
    this.pushLog(
      '叮！系統',
      `雲端道果已同步！歡迎回歸，${REALMS[this.realmIndex].name}【${this.displayName}】！`,
      '#00F0FF'
    );
    this.emitHud();
  }

  private getLuckBonus(): number {
    const dropSys = this.systemId === 'drop' ? 1.1 + this.systemLevel * 0.25 : 0;
    const luckPerk = (this.perks['greed_luck'] || 0) * 0.45;
    return dropSys + luckPerk;
  }

  private pushLog(tag: StoryLogEntry['tag'], text: string, accent: string) {
    this.storyLogs.unshift({
      id: `log_${this.logSeq++}`,
      timestamp: Date.now(),
      tag,
      text,
      accent,
    });
    if (this.storyLogs.length > 24) this.storyLogs.length = 24;
  }

  private loop = (now: number) => {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.started && !this.paused && !this.pendingPerkChoices && !this.pendingStoryEvent) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= rawDt;
      } else {
        this.update(rawDt);
      }
    }

    this.render();

    this.hudAccum += rawDt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    const stats = this.computeStats();
    const map = MAPS[this.mapIndex] ?? MAPS[0];

    // Bullet time slows enemies/hazards/enemy projectiles to 25% while hero stays full speed!
    if (this.bulletTimeTimer > 0) this.bulletTimeTimer = Math.max(0, this.bulletTimeTimer - dt);
    const enemyDt = this.bulletTimeTimer > 0 ? dt * 0.25 : dt;

    // Player & skill timers
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
    if (this.meleeComboResetTimer > 0) {
      this.meleeComboResetTimer -= dt;
      if (this.meleeComboResetTimer <= 0) this.meleeComboStep = 0;
    }
    if (this.rangedCooldown > 0) this.rangedCooldown = Math.max(0, this.rangedCooldown - dt);
    if (this.swingAnimTimer > 0) this.swingAnimTimer = Math.max(0, this.swingAnimTimer - dt);
    if (this.cdDash > 0) this.cdDash = Math.max(0, this.cdDash - dt);
    if (this.cdSkill1 > 0) this.cdSkill1 = Math.max(0, this.cdSkill1 - dt);
    if (this.cdSkill2 > 0) this.cdSkill2 = Math.max(0, this.cdSkill2 - dt);
    if (this.cdSkill3 > 0) this.cdSkill3 = Math.max(0, this.cdSkill3 - dt);
    if (this.buffLayLowTimer > 0) this.buffLayLowTimer = Math.max(0, this.buffLayLowTimer - dt);
    if (this.buffBerserkTimer > 0) this.buffBerserkTimer = Math.max(0, this.buffBerserkTimer - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 32);
    if (this.manualActiveTimer > 0) this.manualActiveTimer = Math.max(0, this.manualActiveTimer - dt);
    if (this.bossIntroBanner) {
      this.bossIntroBanner.timer -= dt;
      if (this.bossIntroBanner.timer <= 0) this.bossIntroBanner = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboKills = 0;
    }

    // Charge attack tracking & hold-fire ranged
    if (this.leftDown) {
      this.meleeChargeTime = Math.min(0.6, this.meleeChargeTime + dt);
    }
    if (this.rightDown && this.rangedCooldown <= 0) {
      this.performRangedAttack();
    }

    // Natural HP & Spirit Qi regeneration
    this.hp = Math.min(stats.maxHp, this.hp + stats.maxHp * 0.01 * dt);
    this.qi = Math.min(this.maxQi, this.qi + (this.buffBerserkTimer > 0 ? 22 : 7.5) * dt);

    // 1. Player movement (Manual OR Upgraded Dual-Combat Auto-Pilot AI)
    let mx = 0;
    let my = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (Math.hypot(this.joyVec.x, this.joyVec.y) > 0.1) {
      mx = this.joyVec.x;
      my = this.joyVec.y;
    }

    const manualMoving = Math.hypot(mx, my) > 0.08;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.px += this.dashVx * dt;
      this.py += this.dashVy * dt;
      if (Math.random() < 0.45) {
        const realm = REALMS[this.realmIndex] ?? REALMS[0];
        this.afterimages.push({
          x: this.px,
          y: this.py,
          flipLeft: this.pFacingX < 0,
          spriteKind: realm.heroSprite,
          frame: Math.floor(this.walkAnim) % 8,
          tint: '#00F0FF',
          life: 0.22,
          maxLife: 0.22,
        });
      }
    } else if (this.lungeTimer > 0) {
      this.lungeTimer -= dt;
      this.px += this.lungeVx * dt;
      this.py += this.lungeVy * dt;
    } else if (manualMoving) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
      this.pFacingX = mx;
      this.pFacingY = my;
      const chargeSlow = this.meleeChargeTime > 0.22 ? 0.55 : 1;
      this.px += mx * stats.moveSpeed * chargeSlow * dt;
      this.py += my * stats.moveSpeed * chargeSlow * dt;
      this.walkAnim += dt * 11;
    } else if (this.autoPilot && this.manualActiveTimer <= 0) {
      const ai = this.computeAutoPilotVector();
      if (Math.hypot(ai.x, ai.y) > 0.05) {
        this.pFacingX = ai.x;
        this.pFacingY = ai.y;
        this.px += ai.x * stats.moveSpeed * 0.92 * dt;
        this.py += ai.y * stats.moveSpeed * 0.92 * dt;
        this.walkAnim += dt * 9.5;
      }
      // Auto-Pilot actively weaves REAL Melee 3-Hit Combos & Ranged Spirit Swords!
      const nearest = this.findNearestEnemy(this.px, this.py, 480);
      if (nearest) {
        const dist = Math.hypot(nearest.x - this.px, nearest.y - this.py);
        const ang = Math.atan2(nearest.y - this.py, nearest.x - this.px);
        if (dist <= 130 + nearest.radius || this.qi < 20) {
          this.performMeleeAttack(ang);
        } else {
          this.performRangedAttack(ang);
        }
      }
      const nearby = this.enemies.filter((e) => Math.hypot(e.x - this.px, e.y - this.py) < 300);
      const hasBoss = this.enemies.some((e) => e.isBoss);
      if (this.cdSkill1 <= 0 && (nearby.length >= 4 || hasBoss)) this.triggerSkill1();
      if (this.cdSkill2 <= 0 && (nearby.length >= 5 || hasBoss)) this.triggerSkill2();
      if (this.cdSkill3 <= 0 && (nearby.length >= 8 || hasBoss)) this.triggerSkill3();
    }

    this.px = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, this.px));
    this.py = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, this.py));

    // 2. Orbiting Spirit Swords & Soul Orb
    const orbitCount = (this.perks['sword_orbit'] || 0) + (this.equipped.pet ? 1 : 0);
    if (orbitCount > 0) {
      this.orbitAngle += dt * 3.4;
      const orbitR = 76;
      for (let i = 0; i < orbitCount; i++) {
        const a = this.orbitAngle + (Math.PI * 2 * i) / orbitCount;
        const sx = this.px + Math.cos(a) * orbitR;
        const sy = this.py + Math.sin(a) * orbitR;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - sx, e.y - sy) < e.radius + 16 && e.flashTimer <= 0) {
            this.damageEnemy(e, stats.atk * 0.65, '#FFD700', false, undefined, undefined, { shatter: 4 });
          }
        }
      }
    }

    // 3. Thunder Aura perk
    const thunderAura = this.perks['thunder_aura'] || 0;
    if (thunderAura > 0) {
      const interval = stats.resonances.includes('thunder') ? 1.85 : 3.5;
      this.thunderAuraTimer -= dt;
      if (this.thunderAuraTimer <= 0) {
        this.thunderAuraTimer = interval;
        const nearby = this.enemies
          .filter((e) => Math.hypot(e.x - this.px, e.y - this.py) < 270)
          .slice(0, 2 + thunderAura);
        if (nearby.length > 0) {
          nearby.forEach((e) => this.strikeLightning(e, stats.atk * (1.1 + thunderAura * 0.4), 1, 10));
          sfx.playThunder();
        }
      }
    }

    // 4. Random Perk System timed airdrop
    if (this.systemId === 'perk') {
      this.perkAirdropTimer -= dt;
      if (this.perkAirdropTimer <= 0) {
        this.perkAirdropTimer = this.systemLevel >= 10 ? 28 : 44;
        const choices = rollPerkChoices(this.perks, true);
        if (choices.length > 0) {
          this.pendingPerkChoices = choices;
          sfx.playDing();
          this.pushLog('叮！系統', '【隨機詞條進化系統】空投逆天詞條三選一！', '#C084FC');
        }
      }
    }

    // 5. Greed Resonance sky chest
    if (stats.resonances.includes('greed')) {
      this.greedChestTimer -= dt;
      if (this.greedChestTimer <= 0) {
        this.greedChestTimer = 25;
        const item = generateEquipment(this.level, this.realmIndex, this.getLuckBonus() + 0.8, {
          minRarity: 'epic',
        });
        this.drops.push({
          id: this.nextEntityId++,
          x: this.px + (Math.random() - 0.5) * 100,
          y: this.py + (Math.random() - 0.5) * 100,
          kind: 'equip',
          value: 0,
          item,
          age: 0,
        });
        this.pushLog('爆裝', `【氣運之子共鳴】天降神箱，爆出【${item.name}】！`, '#2AF598');
      }
    }

    // 6. Story encounter timer (paused during giant boss fights)
    const hasBossNow = this.enemies.some((e) => e.isBoss);
    if (!this.activeChallenge && !hasBossNow) {
      this.storyEventTimer -= dt;
      if (this.storyEventTimer <= 0) {
        this.storyEventTimer = 72 + Math.random() * 25;
        this.pendingStoryEvent = randomStoryEvent();
        sfx.playDing();
      }
    }

    // 7. Active face-slap challenge countdown
    if (this.activeChallenge) {
      this.activeChallenge.timeLeft -= dt;
      if (this.activeChallenge.timeLeft <= 0) {
        this.pushLog('打臉', '限時已過，反派趁機溜走了！下次直接秒殺他！', '#94A3B8');
        this.activeChallenge = null;
      }
    }

    // 8. Map Wave 1->5 Progression OR Endless Abyss Floor Climbing
    if (map.isAbyss) {
      if (!hasBossNow) {
        this.abyssTimer -= dt;
        if (this.abyssTimer <= 0) {
          this.abyssFloor += 1;
          this.abyssTimer = 35;
          this.counterPoints += 28 + this.abyssFloor * 5;
          sfx.playLevelUp();
          this.pushLog(
            '秘境',
            `突破【無盡諸天深淵・第 ${this.abyssFloor} 層】！敵人強度全面暴漲！`,
            '#FF2E63'
          );
          if (this.abyssFloor % 3 === 0) {
            this.summonMapBossNow();
          }
        }
      }
    } else if (!hasBossNow) {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        if (this.waveNumber < 5) {
          this.waveNumber += 1;
          this.waveTimer = 30;
          if (this.waveNumber === 3) {
            this.spawnEnemy(true);
            this.spawnEnemy(true);
            this.pushLog('秘境', `【第 3 波・菁英圍剿潮】具詞條的強化菁英現身！`, '#FFD700');
          } else if (this.waveNumber === 5) {
            this.summonMapBossNow();
          } else {
            this.pushLog('秘境', `進入【${map.name}・第 ${this.waveNumber}/5 波】，妖魔實力提升！`, '#00F0FF');
          }
        } else {
          this.waveNumber = 1;
          this.waveTimer = 30;
        }
      }
    }

    // 9. Enemy spawning
    this.spawnTimer -= enemyDt;
    const maxEnemies = hasBossNow ? 12 : 24 + Math.min(22, this.waveNumber * 3 + this.realmIndex * 2);
    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      this.spawnTimer = hasBossNow ? 2.6 : Math.max(0.55, 1.3 - this.waveNumber * 0.1);
      const count = hasBossNow ? 1 : 2;
      for (let i = 0; i < count; i++) {
        this.spawnEnemy(Math.random() < (this.waveNumber >= 3 ? 0.14 : 0.06));
      }
    }

    // 10. Update Enemies & Multi-Phase Half-Screen Bosses
    for (const e of [...this.enemies]) {
      if (e.flashTimer > 0) e.flashTimer -= dt;
      if (e.castDisplayTimer > 0) {
        e.castDisplayTimer -= enemyDt;
        if (e.castDisplayTimer <= 0) e.currentCastName = null;
      }

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (e.isBoss && e.staggeredTimer > 0) {
        // Boss is STAGGERED (Shield Broken): stunned, takes 2.2x damage!
        e.staggeredTimer -= dt;
        e.vx *= 0.85;
        e.vy *= 0.85;
        if (e.staggeredTimer <= 0) {
          e.bossShield = e.bossMaxShield;
          this.pushLog('渡劫', `【${e.name}】重聚護盾恢復行動！注意閃避大招！`, '#FF2E63');
        }
        continue;
      }

      // Boar & Orc Boss Charge AI
      if ((e.kind === 'boar' || e.kind === 'boss_orc') && (e.chargeDashTimer > 0 || e.chargeWindup > 0)) {
        if (e.chargeDashTimer > 0) {
          e.chargeDashTimer -= enemyDt;
          const spd = e.isBoss ? 520 : 370;
          e.vx = e.chargeDirX * spd;
          e.vy = e.chargeDirY * spd;
        } else if (e.chargeWindup > 0) {
          e.chargeWindup -= enemyDt;
          e.vx *= 0.78;
          e.vy *= 0.78;
          if (e.chargeWindup <= 0) {
            e.chargeDashTimer = e.isBoss ? 0.62 : 0.52;
          }
        }
      } else if (e.kind === 'boar' && !e.isBoss) {
        e.specialTimer -= enemyDt;
        if (e.specialTimer <= 0 && dist < 320 && dist > 80) {
          e.specialTimer = 4.5;
          e.chargeWindup = 0.65;
          e.chargeDirX = dx / dist;
          e.chargeDirY = dy / dist;
          this.hazards.push({
            shape: 'line',
            x: e.x,
            y: e.y,
            radius: 0,
            angle: Math.atan2(dy, dx),
            spread: 0,
            length: 290,
            width: 34,
            timer: 0.65,
            maxTimer: 0.65,
            damage: Math.round(e.atk * 1.4),
            color: '#F97316',
          });
        } else {
          e.vx += ((dx / dist) * e.speed - e.vx) * Math.min(1, enemyDt * 5);
          e.vy += ((dy / dist) * e.speed - e.vy) * Math.min(1, enemyDt * 5);
        }
      } else if ((e.kind === 'goblin' || e.kind === 'necromancer') && !e.isBoss) {
        // Ranged kiting behavior: keep ~240px distance
        const desiredSpd = dist < 190 ? -e.speed * 0.7 : dist > 270 ? e.speed : 0;
        e.vx += ((dx / dist) * desiredSpd - e.vx) * Math.min(1, enemyDt * 5);
        e.vy += ((dy / dist) * desiredSpd - e.vy) * Math.min(1, enemyDt * 5);
      } else {
        const desiredSpeed = e.isGoldGoblin ? -e.speed * 0.9 : e.speed;
        e.vx += ((dx / dist) * desiredSpeed - e.vx) * Math.min(1, enemyDt * 5.5);
        e.vy += ((dy / dist) * desiredSpeed - e.vy) * Math.min(1, enemyDt * 5.5);
      }

      e.x += e.vx * enemyDt;
      e.y += e.vy * enemyDt;
      e.x = Math.max(-WORLD_HALF + e.radius, Math.min(WORLD_HALF - e.radius, e.x));
      e.y = Math.max(-WORLD_HALF + e.radius, Math.min(WORLD_HALF - e.radius, e.y));

      // Contact damage
      if (!e.isGoldGoblin && dist < e.radius + 16) {
        this.damagePlayer(e.atk, e);
      }

      // Boss Multi-Phase Signature Rotation!
      if (e.isBoss) {
        if (e.bossPhase === 1 && e.hp <= e.maxHp * 0.5) {
          e.bossPhase = 2;
          e.speed = Math.round(e.speed * 1.25);
          e.bossShield = e.bossMaxShield;
          e.specialTimer = 1.1;
          this.screenShake = 18;
          sfx.playBossWarn();
          this.rings.push({
            x: e.x,
            y: e.y,
            radius: 30,
            maxRadius: 420,
            color: '#FF2E63',
            life: 0.8,
            maxLife: 0.8,
          });
          this.pushLog(
            '渡劫',
            `🔥 【${e.name}】進入【二階段狂暴】！解鎖終極天劫審判——請緊盯青色太極安全陣！`,
            '#FF2E63'
          );
        }

        e.specialTimer -= enemyDt;
        if (e.specialTimer <= 0) {
          this.executeBossSkill(e);
        }
      } else if (
        e.kind === 'slime' ||
        e.kind === 'skeleton' ||
        e.kind === 'disciple' ||
        e.kind === 'goblin' ||
        e.kind === 'necromancer' ||
        e.kind === 'bomber' ||
        e.eliteAffix === 'barrage'
      ) {
        e.specialTimer -= enemyDt;
        if (e.specialTimer <= 0 && dist < 420) {
          if (e.kind === 'slime') {
            // Slime: telegraphed jump-slam circle!
            if (dist < 240) {
              e.specialTimer = 3.6;
              this.hazards.push({
                shape: 'circle',
                x: this.px,
                y: this.py,
                radius: 48,
                angle: 0,
                spread: 0,
                length: 0,
                width: 0,
                timer: 0.78,
                maxTimer: 0.78,
                damage: Math.round(e.atk * 1.35),
                color: '#2AF598',
                leapEntityId: e.id,
              });
            }
          } else if (e.kind === 'skeleton') {
            // Skeleton Swordsman: close-range telegraphed crimson cleave cone!
            if (dist < 155) {
              e.specialTimer = 3.0;
              this.hazards.push({
                shape: 'cone',
                x: e.x,
                y: e.y,
                radius: 135,
                angle: Math.atan2(dy, dx),
                spread: Math.PI * 0.65,
                length: 0,
                width: 0,
                timer: 0.68,
                maxTimer: 0.68,
                damage: Math.round(e.atk * 1.45),
                color: '#FB7185',
              });
            }
          } else if (e.kind === 'disciple') {
            // Arrogant Outer Disciple: sect sword wave + cheeky taunt!
            e.specialTimer = 3.1;
            const ang = Math.atan2(dy, dx);
            this.projectiles.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(ang) * 280,
              vy: Math.sin(ang) * 280,
              radius: 9,
              damage: Math.round(e.atk * 1.2),
              shatter: 0,
              isCrit: false,
              isSuperCrit: false,
              pierce: 1,
              hitIds: new Set(),
              life: 2.0,
              color: '#38BDF8',
              fromEnemy: true,
              angle: ang,
            });
            if (Math.random() < 0.45) {
              const taunts = ['「就這？廢柴！」', '「吃我宗門劍氣！」', '「別想逃！」'];
              this.addFloatingText(e.x, e.y - 36, taunts[Math.floor(Math.random() * taunts.length)], '#38BDF8', 11);
            }
          } else if (e.kind === 'bomber') {
            e.specialTimer = 3.6;
            this.hazards.push({
              shape: 'circle',
              x: this.px,
              y: this.py,
              radius: 54,
              angle: 0,
              spread: 0,
              length: 0,
              width: 0,
              timer: 1.15,
              maxTimer: 1.15,
              damage: Math.round(e.atk * 1.5),
              color: '#F97316',
            });
          } else if (e.kind === 'goblin' || e.eliteAffix === 'barrage') {
            e.specialTimer = e.eliteAffix === 'barrage' ? 2.4 : 3.0;
            const baseAng = Math.atan2(dy, dx);
            for (let k = -1; k <= 1; k++) {
              const a = baseAng + k * 0.22;
              this.projectiles.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 240,
                vy: Math.sin(a) * 240,
                radius: 7,
                damage: Math.round(e.atk * 1.05),
                shatter: 0,
                isCrit: false,
                isSuperCrit: false,
                pierce: 1,
                hitIds: new Set(),
                life: 2.2,
                color: '#FACC15',
                fromEnemy: true,
                angle: a,
              });
            }
          } else {
            e.specialTimer = 2.8;
            const ang = Math.atan2(dy, dx);
            this.projectiles.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(ang) * 225,
              vy: Math.sin(ang) * 225,
              radius: 8,
              damage: Math.round(e.atk * 1.15),
              shatter: 0,
              isCrit: false,
              isSuperCrit: false,
              pierce: 1,
              hitIds: new Set(),
              life: 2.3,
              color: '#C084FC',
              fromEnemy: true,
              angle: ang,
            });
          }
        }
      }
    }

    // Soft enemy separation
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      for (let j = i + 1; j < Math.min(this.enemies.length, i + 12); j++) {
        const b = this.enemies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = (a.radius + b.radius) * 0.82;
        if (d > 0.1 && d < minD) {
          const push = (minD - d) * 0.35;
          const nx = dx / d;
          const ny = dy / d;
          if (!a.isBoss) {
            a.x -= nx * push;
            a.y -= ny * push;
          }
          if (!b.isBoss) {
            b.x += nx * push;
            b.y += ny * push;
          }
        }
      }
    }

    // 11. Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const pDt = p.fromEnemy ? enemyDt : dt;
      p.x += p.vx * pDt;
      p.y += p.vy * pDt;
      p.life -= pDt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromEnemy) {
        if (Math.hypot(p.x - this.px, p.y - this.py) < p.radius + 14) {
          this.damagePlayer(p.damage);
          this.projectiles.splice(i, 1);
        }
      } else {
        for (const e of [...this.enemies]) {
          if (p.hitIds.has(e.id)) continue;
          if (Math.hypot(p.x - e.x, p.y - e.y) < p.radius + e.radius) {
            p.hitIds.add(e.id);
            const kLen = Math.hypot(p.vx, p.vy) || 1;
            this.damageEnemy(e, p.damage, p.color, false, p.isCrit, p.isSuperCrit, {
              shatter: p.shatter,
              knockDirX: p.vx / kLen,
              knockDirY: p.vy / kLen,
              knockForce: 65,
            });
            const tStrike = this.perks['thunder_strike'] || 0;
            if (tStrike > 0 && Math.random() < 0.25) {
              this.strikeLightning(e, stats.atk * (0.9 + tStrike * 0.3), this.perks['thunder_chain'] || 0, 8);
            }
            p.pierce -= 1;
            if (p.pierce <= 0) {
              this.projectiles.splice(i, 1);
              break;
            }
          }
        }
      }
    }

    // 12. Update Boss & Enemy Telegraph Hazards (Circle / Cone / Line / SafeZone / Gravity Pull / Leap Slam!)
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timer -= enemyDt;

      // Gravity Black Hole pull (Void Golem / Chaos God!)
      if (h.pullStrength && h.pullStrength > 0 && this.dashTimer <= 0) {
        const dx = h.x - this.px;
        const dy = h.y - this.py;
        const dist = Math.hypot(dx, dy);
        if (dist > 14 && dist < 390) {
          this.px += (dx / dist) * h.pullStrength * enemyDt;
          this.py += (dy / dist) * h.pullStrength * enemyDt;
        }
      }

      if (h.timer <= 0) {
        // Leap Slam (Slime & Slime King land right in the crater!)
        if (h.leapEntityId) {
          const leaper = this.enemies.find((en) => en.id === h.leapEntityId);
          if (leaper) {
            leaper.x = Math.max(-WORLD_HALF + leaper.radius, Math.min(WORLD_HALF - leaper.radius, h.x));
            leaper.y = Math.max(-WORLD_HALF + leaper.radius, Math.min(WORLD_HALF - leaper.radius, h.y));
          }
        }

        if (h.shape === 'safezone') {
          const safe = Math.hypot(this.px - h.x, this.py - h.y) <= h.radius + 12;
          this.screenShake = 16;
          sfx.playThunder();
          if (!safe) {
            this.damagePlayer(h.damage);
            this.addFloatingText(this.px, this.py - 48, '未進安全陣・天劫重創！', '#FF2E63', 16);
          } else {
            this.addFloatingText(this.px, this.py - 48, '安全躲過天劫！', '#2AF598', 16);
          }
          this.rings.push({
            x: h.x,
            y: h.y,
            radius: h.radius,
            maxRadius: 520,
            color: '#00F0FF',
            life: 0.45,
            maxLife: 0.45,
          });
        } else {
          if (this.isPointInHazard(this.px, this.py, h, 8)) {
            this.damagePlayer(h.damage);
          }
          if (h.shape === 'circle' || h.shape === 'cone') {
            this.rings.push({
              x: h.x,
              y: h.y,
              radius: 20,
              maxRadius: h.radius,
              color: h.color,
              life: 0.35,
              maxLife: 0.35,
            });
          }
          this.spawnParticles(h.x, h.y, h.color, 14);
          this.screenShake = Math.max(this.screenShake, 7);
        }
        this.hazards.splice(i, 1);
      }
    }

    // 13. Update drops
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      const dx = this.px - d.x;
      const dy = this.py - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      const pullRange = d.age > 50 ? 2000 : stats.pickupRadius;
      if (dist < pullRange) {
        const pullSpeed = d.age > 50 ? 640 : 380;
        d.x += (dx / dist) * pullSpeed * dt;
        d.y += (dy / dist) * pullSpeed * dt;
      }
      if (dist < 24) {
        this.collectDrop(d);
        this.drops.splice(i, 1);
      }
    }

    // 14. Update visual FX
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.y += t.vy * dt;
      t.life -= dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      r.radius = r.maxRadius * (1 - r.life / r.maxLife);
      if (r.life <= 0) this.rings.splice(i, 1);
    }
  }

  private spawnEnemyOrbRing(
    x: number,
    y: number,
    count: number,
    speed: number,
    damage: number,
    color: string,
    spinOffset = 0
  ) {
    for (let i = 0; i < count; i++) {
      const a = spinOffset + (Math.PI * 2 * i) / count;
      this.projectiles.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 9,
        damage,
        shatter: 0,
        isCrit: false,
        isSuperCrit: false,
        pierce: 1,
        hitIds: new Set(),
        life: 3.4,
        color,
        fromEnemy: true,
        angle: a,
      });
    }
  }

  private spawnSafeZoneHazard(damage: number, label: string, duration = 2.3) {
    const safeAng = Math.random() * Math.PI * 2;
    const sx = Math.max(-WORLD_HALF + 180, Math.min(WORLD_HALF - 180, this.px + Math.cos(safeAng) * 200));
    const sy = Math.max(-WORLD_HALF + 180, Math.min(WORLD_HALF - 180, this.py + Math.sin(safeAng) * 200));
    this.hazards.push({
      shape: 'safezone',
      x: sx,
      y: sy,
      radius: 108,
      angle: 0,
      spread: 0,
      length: 0,
      width: 0,
      timer: duration,
      maxTimer: duration,
      damage,
      color: '#00F0FF',
      label,
    });
  }

  private spawnBossMinions(kind: SpriteKind, boss: EnemyEntity, count: number) {
    if (this.enemies.length > 26) return;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const mx = Math.max(-WORLD_HALF + 70, Math.min(WORLD_HALF - 70, boss.x + Math.cos(a) * 140));
      const my = Math.max(-WORLD_HALF + 70, Math.min(WORLD_HALF - 70, boss.y + Math.sin(a) * 140));
      this.spawnEnemy(false, { forcedKind: kind, forcedX: mx, forcedY: my });
    }
  }

  /** All 9 Half-Screen Bosses feature their own completely distinct signature kits! */
  private executeBossSkill(boss: EnemyEntity) {
    const dx = this.px - boss.x;
    const dy = this.py - boss.y;
    const angToPlayer = Math.atan2(dy, dx);
    const p2 = boss.bossPhase === 2;
    const pattern = boss.bossPatternIdx % (p2 ? 4 : 3);
    boss.bossPatternIdx += 1;
    boss.specialTimer = p2 ? 2.4 : 3.2;

    const cast = (title: string, dur = 1.6) => {
      boss.currentCastName = title;
      boss.castDisplayTimer = dur;
    };

    // 1. 狂暴靈氣史萊姆王
    if (boss.kind === 'boss_slime') {
      if (pattern === 0) {
        cast('【巨王裂地彈跳】');
        this.hazards.push({
          shape: 'circle',
          x: this.px,
          y: this.py,
          radius: 195,
          angle: 0,
          spread: 0,
          length: 0,
          width: 0,
          timer: p2 ? 0.95 : 1.2,
          maxTimer: p2 ? 0.95 : 1.2,
          damage: Math.round(boss.atk * 1.8),
          color: '#2AF598',
          leapEntityId: boss.id,
        });
        sfx.playBossWarn();
      } else if (pattern === 1) {
        cast('【五連靈泥毒雨】');
        for (let i = 0; i < (p2 ? 6 : 5); i++) {
          const a = (Math.PI * 2 * i) / 5 + Math.random() * 0.3;
          const r = i === 0 ? 0 : 120 + Math.random() * 80;
          this.hazards.push({
            shape: 'circle',
            x: this.px + Math.cos(a) * r,
            y: this.py + Math.sin(a) * r,
            radius: 68,
            angle: 0,
            spread: 0,
            length: 0,
            width: 0,
            timer: 0.95 + i * 0.12,
            maxTimer: 0.95 + i * 0.12,
            damage: Math.round(boss.atk * 1.35),
            color: '#2AF598',
          });
        }
        sfx.playSlash();
      } else if (pattern === 2) {
        cast('【分裂王潮】');
        this.spawnBossMinions('slime', boss, p2 ? 4 : 3);
        this.spawnEnemyOrbRing(boss.x, boss.y, 10, 200, Math.round(boss.atk * 1.05), '#2AF598');
        sfx.playThunder();
      } else {
        cast('【萬泥吞天・太極安全陣！】', 2.4);
        this.spawnSafeZoneHazard(Math.round(boss.atk * 2.3), '萬泥吞天', 2.3);
        sfx.playBossWarn();
      }
      return;
    }

    // 2. 貪婪妖市金甲妖王
    if (boss.kind === 'boss_goblin') {
      if (pattern === 0) {
        cast('【六連金幣爆破雨】');
        for (let i = 0; i < 6; i++) {
          this.hazards.push({
            shape: 'circle',
            x: this.px + (Math.random() - 0.5) * 260,
            y: this.py + (Math.random() - 0.5) * 260,
            radius: 64,
            angle: 0,
            spread: 0,
            length: 0,
            width: 0,
            timer: 0.9 + i * 0.1,
            maxTimer: 0.9 + i * 0.1,
            damage: Math.round(boss.atk * 1.45),
            color: '#FFD700',
          });
        }
        sfx.playLoot(true);
      } else if (pattern === 1) {
        cast('【召喚妖市炸彈小隊】');
        this.spawnBossMinions('bomber', boss, p2 ? 3 : 2);
        for (let k = -3; k <= 3; k++) {
          const a = angToPlayer + k * 0.16;
          this.projectiles.push({
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * 260,
            vy: Math.sin(a) * 260,
            radius: 9,
            damage: Math.round(boss.atk * 1.1),
            shatter: 0,
            isCrit: false,
            isSuperCrit: false,
            pierce: 1,
            hitIds: new Set(),
            life: 2.8,
            color: '#FFD700',
            fromEnemy: true,
            angle: a,
          });
        }
        sfx.playSlash();
      } else if (pattern === 2) {
        cast('【貪婪金柱掃射】');
        this.hazards.push({
          shape: 'line',
          x: boss.x,
          y: boss.y,
          radius: 0,
          angle: angToPlayer,
          spread: 0,
          length: 700,
          width: 112,
          timer: p2 ? 0.85 : 1.05,
          maxTimer: p2 ? 0.85 : 1.05,
          damage: Math.round(boss.atk * 1.9),
          color: '#FFD700',
        });
        sfx.playThunder();
      } else {
        cast('【黃金天劫・安全陣審判！】', 2.4);
        this.spawnSafeZoneHazard(Math.round(boss.atk * 2.3), '黃金天劫', 2.25);
        this.spawnEnemyOrbRing(boss.x, boss.y, 12, 220, Math.round(boss.atk * 1.1), '#FFD700');
        sfx.playBossWarn();
      }
      return;
    }

    // 3. 血斧獸人酋長
    if (boss.kind === 'boss_orc') {
      if (pattern === 0) {
        cast('【狂暴實戰衝鋒】');
        const dist = Math.hypot(dx, dy) || 1;
        boss.chargeWindup = p2 ? 0.65 : 0.82;
        boss.chargeDirX = dx / dist;
        boss.chargeDirY = dy / dist;
        this.hazards.push({
          shape: 'line',
          x: boss.x,
          y: boss.y,
          radius: 0,
          angle: angToPlayer,
          spread: 0,
          length: 620,
          width: 105,
          timer: boss.chargeWindup,
          maxTimer: boss.chargeWindup,
          damage: Math.round(boss.atk * 1.85),
          color: '#FB923C',
        });
        sfx.playBossWarn();
      } else if (pattern === 1) {
        cast('【175° 血斧巨劈】');
        this.hazards.push({
          shape: 'cone',
          x: boss.x,
          y: boss.y,
          radius: 340,
          angle: angToPlayer,
          spread: Math.PI * 0.96,
          length: 0,
          width: 0,
          timer: p2 ? 0.9 : 1.12,
          maxTimer: p2 ? 0.9 : 1.12,
          damage: Math.round(boss.atk * 1.9),
          color: '#FF2E63',
        });
        sfx.playMeleeSlash(3);
      } else if (pattern === 2) {
        cast('【三環裂地震波】');
        [140, 240, 340].forEach((rad, idx) => {
          this.hazards.push({
            shape: 'circle',
            x: boss.x,
            y: boss.y,
            radius: rad,
            angle: 0,
            spread: 0,
            length: 0,
            width: 0,
            timer: 0.8 + idx * 0.32,
            maxTimer: 0.8 + idx * 0.32,
            damage: Math.round(boss.atk * 1.4),
            color: '#FB923C',
          });
        });
        sfx.playThunder();
      } else {
        cast('【戰神血怒・安全陣審判！】', 2.4);
        this.spawnSafeZoneHazard(Math.round(boss.atk * 2.4), '戰神血怒', 2.2);
        sfx.playBossWarn();
      }
      return;
    }

    // 4. 暗影鎮墓骨龍
    if (boss.kind === 'boss_dragon') {
      if (pattern === 0) {
        cast('【雙道冥焰死光】');
        [-0.28, 0.28].forEach((off) => {
          this.hazards.push({
            shape: 'line',
            x: boss.x,
            y: boss.y,
            radius: 0,
            angle: angToPlayer + off,
            spread: 0,
            length: 720,
            width: 84,
            timer: p2 ? 0.85 : 1.05,
            maxTimer: p2 ? 0.85 : 1.05,
            damage: Math.round(boss.atk * 1.85),
            color: '#C084FC',
          });
        });
        sfx.playThunder();
      } else if (pattern === 1) {
        cast('【亡靈骸骨軍團】');
        this.spawnBossMinions('skeleton', boss, 3);
        if (p2) this.spawnBossMinions('necromancer', boss, 1);
        sfx.playBossWarn();
      } else if (pattern === 2) {
        cast('【16 連魂火螺旋】');
        const spin = performance.now() * 0.002;
        this.spawnEnemyOrbRing(boss.x, boss.y, p2 ? 20 : 16, 220, Math.round(boss.atk * 1.15), '#C084FC', spin);
        sfx.playSlash();
      } else {
        cast('【幽冥龍嘯・太極安全陣！】', 2.4);
        this.spawnSafeZoneHazard(Math.round(boss.atk * 2.4), '幽冥龍嘯', 2.25);
        sfx.playBossWarn();
      }
      return;
    }

    // 5. 勢利執法大長老
    if (boss.kind === 'boss_elder') {
      if (pattern === 0) {
        cast('【宗門八卦禁錮陣】');
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i) / 6;
          this.hazards.push({
            shape: 'circle',
            x: this.px + Math.cos(a) * 145,
            y: this.py + Math.sin(a) * 145,
            radius: 66,
            angle: 0,
            spread: 0,
            length: 0,
            width: 0,
            timer: p2 ? 0.95 : 1.18,
            maxTimer: p2 ? 0.95 : 1.18,
            damage: Math.round(boss.atk * 1.55),
            color: '#F472B6',
          });
        }
        sfx.playThunder();
      } else if (pattern === 1) {
        cast('【四連追蹤天雷】');
        for (let i = 0; i < 4; i++) {
          this.hazards.push({
            shape: 'circle',
            x: this.px + (i - 1.5) * 65,
            y: this.py + ((i % 2 === 0 ? 1 : -1) * 45),
            radius: 74,
            angle: 0,
            spread: 0,
            length: 0,
            width: 0,
            timer: 0.8 + i * 0.22,
            maxTimer: 0.8 + i * 0.22,
            damage: Math.round(boss.atk * 1.5),
            color: '#00F0FF',
          });
        }
        sfx.playThunder();
      } else if (pattern === 2) {
        cast('【威壓扇形巨掌】');
        this.hazards.push({
          shape: 'cone',
          x: boss.x,
          y: boss.y,
          radius: 320,
          angle: angToPlayer,
          spread: Math.PI * 0.85,
          length: 0,
          width: 0,
          timer: p2 ? 0.88 : 1.1,
          maxTimer: p2 ? 0.88 : 1.1,
          damage: Math.round(boss.atk * 1.8),
          color: '#F472B6',
        });
        sfx.playBossWarn();
      } else {
        cast('【宗法極刑・安全陣審判！】', 2.4);
        this.spawnBossMinions('enforcer', boss, 2);
        this.spawnSafeZoneHazard(Math.round(boss.atk * 2.4), '宗法極刑', 2.2);
        sfx.playBossWarn();
      }
      return;
    }

    // 6. 天驕大師兄・傲天
    if (boss.kind === 'boss_aotian') {
      if (pattern === 0) {
        cast('【瞬步背刺・極影斬！】');
        // Teleport right behind player!
        const behindX = Math.max(-WORLD_HALF + 140, Math.min(WORLD_HALF - 140, this.px - this.pFacingX * 135));
        const behindY = Math.max(-WORLD_HALF + 140, Math.min(WORLD_HALF - 140, this.py - this.pFacingY * 135));
        boss.x = behindX;
        boss.y = behindY;
        this.addFloatingText(boss.x, boss.y - 110, '「廢柴，看身後！」', '#FF2E63', 16);
        const backAng = Math.atan2(this.py - boss.y, this.px - boss.x);
        this.hazards.push({
          shape: 'cone',
          x: boss.x,
          y: boss.y,
          radius: 280,
          angle: backAng,
          spread: Math.PI * 0.8,
          length: 0,
          width: 0,
          timer: p2 ? 0.78 : 0.94,
          maxTimer: p2 ? 0.78 : 0.94,
          damage: Math.round(boss.atk * 1.95),
          color: '#FF2E63',
        });
        sfx.playDash();
      } else if (pattern === 1) {
        cast('【萬劍歸宗對轟】');
        this.spawnEnemyOrbRing(boss.x, boss.y, p2 ? 18 : 14, 275, Math.round(boss.atk * 1.15), '#FFD700', angToPlayer);
        sfx.playMeleeSlash(3);
      } else if (pattern === 2) {
        cast('【破天十字劍氣】');
        const base = p2 ? Math.PI / 4 : 0;
        for (let i = 0; i < 4; i++) {
          this.hazards.push({
            shape: 'line',
            x: boss.x,
            y: boss.y,
            radius: 0,
            angle: base + (Math.PI / 2) * i,
            spread: 0,
            length: 700,
            width: 78,
            timer: p2 ? 0.85 : 1.05,
            maxTimer: p2 ? 0.85 : 1.05,
            damage: Math.round(boss.atk * 1.8),
            color: '#FFD700',
          });
        }
        sfx.playThunder();
      } else {
        cast('【天驕領域・安全陣絕殺！】', 2.4);
        this.spawnBossMinions('disciple', boss, 3);
        this.spawnSafeZoneHazard(Math.round(boss.atk * 2.5), '天驕領域', 2.15);
        sfx.playBossWarn();
      }
      return;
    }

    // 7. 虛空滅世魔像
    if (boss.kind === 'boss_golem') {
      if (pattern === 0) {
        cast('【虛空黑洞引力吸人！】', 1.8);
        this.hazards.push({
          shape: 'circle',
          x: boss.x,
          y: boss.y,
          radius: 175,
          angle: 0,
          spread: 0,
          length: 0,
          width: 0,
          timer: p2 ? 1.25 : 1.5,
          maxTimer: p2 ? 1.25 : 1.5,
          damage: Math.round(boss.atk * 2.0),
          color: '#A855F7',
          pullStrength: p2 ? 175 : 135,
          label: '引力黑洞!',
        });
        sfx.playBossWarn();
      } else if (pattern === 1) {
        cast('【七連虛空隕石雨】');
        for (let i = 0; i < 7; i++) {
          this.hazards.push({
            shape: 'circle',
            x: this.px + (Math.random() - 0.5) * 320,
            y: this.py + (Math.random() - 0.5) * 320,
            radius: 76,
            angle: 0,
            spread: 0,
            length: 0,
            width: 0,
            timer: 0.9 + i * 0.11,
            maxTimer: 0.9 + i * 0.11,
            damage: Math.round(boss.atk * 1.55),
            color: '#A855F7',
          });
        }
        sfx.playThunder();
      } else if (pattern === 2) {
        cast('【20 連重力彈幕】');
        this.spawnEnemyOrbRing(boss.x, boss.y, 20, 185, Math.round(boss.atk * 1.15), '#A855F7', performance.now() * 0.002);
        sfx.playSlash();
      } else {
        cast('【虛空坍縮・安全陣審判！】', 2.4);
        this.spawnSafeZoneHazard(Math.round(boss.atk * 2.5), '虛空坍縮', 2.15);
        sfx.playBossWarn();
      }
      return;
    }

    // 8. 天道裁決化身
    if (boss.kind === 'boss_thunder') {
      if (pattern === 0) {
        cast('【九宮格天雷棋盤】');
        const step = 155;
        for (let r = -1; r <= 1; r++) {
          for (let c = -1; c <= 1; c++) {
            if ((r + c) % 2 !== 0 && !p2) continue; // checkerboard safe tiles!
            if (r === 0 && c === 0) continue; // leave center escape
            this.hazards.push({
              shape: 'circle',
              x: this.px + c * step,
              y: this.py + r * step,
              radius: 68,
              angle: 0,
              spread: 0,
              length: 0,
              width: 0,
              timer: p2 ? 0.92 : 1.12,
              maxTimer: p2 ? 0.92 : 1.12,
              damage: Math.round(boss.atk * 1.65),
              color: '#00F0FF',
            });
          }
        }
        sfx.playThunder();
      } else if (pattern === 1) {
        cast('【三叉雷罰射線】');
        [-0.36, 0, 0.36].forEach((off) => {
          this.hazards.push({
            shape: 'line',
            x: boss.x,
            y: boss.y,
            radius: 0,
            angle: angToPlayer + off,
            spread: 0,
            length: 720,
            width: 78,
            timer: p2 ? 0.82 : 1.02,
            maxTimer: p2 ? 0.82 : 1.02,
            damage: Math.round(boss.atk * 1.85),
            color: '#00F0FF',
          });
        });
        sfx.playThunder();
      } else if (pattern === 2) {
        cast('【18 連電球風暴】');
        this.spawnEnemyOrbRing(boss.x, boss.y, 18, 255, Math.round(boss.atk * 1.15), '#00F0FF', performance.now() * 0.003);
        sfx.playSlash();
      } else {
        cast('【天道滅世・太極安全陣！】', 2.4);
        this.spawnSafeZoneHazard(Math.round(boss.atk * 2.6), '天道滅世', 2.1);
        sfx.playBossWarn();
      }
      return;
    }

    // 9. 混沌原初古神 (Final Boss — Combines Cross Lasers, Counter-Spinning Bullet Hell, Black Hole & Fast Judgment!)
    if (pattern === 0) {
      cast('【四向十字滅世雷射】');
      const offset = (boss.bossPatternIdx % 2) * (Math.PI / 4);
      for (let i = 0; i < 4; i++) {
        this.hazards.push({
          shape: 'line',
          x: boss.x,
          y: boss.y,
          radius: 0,
          angle: offset + (Math.PI / 2) * i,
          spread: 0,
          length: 760,
          width: 86,
          timer: p2 ? 0.82 : 1.0,
          maxTimer: p2 ? 0.82 : 1.0,
          damage: Math.round(boss.atk * 2.0),
          color: '#FF2E63',
        });
      }
      sfx.playThunder();
    } else if (pattern === 1) {
      cast('【雙向旋轉混沌彈幕】');
      const spin = performance.now() * 0.002;
      this.spawnEnemyOrbRing(boss.x, boss.y, 16, 240, Math.round(boss.atk * 1.15), '#FF2E63', spin);
      this.spawnEnemyOrbRing(boss.x, boss.y, 12, 175, Math.round(boss.atk * 1.15), '#FFD700', -spin);
      sfx.playSlash();
    } else if (pattern === 2) {
      cast('【原初黑洞隕滅】');
      this.hazards.push({
        shape: 'circle',
        x: boss.x,
        y: boss.y,
        radius: 190,
        angle: 0,
        spread: 0,
        length: 0,
        width: 0,
        timer: 1.35,
        maxTimer: 1.35,
        damage: Math.round(boss.atk * 2.1),
        color: '#FF2E63',
        pullStrength: 165,
        label: '原初吞噬!',
      });
      for (let i = 0; i < 4; i++) {
        this.hazards.push({
          shape: 'circle',
          x: this.px + (Math.random() - 0.5) * 280,
          y: this.py + (Math.random() - 0.5) * 280,
          radius: 75,
          angle: 0,
          spread: 0,
          length: 0,
          width: 0,
          timer: 1.0 + i * 0.14,
          maxTimer: 1.0 + i * 0.14,
          damage: Math.round(boss.atk * 1.6),
          color: '#A855F7',
        });
      }
      sfx.playBossWarn();
    } else {
      cast('【混沌終焉・高速安全陣！】', 2.2);
      this.spawnSafeZoneHazard(Math.round(boss.atk * 2.7), '混沌終焉', 2.0);
      sfx.playBossWarn();
    }
  }

  private isPointInHazard(x: number, y: number, h: HazardZone, pad = 0): boolean {
    if (h.shape === 'circle') {
      return Math.hypot(x - h.x, y - h.y) <= h.radius + pad;
    }
    if (h.shape === 'cone') {
      const dist = Math.hypot(x - h.x, y - h.y);
      if (dist > h.radius + pad) return false;
      const ang = Math.atan2(y - h.y, x - h.x);
      const diff = Math.abs(Math.atan2(Math.sin(ang - h.angle), Math.cos(ang - h.angle)));
      return diff <= h.spread * 0.5;
    }
    if (h.shape === 'line') {
      const ex = h.x + Math.cos(h.angle) * h.length;
      const ey = h.y + Math.sin(h.angle) * h.length;
      return this.pointToSegmentDist(x, y, h.x, h.y, ex, ey) <= h.width * 0.5 + pad;
    }
    return false;
  }

  private pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  private computeAutoPilotVector(): { x: number; y: number } {
    let vx = 0;
    let vy = 0;

    // 0. Highest priority: run into cyan Taiji Safe Zone if active!
    const safeZone = this.hazards.find((h) => h.shape === 'safezone');
    if (safeZone) {
      const dx = safeZone.x - this.px;
      const dy = safeZone.y - this.py;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > safeZone.radius * 0.65) {
        return { x: dx / dist, y: dy / dist };
      }
      return { x: 0, y: 0 };
    }

    // 1. Evade red hazards
    for (const h of this.hazards) {
      if (this.isPointInHazard(this.px, this.py, h, 45)) {
        const dx = this.px - h.x;
        const dy = this.py - h.y;
        const dist = Math.hypot(dx, dy) || 1;
        // Sidestep line/cone perpendicular
        if (h.shape === 'line') {
          vx += -Math.sin(h.angle) * 5;
          vy += Math.cos(h.angle) * 5;
        } else {
          vx += (dx / dist) * 5;
          vy += (dy / dist) * 5;
        }
        if (h.timer < 0.4 && this.cdDash <= 0) {
          this.pFacingX = vx || 1;
          this.pFacingY = vy;
          this.triggerDash();
        }
      }
    }

    // 2. Evade enemy projectiles
    for (const p of this.projectiles) {
      if (!p.fromEnemy) continue;
      const dx = this.px - p.x;
      const dy = this.py - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < 115) {
        vx += (dx / dist) * 3.5;
        vy += (dy / dist) * 3.5;
      }
    }

    // 3. Approach for melee when low Qi, or kite when high Qi
    const nearest = this.findNearestEnemy(this.px, this.py, 700);
    if (nearest) {
      const dx = nearest.x - this.px;
      const dy = nearest.y - this.py;
      const dist = Math.hypot(dx, dy) || 1;
      const idealDist = this.qi < 25 ? nearest.radius + 75 : nearest.radius + 175;
      if (dist > idealDist + 25) {
        vx += (dx / dist) * 1.5;
        vy += (dy / dist) * 1.5;
      } else if (dist < idealDist - 25) {
        vx -= (dx / dist) * 1.8;
        vy -= (dy / dist) * 1.8;
        vx += (-dy / dist) * 0.7;
        vy += (dx / dist) * 0.7;
      }
    }

    if (Math.abs(this.px) > WORLD_HALF - 180) vx -= Math.sign(this.px) * 2.4;
    if (Math.abs(this.py) > WORLD_HALF - 180) vy -= Math.sign(this.py) * 2.4;

    const len = Math.hypot(vx, vy);
    if (len < 0.05) return { x: 0, y: 0 };
    return { x: vx / len, y: vy / len };
  }

  private fireSwordProjectile(
    angle: number,
    baseDamage: number,
    pierce: number,
    color: string,
    shatter = 6
  ) {
    const stats = this.computeStats();
    const forceSuper = this.guaranteedSuperCrit;
    if (forceSuper) this.guaranteedSuperCrit = false;

    const superCritChance = Math.max(0, stats.critRate - 100);
    const isSuperCrit = forceSuper || (superCritChance > 0 && Math.random() * 100 < superCritChance);
    const isCrit = isSuperCrit || Math.random() * 100 < stats.critRate;
    const dmg = baseDamage * (isSuperCrit ? stats.critDmg * 2.0 : isCrit ? stats.critDmg : 1);

    this.projectiles.push({
      x: this.px + Math.cos(angle) * 22,
      y: this.py + Math.sin(angle) * 22,
      vx: Math.cos(angle) * 540,
      vy: Math.sin(angle) * 540,
      radius: 13,
      damage: dmg,
      shatter,
      isCrit,
      isSuperCrit,
      pierce,
      hitIds: new Set(),
      life: 1.0,
      color: isSuperCrit ? '#FF2E63' : isCrit ? '#FFD700' : color,
      fromEnemy: false,
      angle,
    });
  }

  private strikeLightning(target: EnemyEntity, damage: number, chains: number, shatter = 12) {
    const pts = [
      { x: target.x + (Math.random() - 0.5) * 18, y: target.y - 180 },
      { x: target.x + (Math.random() - 0.5) * 28, y: target.y - 115 },
      { x: target.x + (Math.random() - 0.5) * 28, y: target.y - 55 },
      { x: target.x, y: target.y },
    ];
    this.bolts.push({ points: pts, color: '#00F0FF', life: 0.22, maxLife: 0.22 });
    const resonanceMult = this.computeStats().resonances.includes('thunder') ? 1.5 : 1;
    this.damageEnemy(target, damage * resonanceMult, '#00F0FF', true, undefined, undefined, { shatter });

    if (chains > 0) {
      const hit = new Set<number>([target.id]);
      let prev = target;
      for (let c = 0; c < chains; c++) {
        const next = this.enemies.find(
          (e) => !hit.has(e.id) && Math.hypot(e.x - prev.x, e.y - prev.y) < 210
        );
        if (!next) break;
        hit.add(next.id);
        this.bolts.push({
          points: [
            { x: prev.x, y: prev.y },
            { x: (prev.x + next.x) / 2 + (Math.random() - 0.5) * 18, y: (prev.y + next.y) / 2 },
            { x: next.x, y: next.y },
          ],
          color: '#38BDF8',
          life: 0.2,
          maxLife: 0.2,
        });
        this.damageEnemy(next, damage * 0.72 * resonanceMult, '#38BDF8', true, undefined, undefined, {
          shatter: Math.round(shatter * 0.5),
        });
        prev = next;
      }
    }
  }

  private damagePlayer(rawDmg: number, attacker?: EnemyEntity) {
    if (this.invulnTimer > 0) return;
    const stats = this.computeStats();
    const mitigated = Math.max(2, Math.round(rawDmg - stats.def * 0.42));
    this.invulnTimer = 0.52;
    this.screenShake = Math.max(this.screenShake, 7);

    const thorns = this.perks['blood_thorns'] || 0;
    if (thorns > 0 && attacker) {
      this.damageEnemy(attacker, stats.atk * (1.8 + thorns * 0.9), '#FF2E63', true);
      this.rings.push({
        x: this.px,
        y: this.py,
        radius: 10,
        maxRadius: 105,
        color: '#FF2E63',
        life: 0.25,
        maxLife: 0.25,
      });
    }

    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, mitigated);
      this.shield -= absorbed;
      const rem = mitigated - absorbed;
      if (rem > 0) this.hp -= rem;
    } else {
      this.hp -= mitigated;
    }

    this.addFloatingText(this.px, this.py - 30, `-${mitigated}`, '#FB7185', 15);

    if (this.hp <= 0) {
      this.hp = stats.maxHp;
      this.qi = this.maxQi;
      this.invulnTimer = 2.2;
      this.enemies = this.enemies.filter((e) => !e.isBoss);
      this.hazards = [];
      this.waveNumber = Math.max(1, this.waveNumber - 1);
      this.rings.push({
        x: this.px,
        y: this.py,
        radius: 10,
        maxRadius: 260,
        color: '#00F0FF',
        life: 0.65,
        maxLife: 0.65,
      });
      sfx.playDing();
      this.pushLog(
        '叮！系統',
        '檢測到宿主重傷瀕死！系統啟動【逆命重啟】恢復滿狀態，快升級詞條與裝備捲土重來！',
        '#00F0FF'
      );
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    rawDamage: number,
    _color: string,
    isSkill: boolean,
    preCrit?: boolean,
    preSuperCrit?: boolean,
    opts?: {
      heavy?: boolean;
      shatter?: number;
      ignoreArmor?: boolean;
      knockDirX?: number;
      knockDirY?: number;
      knockForce?: number;
    }
  ) {
    if (enemy.hp <= 0) return;
    const stats = this.computeStats();

    // Realm suppression bonus
    const realmDiff = this.realmIndex - enemy.realmIndex;
    const suppressMult = realmDiff > 0 ? 1 + realmDiff * 0.14 : 1;

    // Execute perk
    const execStacks = this.perks['blood_execute'] || 0;
    const execMult =
      execStacks > 0 && enemy.hp / enemy.maxHp < 0.35 ? 1 + 0.45 + execStacks * 0.25 : 1;

    // Boss Stagger / Shield Damage Modifiers!
    let bossMod = 1.0;
    if (enemy.isBoss) {
      if (enemy.staggeredTimer > 0) {
        bossMod = 2.2; // Huge payoff for breaking the boss shield!
      } else if (enemy.bossShield > 0) {
        bossMod = 0.72; // Intact shield reduces damage 28%
        const shatterAmt = opts?.shatter ?? 6;
        enemy.bossShield = Math.max(0, enemy.bossShield - shatterAmt);
        if (enemy.bossShield <= 0) {
          enemy.staggeredTimer = 5.0;
          enemy.currentCastName = '【護盾破碎・虛弱 5 秒！】';
          enemy.castDisplayTimer = 5.0;
          this.hazards = this.hazards.filter((h) => h.shape === 'safezone');
          this.screenShake = 18;
          this.hitstopTimer = 0.06;
          sfx.playShieldBreak();
          this.rings.push({
            x: enemy.x,
            y: enemy.y,
            radius: 30,
            maxRadius: 340,
            color: '#FFD700',
            life: 0.65,
            maxLife: 0.65,
          });
          this.addFloatingText(enemy.x, enemy.y - enemy.radius - 20, '護盾破碎！傷害 ×2.2！', '#FFD700', 22);
          this.pushLog('渡劫', `💥 擊碎【${enemy.name}】金色護盾！趁虛弱 5 秒全力傾瀉輸出！`, '#FFD700');
        }
      }
    }

    // Tank Armor & Defense mitigation
    const armorMult = opts?.ignoreArmor ? 1 : 1 - enemy.armorRatio;
    const defMitigated = Math.max(rawDamage * 0.25, rawDamage - enemy.def * (opts?.ignoreArmor ? 0 : 0.45));

    let isSuperCrit = Boolean(preSuperCrit);
    let isCrit = Boolean(preCrit);
    let finalDmg = defMitigated * armorMult * suppressMult * execMult * bossMod;

    if (preCrit === undefined) {
      const forceSuper = this.guaranteedSuperCrit;
      if (forceSuper) this.guaranteedSuperCrit = false;
      const superChance = Math.max(0, stats.critRate - 100);
      isSuperCrit = forceSuper || (superChance > 0 && Math.random() * 100 < superChance);
      isCrit = isSuperCrit || Math.random() * 100 < stats.critRate;
      if (isSuperCrit) finalDmg *= stats.critDmg * 2.0;
      else if (isCrit) finalDmg *= stats.critDmg;
    }

    const dmg = Math.max(1, Math.round(finalDmg));
    enemy.hp -= dmg;
    enemy.flashTimer = 0.11;

    // Knockback (Bosses & Armored Tanks resist knockback!)
    if (opts?.knockDirX !== undefined && opts?.knockDirY !== undefined && opts.knockForce) {
      const kbMult = enemy.isBoss ? 0.08 : enemy.armorRatio > 0 ? 0.35 : 1;
      enemy.vx += opts.knockDirX * opts.knockForce * kbMult;
      enemy.vy += opts.knockDirY * opts.knockForce * kbMult;
    }

    // Directional hit impact sparks
    this.spawnParticles(enemy.x, enemy.y, isSuperCrit ? '#FF2E63' : isCrit ? '#FFD700' : '#00F0FF', opts?.heavy ? 9 : 4);

    // Elite thorns affix reflects small damage if close melee
    if (enemy.eliteAffix === 'thorns' && !isSkill && Math.hypot(enemy.x - this.px, enemy.y - this.py) < 150) {
      this.damagePlayer(Math.round(enemy.atk * 0.45));
    }

    if (isCrit && !isSkill && (this.perks['thunder_crit'] || 0) > 0 && Math.random() < 0.25) {
      this.strikeLightning(enemy, stats.atk * 1.15, 0, 8);
    }

    const label = isSuperCrit ? `超暴 ${dmg}!` : isCrit ? `${dmg}!` : `${dmg}`;
    const txtColor = isSuperCrit ? '#FF2E63' : isCrit ? '#FFD700' : enemy.staggeredTimer > 0 ? '#FEF08A' : '#E2E8F0';
    const txtSize = isSuperCrit ? 22 : opts?.heavy ? 18 : isCrit ? 16 : 13;
    this.addFloatingText(
      enemy.x + (Math.random() - 0.5) * 26,
      enemy.y - enemy.radius * 0.7,
      label,
      txtColor,
      txtSize
    );
    sfx.playHit(isCrit, Boolean(opts?.heavy));

    if (enemy.hp <= 0) {
      this.onEnemyKilled(enemy);
    }
  }

  private onEnemyKilled(enemy: EnemyEntity) {
    const idx = this.enemies.indexOf(enemy);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.totalKills += 1;
    this.comboKills += 1;
    this.comboTimer = 4.5;
    this.dropPityCounter += 1;
    if (enemy.isBoss) {
      this.hitstopTimer = 0.08;
      this.screenShake = 20;
      this.hazards = [];
      if (!enemy.isTribulation) {
        // Map Wave-5 boss defeated: reset wave loop and reward bonus counter points!
        this.waveNumber = 1;
        this.waveTimer = 30;
        const cp = 55 + this.mapIndex * 25;
        this.counterPoints += cp;
        this.pushLog('爆裝', `🏆 成功斬殺半屏霸主【${enemy.name}】！獲得逆襲點 +${cp} 與必掉神裝！`, '#FFD700');
      }
    }

    this.spawnParticles(enemy.x, enemy.y, enemy.isBoss ? '#FFD700' : '#00F0FF', enemy.isBoss ? 34 : 9);

    const leech = this.perks['blood_leech'] || 0;
    if (leech > 0) {
      const stats = this.computeStats();
      const heal = stats.maxHp * (0.02 + leech * 0.015);
      if (this.hp + heal > stats.maxHp && stats.resonances.includes('blood')) {
        this.shield = Math.min(stats.maxHp * 0.6, this.shield + (this.hp + heal - stats.maxHp));
      }
      this.hp = Math.min(stats.maxHp, this.hp + heal);
    }

    const nova = this.perks['sword_nova'] || 0;
    if (nova > 0 && Math.random() < 0.3) {
      const atk = this.computeStats().atk * (0.6 + nova * 0.2);
      for (let i = 0; i < 4; i++) {
        this.fireSwordProjectile((Math.PI / 2) * i + Math.random() * 0.3, atk, 2, '#FFD700', 8);
      }
    }

    if (this.systemId === 'stat') {
      const mult = enemy.isBoss ? 30 : enemy.isElite ? 7 : 1;
      const comboBurst = this.systemLevel >= 5 && this.comboKills % 40 === 0 ? 5 : 1;
      const gain = Math.round(mult * comboBurst * (1 + (this.systemLevel - 1) * 0.25));
      const roll = Math.random();
      if (roll < 0.42) this.bonusAtk += gain;
      else if (roll < 0.72) this.bonusHp += gain * 6;
      else this.bonusDef += gain;
      if (comboBurst > 1) {
        this.addFloatingText(this.px, this.py - 44, `加點暴擊 +${gain}!`, '#00F0FF', 16);
      }
    }

    if (this.systemId === 'devour' && (enemy.isBoss || enemy.isElite)) {
      if (!this.devouredBosses.includes(enemy.name)) {
        this.devouredBosses.push(enemy.name);
        this.pushLog('叮！系統', `【萬物吞噬】吸收【${enemy.name}】獸魂！全屬性永久暴漲！`, '#2AF598');
      } else {
        this.bonusAtk += 4 + this.systemLevel * 2;
      }
      if (this.systemLevel >= 10) {
        const atk = this.computeStats().atk * 3.5;
        for (const other of [...this.enemies]) {
          if (Math.hypot(other.x - enemy.x, other.y - enemy.y) < 210) {
            this.damageEnemy(other, atk, '#2AF598', true);
          }
        }
        this.rings.push({
          x: enemy.x,
          y: enemy.y,
          radius: 10,
          maxRadius: 210,
          color: '#2AF598',
          life: 0.45,
          maxLife: 0.45,
        });
      }
    }

    if (this.comboKills > 0 && this.comboKills % 35 === 0) {
      this.pushLog('叮！系統', generateComboTicker(this.displayName, this.comboKills), '#00F0FF');
    }

    if (this.activeChallenge) {
      this.activeChallenge.currentKills += 1;
      if (this.activeChallenge.currentKills >= this.activeChallenge.targetKills) {
        const ch = this.activeChallenge;
        this.activeChallenge = null;
        this.faceSlaps += 1;
        const rewardMult = this.rollCritReturnMultiplier();
        const g = ch.rewardGold * rewardMult;
        const cp = ch.rewardCounterPoints * rewardMult;
        this.gold += g;
        this.counterPoints += cp;
        const item = generateEquipment(this.level + 1, this.realmIndex, this.getLuckBonus() + 1.2, {
          minRarity: ch.guaranteedRarity,
        });
        this.receiveItem(item);
        sfx.playBreakthrough();
        this.pushLog(
          '打臉',
          `打臉大獲全勝！獲得金幣 +${g}、逆襲點 +${cp}${rewardMult > 1 ? `（${rewardMult}x 暴擊！）` : ''}、神裝【${item.name}】！`,
          '#FFD700'
        );
      }
    }

    if (enemy.isTribulation && this.realmIndex < REALMS.length - 1) {
      this.realmIndex += 1;
      const newRealm = REALMS[this.realmIndex];
      const bonusCp = 100 + this.realmIndex * 50;
      this.counterPoints += bonusCp;
      this.hp = this.computeStats().maxHp;
      this.qi = this.maxQi;
      sfx.playBreakthrough();
      this.rings.push({
        x: this.px,
        y: this.py,
        radius: 10,
        maxRadius: 420,
        color: '#FFD700',
        life: 0.9,
        maxLife: 0.9,
      });
      this.pushLog(
        '渡劫',
        `逆天突破成功！斬殺半屏渡劫巨獸，正式晉升【${newRealm.name}・${newRealm.title}】！${newRealm.unlockNote}`,
        '#FFD700'
      );
      const gift = generateEquipment(this.level + 2, this.realmIndex, this.getLuckBonus() + 1.6, {
        minRarity: this.realmIndex >= 5 ? 'legendary' : 'epic',
      });
      this.receiveItem(gift);
    }

    this.drops.push({
      id: this.nextEntityId++,
      x: enemy.x - 10,
      y: enemy.y,
      kind: 'exp',
      value: enemy.expValue,
      age: 0,
    });
    this.drops.push({
      id: this.nextEntityId++,
      x: enemy.x + 10,
      y: enemy.y,
      kind: 'gold',
      value: enemy.goldValue,
      age: 0,
    });

    const baseDropChance = enemy.isBoss
      ? 1.0
      : enemy.isElite || enemy.isGoldGoblin
      ? 0.65
      : this.systemId === 'drop'
      ? 0.24 + this.systemLevel * 0.02
      : 0.1;

    const pityThreshold = this.systemId === 'drop' ? (this.systemLevel >= 5 ? 10 : 14) : 26;
    const hitPity = this.dropPityCounter >= pityThreshold;

    if (hitPity || Math.random() < baseDropChance) {
      let minRarity: Rarity | undefined;
      if (enemy.isBoss) minRarity = this.realmIndex >= 3 ? 'legendary' : 'epic';
      else if (hitPity && this.systemId === 'drop') {
        minRarity = this.systemLevel >= 10 ? 'legendary' : this.systemLevel >= 5 ? 'epic' : 'rare';
      }
      if (hitPity) this.dropPityCounter = 0;

      const dropCount = enemy.isBoss ? 2 : 1;
      for (let d = 0; d < dropCount; d++) {
        const item = generateEquipment(this.level, this.realmIndex, this.getLuckBonus(), { minRarity });
        this.drops.push({
          id: this.nextEntityId++,
          x: enemy.x + (d === 0 ? 0 : 28),
          y: enemy.y - 8,
          kind: 'equip',
          value: 0,
          item,
          age: 0,
        });
      }

      if (this.systemId === 'drop' && this.systemLevel >= 5) {
        this.rings.push({
          x: enemy.x,
          y: enemy.y,
          radius: 8,
          maxRadius: 150,
          color: '#FFD700',
          life: 0.4,
          maxLife: 0.4,
        });
      }
    }
  }

  private rollCritReturnMultiplier(): number {
    if (this.systemId !== 'crit') return 1;
    const chance = 0.24 + this.systemLevel * 0.025 + (this.perks['greed_luck'] || 0) * 0.04;
    if (Math.random() > chance) return 1;
    if (this.systemLevel >= 10 && Math.random() < 0.06) return 100;
    if (this.systemLevel >= 5 && Math.random() < 0.18) return 20;
    const choices = [2, 3, 5, 10];
    return choices[Math.floor(Math.random() * choices.length)];
  }

  private collectDrop(d: LootDrop) {
    const layLowMult = this.buffLayLowTimer > 0 ? 2 : 1;
    if (d.kind === 'exp') {
      const xpPerkMult = 1 + (this.perks['greed_xp'] || 0) * 0.35;
      const critMult = this.rollCritReturnMultiplier();
      const gain = Math.round(d.value * xpPerkMult * layLowMult * critMult);
      this.exp += gain;
      if (critMult >= 5) {
        this.addFloatingText(this.px, this.py - 38, `經驗 ${critMult}x 暴擊!`, '#2AF598', 15);
      }
      this.checkLevelUp();
    } else if (d.kind === 'gold') {
      const goldPerkMult = 1 + (this.perks['greed_gold'] || 0) * 0.45;
      const critMult = this.rollCritReturnMultiplier();
      const gain = Math.round(d.value * goldPerkMult * layLowMult * critMult);
      this.gold += gain;
      if (Math.random() < 0.4) this.counterPoints += Math.max(1, Math.round(critMult));
      if ((this.perks['greed_gold'] || 0) > 0) {
        const maxHp = this.computeStats().maxHp;
        this.hp = Math.min(maxHp, this.hp + maxHp * 0.01);
      }
      if (critMult >= 5) {
        this.addFloatingText(this.px, this.py - 46, `暴擊返還 ${critMult}x 金幣!`, '#FFD700', 16);
      }
    } else if (d.kind === 'equip' && d.item) {
      this.receiveItem(d.item);
    }
  }

  private receiveItem(item: EquipmentItem) {
    const high = rarityRank(item.rarity) >= 3;
    sfx.playLoot(high);

    const current = this.equipped[item.slot];
    if (this.autoEquip && (!current || item.powerScore > current.powerScore)) {
      if (current) this.inventory.unshift(current);
      this.equipped[item.slot] = item;
      this.addFloatingText(
        this.px,
        this.py - 42,
        `自動換裝 ${RARITY_META[item.rarity].label}!`,
        RARITY_META[item.rarity].color,
        14
      );
    } else {
      this.inventory.unshift(item);
    }

    while (this.inventory.length > 32) {
      const popped = this.inventory.pop();
      if (popped) this.enhanceStones += RARITY_META[popped.rarity].salvage;
    }

    if (rarityRank(item.rarity) >= 4) {
      this.pushLog(
        '爆裝',
        `叮！紅金光柱衝霄，獲得 ${RARITY_META[item.rarity].label}【${item.name}】（戰力 ${item.powerScore}）！`,
        RARITY_META[item.rarity].color
      );
    }
  }

  private checkLevelUp() {
    let needed = this.getExpToNext();
    let leveled = false;
    while (this.exp >= needed) {
      this.exp -= needed;
      this.level += 1;
      this.counterPoints += 14 + this.realmIndex * 5;
      leveled = true;
      needed = this.getExpToNext();
    }
    if (leveled) {
      const stats = this.computeStats();
      this.hp = stats.maxHp;
      this.qi = this.maxQi;
      sfx.playLevelUp();
      this.rings.push({
        x: this.px,
        y: this.py,
        radius: 10,
        maxRadius: 180,
        color: '#2AF598',
        life: 0.5,
        maxLife: 0.5,
      });
      if (!this.pendingPerkChoices) {
        const choices = rollPerkChoices(this.perks, this.systemId === 'perk');
        if (choices.length > 0) {
          this.pendingPerkChoices = choices;
        }
      }
      if (this.canBreakthrough()) {
        const next = REALMS[this.realmIndex + 1];
        this.pushLog(
          '渡劫',
          `修為圓滿！可點擊【逆天渡劫】迎戰半屏巨獸 ${next.bossName}，晉升【${next.name}】！`,
          '#FFD700'
        );
      }
    }
  }

  private spawnEnemy(
    isElite: boolean,
    override?: { forcedKind?: SpriteKind; forcedX?: number; forcedY?: number }
  ) {
    const map = MAPS[this.mapIndex] ?? MAPS[0];
    const waveMult = 1 + (this.waveNumber - 1) * 0.24;
    const abyssScale = map.isAbyss ? Math.pow(1.26, this.abyssFloor - 1) : 1;
    const levelPressure = 1 + Math.min(2.2, (this.level - 1) * 0.08);
    const kind =
      override?.forcedKind ?? map.enemyKinds[Math.floor(Math.random() * map.enemyKinds.length)];

    const angle = Math.random() * Math.PI * 2;
    const dist = 380 + Math.random() * 200;
    const x =
      override?.forcedX ??
      Math.max(-WORLD_HALF + 60, Math.min(WORLD_HALF - 60, this.px + Math.cos(angle) * dist));
    const y =
      override?.forcedY ??
      Math.max(-WORLD_HALF + 60, Math.min(WORLD_HALF - 60, this.py + Math.sin(angle) * dist));

    const isTank = kind === 'puppet' || kind === 'enforcer';
    const affixes: EliteAffix[] = ['swift', 'armored', 'thorns', 'barrage'];
    const eliteAffix = isElite ? affixes[Math.floor(Math.random() * affixes.length)] : undefined;

    const hpMult = (isElite ? 9.5 : 1) * (isTank ? 1.65 : 1) * (eliteAffix === 'armored' ? 1.4 : 1);
    const hp = Math.round(map.baseEnemyHp * waveMult * abyssScale * levelPressure * hpMult * (0.9 + Math.random() * 0.2));
    const atk = Math.round(map.baseEnemyAtk * waveMult * abyssScale * (isElite ? 1.5 : 1));
    const armorRatio = isTank ? 0.32 : eliteAffix === 'armored' ? 0.35 : 0;
    const speed =
      ((isElite ? 88 : isTank ? 58 : 76 + Math.random() * 24) + this.mapIndex * 5) *
      (eliteAffix === 'swift' ? 1.38 : 1);

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      name: isElite && eliteAffix ? `【${AFFIX_LABEL[eliteAffix]}菁英】${this.kindLabel(kind)}` : this.kindLabel(kind),
      x,
      y,
      vx: 0,
      vy: 0,
      radius: isElite ? 28 : isTank ? 22 : 19,
      hp,
      maxHp: hp,
      def: Math.round(map.baseEnemyDef * waveMult * (isTank ? 1.6 : 1)),
      armorRatio,
      atk,
      speed,
      expValue: Math.round(map.baseExp * waveMult * abyssScale * (isElite ? 4.2 : 1)),
      goldValue: Math.round(map.baseGold * waveMult * abyssScale * (isElite ? 4.8 : 1)),
      isElite,
      eliteAffix,
      isBoss: false,
      isTribulation: false,
      isGoldGoblin: false,
      realmIndex: map.reqRealm,
      flashTimer: 0,
      specialTimer: 1.8 + Math.random() * 1.4,
      chargeWindup: 0,
      chargeDirX: 0,
      chargeDirY: 0,
      chargeDashTimer: 0,
      bossShield: 0,
      bossMaxShield: 0,
      bossPhase: 1,
      staggeredTimer: 0,
      bossPatternIdx: 0,
      currentCastName: null,
      castDisplayTimer: 0,
    });
  }

  private spawnGoldGoblin() {
    const map = MAPS[this.mapIndex] ?? MAPS[0];
    const angle = Math.random() * Math.PI * 2;
    const x = Math.max(-WORLD_HALF + 80, Math.min(WORLD_HALF - 80, this.px + Math.cos(angle) * 200));
    const y = Math.max(-WORLD_HALF + 80, Math.min(WORLD_HALF - 80, this.py + Math.sin(angle) * 200));
    const hp = Math.round(map.baseEnemyHp * 4.5);
    this.enemies.push({
      id: this.nextEntityId++,
      kind: 'gold_goblin',
      name: '黃金寶庫哥布林',
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 22,
      hp,
      maxHp: hp,
      def: 0,
      armorRatio: 0,
      atk: 1,
      speed: 108,
      expValue: map.baseExp * 5,
      goldValue: map.baseGold * 18,
      isElite: true,
      isBoss: false,
      isTribulation: false,
      isGoldGoblin: true,
      realmIndex: map.reqRealm,
      flashTimer: 0,
      specialTimer: 99,
      chargeWindup: 0,
      chargeDirX: 0,
      chargeDirY: 0,
      chargeDashTimer: 0,
      bossShield: 0,
      bossMaxShield: 0,
      bossPhase: 1,
      staggeredTimer: 0,
      bossPatternIdx: 0,
      currentCastName: null,
      castDisplayTimer: 0,
    });
  }

  private kindLabel(kind: SpriteKind): string {
    const labels: Partial<Record<SpriteKind, string>> = {
      slime: '靈氣史萊姆',
      boar: '衝鋒妖豬',
      puppet: '重甲石傀儡',
      goblin: '三連哥布林弓手',
      bomber: '爆破妖兵',
      skeleton: '古墓骸骨劍士',
      necromancer: '死靈術士',
      disciple: '傲慢外門弟子',
      enforcer: '重甲執法衛隊',
      gold_goblin: '黃金哥布林',
    };
    return labels[kind] || '秘境妖魔';
  }

  private findNearestEnemy(x: number, y: number, maxRange: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private addFloatingText(x: number, y: number, text: string, color: string, size: number) {
    if (this.texts.length > 65) this.texts.shift();
    this.texts.push({ x, y, vy: -52, text, color, size, life: 0.78, maxLife: 0.78 });
  }

  private spawnParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 180) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 175;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.floor(Math.random() * 4),
        color,
        life: 0.32 + Math.random() * 0.25,
        maxLife: 0.58,
      });
    }
  }

  private render() {
    const canvas = this.canvas;
    const ctx = this.ctx;
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = canvas.width / dpr;
    const vh = canvas.height / dpr;
    const map = MAPS[this.mapIndex] ?? MAPS[0];
    const nowMs = performance.now();

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const camX = this.px - vw / 2 + shakeX;
    const camY = this.py - vh / 2 + shakeY;

    // 1. Custom Seamless Pixel Tilemap Floor
    ctx.fillStyle = map.floorPrimary;
    ctx.fillRect(0, 0, vw, vh);

    const floorPattern = artAssets.getMapPattern(map.tileKey, ctx);
    if (floorPattern) {
      ctx.save();
      ctx.translate(-camX, -camY);
      ctx.fillStyle = floorPattern;
      ctx.fillRect(camX - 256, camY - 256, vw + 512, vh + 512);
      ctx.restore();
    }

    // Arena Boundary Neon Wall
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(-WORLD_HALF - camX, -WORLD_HALF - camY, WORLD_HALF * 2, WORLD_HALF * 2);

    ctx.translate(-camX, -camY);

    // 1b. Scattered Custom Environmental Props
    const mapProps = artAssets.getMapProps(map.tileKey);
    if (mapProps.length > 0) {
      const cell = 340;
      const cStart = Math.floor((camX - cell) / cell);
      const cEnd = Math.ceil((camX + vw + cell) / cell);
      const rStart = Math.floor((camY - cell) / cell);
      const rEnd = Math.ceil((camY + vh + cell) / cell);
      ctx.save();
      ctx.globalAlpha = 0.85;
      for (let r = rStart; r <= rEnd; r++) {
        for (let c = cStart; c <= cEnd; c++) {
          const h = Math.abs((r * 73856093) ^ (c * 19349663));
          if (h % 3 !== 0) continue;
          const propImg = mapProps[h % mapProps.length];
          const wx = c * cell + ((h >> 3) % 190) - 95;
          const wy = r * cell + ((h >> 7) % 190) - 95;
          if (Math.abs(wx) > WORLD_HALF - 70 || Math.abs(wy) > WORLD_HALF - 70) continue;
          if (Math.hypot(wx, wy) < 150) continue;
          ctx.drawImage(propImg, Math.round(wx - 44), Math.round(wy - 44), 88, 88);
        }
      }
      ctx.restore();
    }

    // 2. Boss & Enemy Telegraph Hazards (Circle / Cone / Line / Safe Taiji Zone!)
    for (const h of this.hazards) {
      const progress = 1 - h.timer / h.maxTimer;
      ctx.save();
      if (h.shape === 'safezone') {
        // Red danger overlay everywhere EXCEPT the glowing cyan Taiji Safe Circle
        ctx.fillStyle = `rgba(255, 20, 60, ${0.14 + progress * 0.2})`;
        ctx.fillRect(camX, camY, vw, vh);

        ctx.fillStyle = 'rgba(0, 240, 255, 0.25)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#00F0FF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.stroke();

        // Shrinking timer ring inside safe zone
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * (1 - progress), 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 15px "DotGothic16", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`★ 太極安全陣 (${h.timer.toFixed(1)}s) ★`, h.x, h.y - h.radius - 10);
      } else if (h.shape === 'circle') {
        if (h.pullStrength) {
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
          ctx.lineWidth = 3;
          ctx.setLineDash([12, 10]);
          ctx.beginPath();
          ctx.arc(h.x, h.y, 350 * (1 - progress * 0.45), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.fillStyle = 'rgba(255, 46, 99, 0.18)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = h.color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 46, 99, 0.42)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * progress, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.shape === 'cone') {
        const a1 = h.angle - h.spread * 0.5;
        const a2 = h.angle + h.spread * 0.5;
        ctx.fillStyle = 'rgba(255, 46, 99, 0.18)';
        ctx.beginPath();
        ctx.moveTo(h.x, h.y);
        ctx.arc(h.x, h.y, h.radius, a1, a2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = h.color;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 46, 99, 0.44)';
        ctx.beginPath();
        ctx.moveTo(h.x, h.y);
        ctx.arc(h.x, h.y, h.radius * progress, a1, a2);
        ctx.closePath();
        ctx.fill();
      } else if (h.shape === 'line') {
        ctx.translate(h.x, h.y);
        ctx.rotate(h.angle);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.2)';
        ctx.fillRect(0, -h.width / 2, h.length, h.width);
        ctx.strokeStyle = h.color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(0, -h.width / 2, h.length, h.width);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.45)';
        ctx.fillRect(0, (-h.width * progress) / 2, h.length, h.width * progress);
      }
      ctx.restore();
    }

    // 3. Expanding shockwave rings + Starburst Sword Array FX
    const fxStrip = artAssets.getFx('hero_attack_fx');
    for (const r of this.rings) {
      ctx.save();
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();

      if (fxStrip && r.color === '#FFD700') {
        const starFrame = 3 + Math.min(2, Math.floor((1 - alpha) * 3));
        const sz = Math.max(80, r.radius * 1.45);
        ctx.drawImage(
          fxStrip.image,
          starFrame * fxStrip.frameWidth,
          0,
          fxStrip.frameWidth,
          fxStrip.frameHeight,
          Math.round(r.x - sz / 2),
          Math.round(r.y - sz / 2),
          Math.round(sz),
          Math.round(sz)
        );
      }
      ctx.restore();
    }

    // 4. Loot Drops
    const expIcon = artAssets.getDrop('drop_exp');
    const goldIcon = artAssets.getDrop('drop_gold');
    const chestIcon = artAssets.getDrop('drop_chest');
    const pillarIcon = artAssets.getDrop('drop_pillar');

    for (const d of this.drops) {
      const bobY = Math.sin(nowMs * 0.006 + d.id) * 2.5;
      if (d.kind === 'exp') {
        if (expIcon) ctx.drawImage(expIcon, Math.round(d.x - 10), Math.round(d.y - 10 + bobY), 20, 20);
        else {
          ctx.fillStyle = '#2AF598';
          ctx.fillRect(Math.round(d.x - 4), Math.round(d.y - 4), 8, 8);
        }
      } else if (d.kind === 'gold') {
        if (goldIcon) ctx.drawImage(goldIcon, Math.round(d.x - 11), Math.round(d.y - 11 + bobY), 22, 22);
        else {
          ctx.fillStyle = '#FFD700';
          ctx.fillRect(Math.round(d.x - 4), Math.round(d.y - 4), 8, 8);
        }
      } else if (d.kind === 'equip' && d.item) {
        const meta = RARITY_META[d.item.rarity];
        const rIdx = rarityRank(d.item.rarity);
        if (rIdx >= 2) {
          const pillarH = 54 + rIdx * 32;
          const grad = ctx.createLinearGradient(d.x, d.y, d.x, d.y - pillarH);
          grad.addColorStop(0, meta.color);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(
            Math.round(d.x - (rIdx >= 4 ? 9 : 5)),
            Math.round(d.y - pillarH),
            rIdx >= 4 ? 18 : 10,
            pillarH
          );
        }
        const icon = rIdx >= 4 && pillarIcon ? pillarIcon : chestIcon;
        if (icon) {
          const sz = rIdx >= 4 ? 36 : 28;
          ctx.drawImage(icon, Math.round(d.x - sz / 2), Math.round(d.y - sz / 2 + bobY), sz, sz);
        }
      }
    }

    // 5. Enemies & HALF-SCREEN GIANT BOSSES!
    const halfScreenBossSize = Math.max(250, Math.min(410, Math.round(vh * 0.47)));

    for (const e of this.enemies) {
      const strip = artAssets.getSprite(e.kind);
      const drawSize = e.isBoss ? halfScreenBossSize : e.isElite ? 74 : e.armorRatio > 0 ? 62 : 54;

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + drawSize * 0.34, e.radius * 1.05, e.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Massive rotating Magic Circle under Half-Screen Boss
      if (e.isBoss) {
        ctx.save();
        ctx.translate(e.x, e.y + drawSize * 0.3);
        ctx.scale(1, 0.42);
        ctx.rotate(nowMs * 0.0015);
        ctx.strokeStyle =
          e.staggeredTimer > 0 ? '#FFD700' : e.bossPhase === 2 ? '#FF2E63' : '#C084FC';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 1.55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeRect(-e.radius * 1.05, -e.radius * 1.05, e.radius * 2.1, e.radius * 2.1);
        ctx.restore();
      } else if (e.isElite || e.armorRatio > 0) {
        ctx.strokeStyle = e.isElite ? '#FFD700' : '#94A3B8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + drawSize * 0.34, e.radius * 1.2, e.radius * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (strip) {
        const frame = e.staggeredTimer > 0
          ? 0
          : Math.floor((nowMs * (e.isBoss ? 0.007 : 0.01) + e.id) % strip.frames);
        const src = e.flashTimer > 0 && strip.flashCanvas ? strip.flashCanvas : strip.image;
        const flipLeft = e.vx < -4;
        ctx.save();
        ctx.translate(Math.round(e.x), Math.round(e.y));
        if (flipLeft) ctx.scale(-1, 1);
        if (e.isBoss && e.bossPhase === 2 && e.flashTimer <= 0) {
          ctx.filter = 'drop-shadow(0 0 14px rgba(255,46,99,0.85))';
        }
        ctx.drawImage(
          src,
          frame * strip.frameWidth,
          0,
          strip.frameWidth,
          strip.frameHeight,
          Math.round(-drawSize / 2),
          Math.round(-drawSize / 2),
          drawSize,
          drawSize
        );
        ctx.restore();
      } else {
        const sprite = getBakedSprite(e.kind);
        ctx.drawImage(
          e.flashTimer > 0 ? sprite.flash : sprite.normal,
          Math.round(e.x - drawSize / 2),
          Math.round(e.y - drawSize / 2),
          drawSize,
          drawSize
        );
      }

      // Enemy overhead HP bar + Elite Affix / Armor badge (Boss uses giant top HUD bar + cast label)
      if (!e.isBoss && (e.hp < e.maxHp || e.isElite || e.armorRatio > 0)) {
        const bw = e.isElite ? 54 : 36;
        const bh = e.isElite ? 5 : 4;
        const bx = Math.round(e.x - bw / 2);
        const by = Math.round(e.y - drawSize * 0.52);
        ctx.fillStyle = '#060911';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = e.isElite ? '#FFD700' : e.armorRatio > 0 ? '#38BDF8' : '#FB7185';
        ctx.fillRect(bx, by, Math.max(1, Math.round((bw * Math.max(0, e.hp)) / e.maxHp)), bh);

        if (e.isElite && e.eliteAffix) {
          ctx.font = 'bold 11px "DotGothic16", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#FFD700';
          ctx.fillText(`★${AFFIX_LABEL[e.eliteAffix]}`, e.x, by - 4);
        }
      } else if (e.isBoss && e.currentCastName) {
        ctx.font = 'bold 16px "DotGothic16", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#060911';
        ctx.fillText(e.currentCastName, e.x + 2, e.y - drawSize * 0.48 + 2);
        ctx.fillStyle = e.staggeredTimer > 0 ? '#FFD700' : '#FF2E63';
        ctx.fillText(e.currentCastName, e.x, e.y - drawSize * 0.48);
      }
    }

    // 6. Hero Dash / Iaijutsu Afterimages
    for (const img of this.afterimages) {
      const strip = artAssets.getSprite(img.spriteKind);
      if (!strip) continue;
      ctx.save();
      ctx.globalAlpha = (img.life / img.maxLife) * 0.55;
      ctx.translate(Math.round(img.x), Math.round(img.y));
      if (img.flipLeft) ctx.scale(-1, 1);
      ctx.filter = `drop-shadow(0 0 8px ${img.tint})`;
      ctx.drawImage(
        strip.image,
        img.frame * strip.frameWidth,
        0,
        strip.frameWidth,
        strip.frameHeight,
        -34,
        -38,
        68,
        68
      );
      ctx.restore();
    }

    // 7. Player Hero with Dynamic Swing Squash/Stretch + Charge Aura + Orbiting Pets
    const realm = REALMS[this.realmIndex] ?? REALMS[0];
    const heroStrip = artAssets.getSprite(realm.heroSprite);
    const sysColor = SYSTEM_MAP[this.systemId].accent;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(this.px, this.py + 22, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.guaranteedSuperCrit ? '#FFD700' : this.buffBerserkTimer > 0 ? '#FF2E63' : sysColor;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = this.guaranteedSuperCrit ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.ellipse(this.px, this.py + 22, 28, 13, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Charge-Up Golden Ring when holding Left-Click / J
    if (this.meleeChargeTime > 0.14) {
      const ratio = Math.min(1, this.meleeChargeTime / 0.42);
      ctx.strokeStyle = ratio >= 1 ? '#FFD700' : '#00F0FF';
      ctx.lineWidth = ratio >= 1 ? 4 : 2.5;
      ctx.beginPath();
      ctx.arc(this.px, this.py, 58 - ratio * 22, 0, Math.PI * 2);
      ctx.stroke();
      if (ratio >= 1) {
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 12px "DotGothic16", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('破甲居合就緒！放開左鍵', this.px, this.py - 46);
      }
    }
    ctx.restore();

    const blinkSkip = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 20) % 2 === 0;
    if (!blinkSkip && heroStrip) {
      const heroDraw = realm.heroSprite === 'hero_god' ? 76 : 68;
      const frame = Math.floor(this.walkAnim * 1.1) % heroStrip.frames;
      const flipLeft = this.pFacingX < -0.05;
      const swingProgress = this.swingAnimTimer > 0 ? this.swingAnimTimer / 0.18 : 0;

      ctx.save();
      ctx.translate(Math.round(this.px), Math.round(this.py));
      if (flipLeft) ctx.scale(-1, 1);
      // Dynamic physical lunge tilt + squash/stretch during melee swings!
      if (swingProgress > 0) {
        ctx.rotate(this.swingAnimDir * swingProgress * 0.28);
        ctx.scale(1 + swingProgress * 0.22, 1 - swingProgress * 0.1);
      }
      ctx.drawImage(
        heroStrip.image,
        frame * heroStrip.frameWidth,
        0,
        heroStrip.frameWidth,
        heroStrip.frameHeight,
        Math.round(-heroDraw / 2),
        Math.round(-heroDraw / 2 - 4),
        heroDraw,
        heroDraw
      );
      ctx.restore();
    }

    // 7b. Giant Luminous Pixel Melee Slash Arcs (150°-210° Blade Cleaves!)
    for (const s of this.slashes) {
      const alpha = Math.max(0, s.life / s.maxLife);
      const a1 = s.angle - s.spread * 0.5;
      const a2 = s.angle + s.spread * 0.5;
      ctx.save();
      ctx.globalAlpha = alpha;
      // Outer neon blade cleave
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.step === 3 ? 28 * alpha + 6 : 18 * alpha + 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * 0.72, a1, a2);
      ctx.stroke();

      // Razor white inner edge
      ctx.strokeStyle = s.coreColor;
      ctx.lineWidth = s.step === 3 ? 10 * alpha + 2 : 6 * alpha + 1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * 0.78, a1 + 0.1, a2 - 0.1);
      ctx.stroke();

      // Overlay custom hero_attack_fx crescent right on the cleave front!
      if (fxStrip) {
        ctx.translate(s.x + Math.cos(s.angle) * s.radius * 0.48, s.y + Math.sin(s.angle) * s.radius * 0.48);
        ctx.rotate(s.angle);
        const f = s.step === 3 ? 2 : s.step === 2 ? 1 : 0;
        const sz = s.step === 3 ? 135 : 96;
        ctx.drawImage(
          fxStrip.image,
          f * fxStrip.frameWidth,
          0,
          fxStrip.frameWidth,
          fxStrip.frameHeight,
          Math.round(-sz / 2),
          Math.round(-sz / 2),
          sz,
          sz
        );
      }
      ctx.restore();
    }

    // Orbiting Spirit Swords & Soul Orb
    const swordPetStrip = artAssets.getFx('pet_flying_sword');
    const orbPetStrip = artAssets.getFx('pet_soul_orb');
    const orbitCount = (this.perks['sword_orbit'] || 0) + (this.equipped.pet ? 1 : 0);
    for (let i = 0; i < orbitCount; i++) {
      const a = this.orbitAngle + (Math.PI * 2 * i) / orbitCount;
      const sx = this.px + Math.cos(a) * 76;
      const sy = this.py + Math.sin(a) * 76;
      const useOrb = i === 0 && Boolean(this.equipped.pet) && Boolean(orbPetStrip);
      const petStrip = useOrb ? orbPetStrip : swordPetStrip;
      if (petStrip) {
        const f = Math.floor((nowMs * 0.012 + i * 2) % petStrip.frames);
        ctx.save();
        ctx.translate(Math.round(sx), Math.round(sy));
        if (!useOrb) ctx.rotate(a + Math.PI * 0.75);
        ctx.drawImage(
          petStrip.image,
          f * petStrip.frameWidth,
          0,
          petStrip.frameWidth,
          petStrip.frameHeight,
          -20,
          -20,
          40,
          40
        );
        ctx.restore();
      }
    }

    // 8. Projectiles
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      if (p.fromEnemy) {
        ctx.fillStyle = '#060911';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-2, -2, p.radius * 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (fxStrip) {
        const slashFrame = p.isSuperCrit ? 2 : p.isCrit ? 1 : 0;
        const sz = p.isSuperCrit ? 52 : p.isCrit ? 42 : 36;
        ctx.drawImage(
          fxStrip.image,
          slashFrame * fxStrip.frameWidth,
          0,
          fxStrip.frameWidth,
          fxStrip.frameHeight,
          Math.round(-sz / 2),
          Math.round(-sz / 2),
          sz,
          sz
        );
      }
      ctx.restore();
    }

    // 9. Lightning Bolts
    for (const b of this.bolts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      b.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // 10. Pixel Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      ctx.restore();
    }

    // 11. Floating Damage Numbers
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.font = `bold ${t.size}px "DotGothic16", monospace`;
      ctx.fillStyle = '#060911';
      ctx.fillText(t.text, Math.round(t.x) + 2, Math.round(t.y) + 2);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
      ctx.restore();
    }

    ctx.restore();

    // 12. Screen-space Bullet-Time Cyan Edge Vignette!
    if (this.bulletTimeTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, vw - 12, vh - 12);
      ctx.restore();
    }
  }

  private emitHud() {
    const stats = this.computeStats();
    const boss = this.enemies.find((e) => e.isBoss);
    const activeBoss: BossHudInfo | null = boss
      ? {
          name: boss.name,
          hp: Math.max(0, Math.round(boss.hp)),
          maxHp: boss.maxHp,
          shield: Math.max(0, Math.round(boss.bossShield)),
          maxShield: boss.bossMaxShield,
          phase: boss.bossPhase,
          staggeredTimer: Math.max(0, boss.staggeredTimer),
          currentCastName: boss.currentCastName,
          isTribulation: boss.isTribulation,
          portraitKey: boss.portraitKey || 'boss_01_slime_king',
          realmName: REALMS[boss.realmIndex]?.name || '秘境巨獸',
        }
      : null;

    this.onHudUpdate({
      started: this.started,
      paused: this.paused,
      autoPilot: this.autoPilot,
      autoEquip: this.autoEquip,
      muted: sfx.muted,
      hp: Math.max(0, Math.round(this.hp)),
      maxHp: stats.maxHp,
      shield: Math.round(this.shield),
      qi: Math.round(this.qi),
      maxQi: this.maxQi,
      meleeComboStep: this.meleeComboStep,
      chargeRatio: Math.min(1, this.meleeChargeTime / 0.42),
      bulletTimeActive: this.bulletTimeTimer > 0,
      guaranteedSuperCrit: this.guaranteedSuperCrit,
      exp: Math.floor(this.exp),
      expToNext: this.getExpToNext(),
      level: this.level,
      realmIndex: this.realmIndex,
      systemId: this.systemId,
      systemLevel: this.systemLevel,
      gold: Math.floor(this.gold),
      counterPoints: Math.floor(this.counterPoints),
      enhanceStones: Math.floor(this.enhanceStones),
      totalKills: this.totalKills,
      comboKills: this.comboKills,
      faceSlaps: this.faceSlaps,
      mapIndex: this.mapIndex,
      waveNumber: this.waveNumber,
      waveTimer: Math.ceil(this.waveTimer),
      abyssFloor: this.abyssFloor,
      abyssTimer: Math.ceil(this.abyssTimer),
      enemyCount: this.enemies.length,
      buffLayLowTimer: Math.ceil(this.buffLayLowTimer),
      buffBerserkTimer: Math.ceil(this.buffBerserkTimer),
      bonusAtk: Math.floor(this.bonusAtk),
      bonusDef: Math.floor(this.bonusDef),
      bonusHp: Math.floor(this.bonusHp),
      stats,
      cooldowns: {
        dash: this.cdDash,
        dashMax: 2.0,
        skill1: this.cdSkill1,
        skill1Max: 5.5,
        skill2: this.cdSkill2,
        skill2Max: 8.5,
        skill3: this.cdSkill3,
        skill3Max: 16,
      },
      perks: { ...this.perks },
      equipped: { ...this.equipped },
      inventory: [...this.inventory],
      devouredBosses: [...this.devouredBosses],
      activeBoss,
      bossIntroBanner: this.bossIntroBanner
        ? {
            name: this.bossIntroBanner.name,
            subtitle: this.bossIntroBanner.subtitle,
            portraitKey: this.bossIntroBanner.portraitKey,
          }
        : null,
      activeChallenge: this.activeChallenge ? { ...this.activeChallenge } : null,
      canBreakthrough: this.canBreakthrough(),
      pendingPerkChoices: this.pendingPerkChoices ? [...this.pendingPerkChoices] : null,
      pendingStoryEvent: this.pendingStoryEvent,
      latestTicker: this.storyLogs[0] || null,
      storyLogs: [...this.storyLogs],
      displayName: this.displayName,
    });
  }
}

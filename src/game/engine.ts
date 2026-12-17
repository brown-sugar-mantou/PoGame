import {
  computeItemPower,
  createStarterWeapon,
  generateEquipment,
  getEnhanceCost,
  RARITY_META,
  rarityRank,
} from '../data/equipment';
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
  atk: number;
  speed: number;
  expValue: number;
  goldValue: number;
  isElite: boolean;
  isBoss: boolean;
  isTribulation: boolean;
  isGoldGoblin: boolean;
  realmIndex: number;
  portraitKey?: string;
  flashTimer: number;
  attackTimer: number;
  specialTimer: number;
}

interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  isCrit: boolean;
  isSuperCrit: boolean;
  pierce: number;
  hitIds: Set<number>;
  life: number;
  color: string;
  fromEnemy: boolean;
  angle: number;
}

interface HazardZone {
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  damage: number;
  color: string;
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

const WORLD_HALF = 1150;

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

  // Player runtime state
  private started = false;
  private paused = false;
  private autoPilot = true;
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
  private hp = 260;
  private shield = 0;

  // Progression
  private displayName = '林凡';
  private systemId: SystemId = 'drop';
  private systemLevel = 1;
  private realmIndex = 0;
  private level = 1;
  private exp = 0;
  private gold = 60;
  private counterPoints = 30;
  private enhanceStones = 15;
  private totalKills = 0;
  private comboKills = 0;
  private comboTimer = 0;
  private faceSlaps = 0;
  private mapIndex = 0;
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
  private attackTimer = 0;
  private attackCount = 0;
  private orbitAngle = 0;
  private thunderAuraTimer = 3.2;
  private perkAirdropTimer = 42;
  private greedChestTimer = 25;
  private storyEventTimer = 42;
  private spawnTimer = 0.6;
  private dropPityCounter = 0;
  private buffLayLowTimer = 0;
  private buffBerserkTimer = 0;
  private screenShake = 0;
  private hitstopTimer = 0;

  private cdDash = 0;
  private cdSkill1 = 0;
  private cdSkill2 = 0;
  private cdSkill3 = 0;

  // Entities
  private nextEntityId = 1;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private hazards: HazardZone[] = [];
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

  public setKey(code: string, down: boolean) {
    if (down) {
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
        this.manualActiveTimer = 2.0;
      }
      if (code === 'Space') this.triggerDash();
      if (code === 'Digit1') this.triggerSkill1();
      if (code === 'Digit2') this.triggerSkill2();
      if (code === 'Digit3') this.triggerSkill3();
      if (code === 'KeyQ') this.toggleAutoPilot();
      if (code === 'KeyE') this.magnetizeAllDrops();
    } else {
      this.keys.delete(code);
    }
  }

  public setJoystick(dx: number, dy: number) {
    this.joyVec.x = dx;
    this.joyVec.y = dy;
    if (Math.hypot(dx, dy) > 0.1) {
      this.manualActiveTimer = 2.0;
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
    this.drops = [];
    this.texts = [];
    this.particles = [];
    this.bolts = [];
    this.rings = [];
    this.activeChallenge = null;
    this.pendingPerkChoices = null;
    this.pendingStoryEvent = null;
    this.storyLogs = [];
    this.px = 0;
    this.py = 0;
    this.hp = this.computeStats().maxHp;
    this.shield = 0;
    this.storyEventTimer = 26;
    this.perkAirdropTimer = 42;

    sfx.playDing();
    const sys = SYSTEM_MAP[systemId];
    this.pushLog(
      '叮！系統',
      `檢測到宿主絕境不屈，${sys.name} 正式綁定！已發放新手光紋鐵劍，開始逆襲割草！`,
      sys.accent
    );
    // Spawn initial wave immediately so screen feels alive on second 1
    for (let i = 0; i < 9; i++) {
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
    this.emitHud();
  }

  public toggleAutoPilot() {
    this.autoPilot = !this.autoPilot;
    this.pushLog(
      '叮！系統',
      this.autoPilot ? '系統智能託管【已開啟】：自動走位閃避 + 狂刷神裝！' : '已切換為【純手動微操】模式！',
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
    return Math.round(65 * Math.pow(1.26, this.level - 1));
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

    const baseHp = (200 + (this.level - 1) * 28 + this.bonusHp + gearHp) * realm.statMult * devourMult;
    const maxHp = Math.round(baseHp * (1 + pVitality * 0.22));

    const hpRatio = maxHp > 0 ? Math.max(0, Math.min(1, this.hp / maxHp)) : 1;
    const lowHpBonus = pBerserk > 0 ? (1 - hpRatio) * (0.35 + pBerserk * 0.28) : 0;
    const berserkBuffMult = this.buffBerserkTimer > 0 ? 1.45 : 1;

    const rawAtk =
      (16 + (this.level - 1) * 4.5 + this.bonusAtk + gearAtk) *
      realm.statMult *
      devourMult *
      (1 + pPierce * 0.18 + goldAtkBonus + critSysGoldBonus + lowHpBonus) *
      (resonances.includes('blood') ? 1.25 : 1) *
      berserkBuffMult;
    const atk = Math.max(5, Math.round(rawAtk));

    const def = Math.round(
      (4 + (this.level - 1) * 1.4 + this.bonusDef + gearDef) *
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
      (185 + gearSpeed * 1.6) * (1 + pHaste * 0.1) * (this.buffBerserkTimer > 0 ? 1.2 : 1)
    );

    const hasteMult =
      Math.pow(0.86, pSpeed) *
      Math.pow(0.88, pHaste) *
      (this.buffBerserkTimer > 0 ? 0.65 : 1);
    const attackCooldown = Math.max(0.14, 0.56 * hasteMult);

    const pickupRadius = Math.round(92 * (1 + pMagnet * 0.55));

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
    const stats = this.computeStats();
    const bossHp = Math.round(stats.atk * 42 + stats.maxHp * 3.8);
    const bossAtk = Math.round(Math.max(12, stats.maxHp * 0.11));

    const angle = Math.random() * Math.PI * 2;
    const dist = 280;
    const bx = Math.max(-WORLD_HALF + 80, Math.min(WORLD_HALF - 80, this.px + Math.cos(angle) * dist));
    const by = Math.max(-WORLD_HALF + 80, Math.min(WORLD_HALF - 80, this.py + Math.sin(angle) * dist));

    this.enemies.push({
      id: this.nextEntityId++,
      kind: next.bossSprite,
      name: `【渡劫守門】${next.bossName}`,
      x: bx,
      y: by,
      vx: 0,
      vy: 0,
      radius: 34,
      hp: bossHp,
      maxHp: bossHp,
      atk: bossAtk,
      speed: 92 + this.realmIndex * 5,
      expValue: Math.round(this.getExpToNext() * 0.6),
      goldValue: Math.round(250 * Math.pow(1.65, this.realmIndex)),
      isElite: true,
      isBoss: true,
      isTribulation: true,
      isGoldGoblin: false,
      realmIndex: next.index,
      portraitKey: next.bossPortrait,
      flashTimer: 0,
      attackTimer: 1.4,
      specialTimer: 3.2,
    });

    this.rings.push({
      x: bx,
      y: by,
      radius: 10,
      maxRadius: 220,
      color: '#FF2E63',
      life: 0.7,
      maxLife: 0.7,
    });
    this.screenShake = 12;
    sfx.playBossWarn();
    this.pushLog(
      '渡劫',
      `天劫降臨！【${next.bossName}】現身阻道，斬殺它即可逆天晉升【${next.name}】！`,
      '#FF2E63'
    );
    this.emitHud();
  }

  public selectMap(index: number) {
    const map = MAPS[index];
    if (!map || this.realmIndex < map.reqRealm) return;
    this.mapIndex = index;
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.px = 0;
    this.py = 0;
    this.hp = this.computeStats().maxHp;
    if (map.isAbyss) {
      this.abyssTimer = 35;
      this.pushLog('秘境', `已踏入【無盡諸天深淵・第 ${this.abyssFloor} 層】！衝擊全服榜單吧！`, '#FF2E63');
    } else {
      this.pushLog('秘境', `已傳送至【${map.name}】— ${map.subtitle}`, '#00F0FF');
    }
    for (let i = 0; i < 8; i++) this.spawnEnemy(false);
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

    // Random Perk Evolution System Lv.5+: 35% chance to duplicate stack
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
    this.hp = Math.min(stats.maxHp, this.hp + Math.round(stats.maxHp * 0.2));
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
      const targetKills = 10 + Math.min(10, this.realmIndex * 2);
      this.activeChallenge = {
        id: evt.id,
        title: `打臉任務：限時斬殺 ${targetKills} 妖魔`,
        targetKills,
        currentKills: 0,
        timeLeft: 18,
        maxTime: 18,
        rewardGold: Math.round(220 * Math.pow(1.5, this.realmIndex)),
        rewardCounterPoints: Math.round(55 + this.realmIndex * 22),
        guaranteedRarity: this.realmIndex >= 3 ? 'legendary' : 'epic',
      };
      // Spawn wave + 1 elite immediately
      for (let i = 0; i < 6; i++) this.spawnEnemy(false);
      this.spawnEnemy(true);
      this.pushLog('打臉', `接下打臉挑戰！18 秒內清場，狠狠震撼【${evt.speaker}】！`, '#FF2E63');
    } else if (choice.action === 'laylow') {
      this.buffLayLowTimer = 30;
      this.hp = this.computeStats().maxHp;
      this.pushLog('叮！系統', '啟動【扮豬吃虎】狀態：30 秒內經驗與金幣翻倍，血量全滿！', '#00F0FF');
    } else if (choice.action === 'gamble') {
      const spend = Math.floor(this.gold * 0.25);
      this.gold = Math.max(0, this.gold - spend);
      if (Math.random() < 0.62) {
        const minR: Rarity = Math.random() < 0.28 ? 'mythic' : 'legendary';
        const item = generateEquipment(this.level + 2, this.realmIndex, this.getLuckBonus() + 1.5, {
          minRarity: minR,
        });
        this.receiveItem(item);
        this.pushLog('爆裝', `盲盒金光衝天！開出 ${RARITY_META[item.rarity].label}【${item.name}】！`, RARITY_META[item.rarity].color);
      } else {
        for (let i = 0; i < 6; i++) this.spawnGoldGoblin();
        this.pushLog('秘境', '盲盒炸開！召出 6 隻【黃金哥布林寶庫怪】，快全數收割！', '#FFD700');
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

  public triggerDash() {
    if (!this.started || this.paused || this.pendingPerkChoices || this.pendingStoryEvent) return;
    if (this.cdDash > 0) return;
    this.cdDash = 2.4;
    this.dashTimer = 0.2;
    this.invulnTimer = 0.32;
    const len = Math.hypot(this.pFacingX, this.pFacingY) || 1;
    this.dashVx = (this.pFacingX / len) * 620;
    this.dashVy = (this.pFacingY / len) * 620;
    sfx.playDash();
    this.spawnParticles(this.px, this.py, '#00F0FF', 10);
  }

  /** Skill 1: 萬劍齊發 (360° golden sword wave burst) */
  public triggerSkill1() {
    if (!this.started || this.paused || this.pendingPerkChoices || this.pendingStoryEvent) return;
    if (this.cdSkill1 > 0) return;
    this.cdSkill1 = 5.5;
    const stats = this.computeStats();
    const count = 12 + (this.perks['sword_multi'] || 0) * 2;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      this.fireSwordProjectile(a, stats.atk * 2.1, 4, '#FFD700');
    }
    this.rings.push({
      x: this.px,
      y: this.py,
      radius: 12,
      maxRadius: 150,
      color: '#FFD700',
      life: 0.4,
      maxLife: 0.4,
    });
    this.screenShake = 6;
    sfx.playSlash();
  }

  /** Skill 2: 九霄天雷陣 (multi-target lightning storm) */
  public triggerSkill2() {
    if (!this.started || this.paused || this.pendingPerkChoices || this.pendingStoryEvent) return;
    if (this.cdSkill2 > 0) return;
    this.cdSkill2 = 8.5;
    const stats = this.computeStats();
    const targets = [...this.enemies]
      .sort((a, b) => Math.hypot(a.x - this.px, a.y - this.py) - Math.hypot(b.x - this.px, b.y - this.py))
      .slice(0, 8 + this.systemLevel);
    targets.forEach((e) => {
      this.strikeLightning(e, stats.atk * 3.1, 2);
    });
    this.rings.push({
      x: this.px,
      y: this.py,
      radius: 15,
      maxRadius: 230,
      color: '#00F0FF',
      life: 0.55,
      maxLife: 0.55,
    });
    this.screenShake = 9;
    sfx.playThunder();
  }

  /** Skill 3: 系統超載・神罰 (full-screen cyber Bagua blast + berserk) */
  public triggerSkill3() {
    if (!this.started || this.paused || this.pendingPerkChoices || this.pendingStoryEvent) return;
    if (this.cdSkill3 > 0) return;
    this.cdSkill3 = 16;
    this.buffBerserkTimer = 6.5;
    const stats = this.computeStats();
    for (const e of [...this.enemies]) {
      const dist = Math.hypot(e.x - this.px, e.y - this.py);
      if (dist < 420) {
        this.damageEnemy(e, stats.atk * 4.8, '#FF2E63', true);
      }
    }
    this.rings.push({
      x: this.px,
      y: this.py,
      radius: 20,
      maxRadius: 420,
      color: '#FF2E63',
      life: 0.75,
      maxLife: 0.75,
    });
    this.screenShake = 14;
    sfx.playBreakthrough();
    this.pushLog('叮！系統', '【系統超載・神罰降臨】！6.5 秒內攻速與攻擊暴走！', '#FF2E63');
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
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.drops = [];
    this.px = 0;
    this.py = 0;
    this.hp = this.computeStats().maxHp;
    for (let i = 0; i < 8; i++) this.spawnEnemy(false);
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

    if (
      this.started &&
      !this.paused &&
      !this.pendingPerkChoices &&
      !this.pendingStoryEvent
    ) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= rawDt;
      } else {
        this.update(rawDt);
      }
    }

    this.render();

    this.hudAccum += rawDt;
    if (this.hudAccum >= 0.1) {
      this.hudAccum = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    const stats = this.computeStats();
    const map = MAPS[this.mapIndex] ?? MAPS[0];

    // Timers
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.cdDash > 0) this.cdDash = Math.max(0, this.cdDash - dt);
    if (this.cdSkill1 > 0) this.cdSkill1 = Math.max(0, this.cdSkill1 - dt);
    if (this.cdSkill2 > 0) this.cdSkill2 = Math.max(0, this.cdSkill2 - dt);
    if (this.cdSkill3 > 0) this.cdSkill3 = Math.max(0, this.cdSkill3 - dt);
    if (this.buffLayLowTimer > 0) this.buffLayLowTimer = Math.max(0, this.buffLayLowTimer - dt);
    if (this.buffBerserkTimer > 0) this.buffBerserkTimer = Math.max(0, this.buffBerserkTimer - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);
    if (this.manualActiveTimer > 0) this.manualActiveTimer = Math.max(0, this.manualActiveTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboKills = 0;
    }

    // Natural slight regen
    this.hp = Math.min(stats.maxHp, this.hp + stats.maxHp * 0.012 * dt);

    // 1. Player movement (Manual OR Intelligent Auto-Pilot AI)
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
    } else if (manualMoving) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
      this.pFacingX = mx;
      this.pFacingY = my;
      this.px += mx * stats.moveSpeed * dt;
      this.py += my * stats.moveSpeed * dt;
      this.walkAnim += dt * 10;
    } else if (this.autoPilot && this.manualActiveTimer <= 0) {
      const ai = this.computeAutoPilotVector();
      if (Math.hypot(ai.x, ai.y) > 0.05) {
        this.pFacingX = ai.x;
        this.pFacingY = ai.y;
        this.px += ai.x * stats.moveSpeed * 0.94 * dt;
        this.py += ai.y * stats.moveSpeed * 0.94 * dt;
        this.walkAnim += dt * 9;
      }
      // Auto cast skills in Auto-Pilot when surrounded or facing Boss
      const nearby = this.enemies.filter((e) => Math.hypot(e.x - this.px, e.y - this.py) < 280);
      const hasBoss = this.enemies.some((e) => e.isBoss);
      if (this.cdSkill1 <= 0 && (nearby.length >= 4 || hasBoss)) this.triggerSkill1();
      if (this.cdSkill2 <= 0 && (nearby.length >= 6 || hasBoss)) this.triggerSkill2();
      if (this.cdSkill3 <= 0 && (nearby.length >= 9 || hasBoss)) this.triggerSkill3();
    }

    this.px = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, this.px));
    this.py = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, this.py));

    // 2. Auto primary attack (aims nearest enemy)
    this.attackTimer -= dt;
    if (this.attackTimer <= 0 && this.enemies.length > 0) {
      const target = this.findNearestEnemy(this.px, this.py, 460);
      if (target) {
        this.attackTimer = stats.attackCooldown;
        this.attackCount++;
        const baseAngle = Math.atan2(target.y - this.py, target.x - this.px);
        const extraSwords = this.perks['sword_multi'] || 0;
        const totalVolley = 1 + extraSwords;
        const pierce = 1 + (this.perks['sword_pierce'] || 0) * 2;
        const spread = 0.17;
        for (let i = 0; i < totalVolley; i++) {
          const offset = (i - (totalVolley - 1) / 2) * spread;
          this.fireSwordProjectile(baseAngle + offset, stats.atk, pierce, '#00F0FF');
        }
        // Sword resonance: every 5th attack fires 8-way star burst
        if (stats.resonances.includes('sword') && this.attackCount % 5 === 0) {
          for (let i = 0; i < 8; i++) {
            this.fireSwordProjectile((Math.PI * 2 * i) / 8, stats.atk * 1.4, 3, '#FFD700');
          }
        }
        sfx.playSlash();
      }
    }

    // 3. Orbiting Spirit Swords (太虛飛劍)
    const orbitCount = (this.perks['sword_orbit'] || 0) + (this.equipped.pet ? 1 : 0);
    if (orbitCount > 0) {
      this.orbitAngle += dt * 3.4;
      const orbitR = 68;
      for (let i = 0; i < orbitCount; i++) {
        const a = this.orbitAngle + (Math.PI * 2 * i) / orbitCount;
        const sx = this.px + Math.cos(a) * orbitR;
        const sy = this.py + Math.sin(a) * orbitR;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - sx, e.y - sy) < e.radius + 14 && e.flashTimer <= 0) {
            this.damageEnemy(e, stats.atk * 0.72, '#FFD700', false);
          }
        }
      }
    }

    // 4. Thunder Aura perk (雷域降臨)
    const thunderAura = this.perks['thunder_aura'] || 0;
    if (thunderAura > 0) {
      const interval = stats.resonances.includes('thunder') ? 1.75 : 3.4;
      this.thunderAuraTimer -= dt;
      if (this.thunderAuraTimer <= 0) {
        this.thunderAuraTimer = interval;
        const nearby = this.enemies
          .filter((e) => Math.hypot(e.x - this.px, e.y - this.py) < 250)
          .slice(0, 2 + thunderAura);
        if (nearby.length > 0) {
          nearby.forEach((e) => this.strikeLightning(e, stats.atk * (1.2 + thunderAura * 0.45), 1));
          sfx.playThunder();
        }
      }
    }

    // 5. Random Perk System timed airdrop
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

    // 6. Greed Resonance sky chest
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

    // 7. Story encounter timer
    if (!this.activeChallenge && !this.enemies.some((e) => e.isTribulation)) {
      this.storyEventTimer -= dt;
      if (this.storyEventTimer <= 0) {
        this.storyEventTimer = 68 + Math.random() * 25;
        this.pendingStoryEvent = randomStoryEvent();
        sfx.playDing();
      }
    }

    // 8. Active face-slap challenge countdown
    if (this.activeChallenge) {
      this.activeChallenge.timeLeft -= dt;
      if (this.activeChallenge.timeLeft <= 0) {
        this.pushLog('打臉', '限時已過，反派趁機溜走了！下次直接秒殺他！', '#94A3B8');
        this.activeChallenge = null;
      }
    }

    // 9. Endless Abyss floor timer
    if (map.isAbyss) {
      this.abyssTimer -= dt;
      if (this.abyssTimer <= 0) {
        this.abyssFloor += 1;
        this.abyssTimer = 35;
        this.counterPoints += 25 + this.abyssFloor * 4;
        sfx.playLevelUp();
        this.pushLog(
          '秘境',
          `突破【無盡諸天深淵・第 ${this.abyssFloor} 層】！敵人更狂暴，爆率同步飆升！`,
          '#FF2E63'
        );
        if (this.abyssFloor % 5 === 0) {
          this.spawnEnemy(true);
        }
      }
    }

    // 10. Enemy spawning
    this.spawnTimer -= dt;
    const maxEnemies = 34 + Math.min(36, this.realmIndex * 4);
    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      this.spawnTimer = Math.max(0.32, 0.95 - this.realmIndex * 0.06);
      const count = 2 + (Math.random() < 0.4 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        this.spawnEnemy(Math.random() < 0.07);
      }
    }

    // 11. Update enemies
    for (const e of [...this.enemies]) {
      if (e.flashTimer > 0) e.flashTimer -= dt;
      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      const desiredSpeed = e.isGoldGoblin ? -e.speed * 0.85 : e.speed;
      e.vx += ((dx / dist) * desiredSpeed - e.vx) * Math.min(1, dt * 6);
      e.vy += ((dy / dist) * desiredSpeed - e.vy) * Math.min(1, dt * 6);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.x = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, e.x));
      e.y = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, e.y));

      // Contact damage
      if (!e.isGoldGoblin && dist < e.radius + 16) {
        this.damagePlayer(e.atk, e);
      }

      // Ranged / Boss telegraph attack
      if (e.isBoss || e.kind === 'necromancer' || e.kind === 'bomber') {
        e.specialTimer -= dt;
        if (e.specialTimer <= 0 && dist < 440) {
          if (e.isBoss) {
            e.specialTimer = 3.1;
            // Spawn 1-2 red telegraph hazard circles near player
            const rings = e.isTribulation ? 2 : 1;
            for (let r = 0; r < rings; r++) {
              this.hazards.push({
                x: this.px + (Math.random() - 0.5) * 90,
                y: this.py + (Math.random() - 0.5) * 90,
                radius: 56 + (e.isTribulation ? 14 : 0),
                timer: 1.15,
                maxTimer: 1.15,
                damage: Math.round(e.atk * 1.55),
                color: '#FF2E63',
              });
            }
          } else if (e.kind === 'bomber') {
            e.specialTimer = 3.8;
            this.hazards.push({
              x: this.px,
              y: this.py,
              radius: 44,
              timer: 1.1,
              maxTimer: 1.1,
              damage: Math.round(e.atk * 1.35),
              color: '#F97316',
            });
          } else {
            e.specialTimer = 2.8;
            const ang = Math.atan2(dy, dx);
            this.projectiles.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(ang) * 210,
              vy: Math.sin(ang) * 210,
              radius: 7,
              damage: Math.round(e.atk * 1.1),
              isCrit: false,
              isSuperCrit: false,
              pierce: 1,
              hitIds: new Set(),
              life: 2.2,
              color: '#C084FC',
              fromEnemy: true,
              angle: ang,
            });
          }
        }
      }
    }

    // Soft enemy separation so hordes spread out cleanly
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      for (let j = i + 1; j < Math.min(this.enemies.length, i + 12); j++) {
        const b = this.enemies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = (a.radius + b.radius) * 0.78;
        if (d > 0.1 && d < minD) {
          const push = (minD - d) * 0.35;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    // 12. Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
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
            this.damageEnemy(e, p.damage, p.color, false, p.isCrit, p.isSuperCrit);
            // Knockback
            const kLen = Math.hypot(p.vx, p.vy) || 1;
            const kb = e.isBoss ? 25 : 90;
            e.vx += (p.vx / kLen) * kb;
            e.vy += (p.vy / kLen) * kb;
            // Thunder strike perk chance on hit
            const tStrike = this.perks['thunder_strike'] || 0;
            if (tStrike > 0 && Math.random() < 0.26) {
              this.strikeLightning(e, stats.atk * (0.95 + tStrike * 0.32), this.perks['thunder_chain'] || 0);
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

    // 13. Update boss red hazard telegraph zones
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timer -= dt;
      if (h.timer <= 0) {
        if (Math.hypot(this.px - h.x, this.py - h.y) <= h.radius + 10) {
          this.damagePlayer(h.damage);
        }
        this.rings.push({
          x: h.x,
          y: h.y,
          radius: 10,
          maxRadius: h.radius,
          color: h.color,
          life: 0.3,
          maxLife: 0.3,
        });
        this.spawnParticles(h.x, h.y, h.color, 10);
        this.hazards.splice(i, 1);
      }
    }

    // 14. Update drops (magnet + pickup)
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      const dx = this.px - d.x;
      const dy = this.py - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      const pullRange = d.age > 50 ? 2000 : stats.pickupRadius;
      if (dist < pullRange) {
        const pullSpeed = d.age > 50 ? 640 : 360;
        d.x += (dx / dist) * pullSpeed * dt;
        d.y += (dy / dist) * pullSpeed * dt;
      }
      if (dist < 22) {
        this.collectDrop(d);
        this.drops.splice(i, 1);
      }
    }

    // 15. Update FX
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

  private computeAutoPilotVector(): { x: number; y: number } {
    let vx = 0;
    let vy = 0;

    // 1. High-priority evasion of red hazard zones
    for (const h of this.hazards) {
      const dx = this.px - h.x;
      const dy = this.py - h.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < h.radius + 55) {
        vx += (dx / dist) * 5.0;
        vy += (dy / dist) * 5.0;
        if (dist < h.radius * 0.7 && this.cdDash <= 0) {
          this.pFacingX = dx / dist;
          this.pFacingY = dy / dist;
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
      if (dist < 110) {
        vx += (dx / dist) * 3.5;
        vy += (dy / dist) * 3.5;
      }
    }

    // 3. Kite dense nearby enemies while orbiting smoothly
    let nearestDist = Infinity;
    let nearest: EnemyEntity | null = null;
    for (const e of this.enemies) {
      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = e;
      }
      if (!e.isGoldGoblin && dist < 135) {
        const weight = ((135 - dist) / 135) * (e.isBoss ? 3.2 : 1.7);
        vx += (dx / dist) * weight;
        vy += (dy / dist) * weight;
        // Tangent circle motion for sleek kiting
        vx += (-dy / dist) * 0.45;
        vy += (dx / dist) * 0.45;
      }
    }

    // 4. Seek high-value loot pillars when safe
    if (Math.hypot(vx, vy) < 1.2) {
      const priorityDrop = this.drops.find(
        (d) => d.kind === 'equip' || Math.hypot(d.x - this.px, d.y - this.py) < 280
      );
      if (priorityDrop) {
        const dx = priorityDrop.x - this.px;
        const dy = priorityDrop.y - this.py;
        const dist = Math.hypot(dx, dy) || 1;
        vx += (dx / dist) * 1.4;
        vy += (dy / dist) * 1.4;
      } else if (nearest && nearestDist > 210) {
        const dx = nearest.x - this.px;
        const dy = nearest.y - this.py;
        const dist = Math.hypot(dx, dy) || 1;
        vx += (dx / dist) * 1.1;
        vy += (dy / dist) * 1.1;
      }
    }

    // Keep away from hard map edges
    if (Math.abs(this.px) > WORLD_HALF - 180) vx -= Math.sign(this.px) * 2.2;
    if (Math.abs(this.py) > WORLD_HALF - 180) vy -= Math.sign(this.py) * 2.2;

    const len = Math.hypot(vx, vy);
    if (len < 0.05) return { x: 0, y: 0 };
    return { x: vx / len, y: vy / len };
  }

  private fireSwordProjectile(angle: number, baseDamage: number, pierce: number, color: string) {
    const stats = this.computeStats();
    const superCritChance = Math.max(0, stats.critRate - 100);
    const isSuperCrit = superCritChance > 0 && Math.random() * 100 < superCritChance;
    const isCrit = isSuperCrit || Math.random() * 100 < stats.critRate;
    const dmg = baseDamage * (isSuperCrit ? stats.critDmg * 2.0 : isCrit ? stats.critDmg : 1);

    this.projectiles.push({
      x: this.px + Math.cos(angle) * 18,
      y: this.py + Math.sin(angle) * 18,
      vx: Math.cos(angle) * 470,
      vy: Math.sin(angle) * 470,
      radius: 11,
      damage: dmg,
      isCrit,
      isSuperCrit,
      pierce,
      hitIds: new Set(),
      life: 1.05,
      color: isSuperCrit ? '#FF2E63' : isCrit ? '#FFD700' : color,
      fromEnemy: false,
      angle,
    });
  }

  private strikeLightning(target: EnemyEntity, damage: number, chains: number) {
    const pts = [
      { x: target.x + (Math.random() - 0.5) * 16, y: target.y - 160 },
      { x: target.x + (Math.random() - 0.5) * 26, y: target.y - 105 },
      { x: target.x + (Math.random() - 0.5) * 26, y: target.y - 50 },
      { x: target.x, y: target.y },
    ];
    this.bolts.push({ points: pts, color: '#00F0FF', life: 0.22, maxLife: 0.22 });
    const resonanceMult = this.computeStats().resonances.includes('thunder') ? 1.5 : 1;
    this.damageEnemy(target, damage * resonanceMult, '#00F0FF', true);

    if (chains > 0) {
      const hit = new Set<number>([target.id]);
      let prev = target;
      for (let c = 0; c < chains; c++) {
        const next = this.enemies.find(
          (e) => !hit.has(e.id) && Math.hypot(e.x - prev.x, e.y - prev.y) < 190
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
        this.damageEnemy(next, damage * 0.72 * resonanceMult, '#38BDF8', true);
        prev = next;
      }
    }
  }

  private damagePlayer(rawDmg: number, attacker?: EnemyEntity) {
    if (this.invulnTimer > 0) return;
    const stats = this.computeStats();
    const mitigated = Math.max(1, Math.round(rawDmg - stats.def * 0.45));
    this.invulnTimer = 0.48;
    this.screenShake = Math.max(this.screenShake, 5);

    // Blood thorns perk (三倍奉還)
    const thorns = this.perks['blood_thorns'] || 0;
    if (thorns > 0 && attacker) {
      this.damageEnemy(attacker, stats.atk * (1.8 + thorns * 0.9), '#FF2E63', true);
      this.rings.push({
        x: this.px,
        y: this.py,
        radius: 10,
        maxRadius: 95,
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

    this.addFloatingText(this.px, this.py - 28, `-${mitigated}`, '#FB7185', 14);

    if (this.hp <= 0) {
      // Never game-over lock: system emergency revive!
      this.hp = stats.maxHp;
      this.invulnTimer = 2.0;
      this.enemies = this.enemies.filter((e) => !e.isTribulation);
      this.rings.push({
        x: this.px,
        y: this.py,
        radius: 10,
        maxRadius: 240,
        color: '#00F0FF',
        life: 0.6,
        maxLife: 0.6,
      });
      sfx.playDing();
      this.pushLog(
        '叮！系統',
        '檢測到宿主瀕死！系統強制【逆命重啟】回滿血量，快強化裝備再來打臉！',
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
    preSuperCrit?: boolean
  ) {
    if (enemy.hp <= 0) return;
    const stats = this.computeStats();

    // Realm suppression bonus
    const realmDiff = this.realmIndex - enemy.realmIndex;
    const suppressMult = realmDiff > 0 ? 1 + realmDiff * 0.18 : 1;

    // Execute perk
    const execStacks = this.perks['blood_execute'] || 0;
    const execMult =
      execStacks > 0 && enemy.hp / enemy.maxHp < 0.35 ? 1 + 0.45 + execStacks * 0.25 : 1;

    let isSuperCrit = Boolean(preSuperCrit);
    let isCrit = Boolean(preCrit);
    let finalDmg = rawDamage * suppressMult * execMult;

    if (preCrit === undefined) {
      const superChance = Math.max(0, stats.critRate - 100);
      isSuperCrit = superChance > 0 && Math.random() * 100 < superChance;
      isCrit = isSuperCrit || Math.random() * 100 < stats.critRate;
      if (isSuperCrit) finalDmg *= stats.critDmg * 2;
      else if (isCrit) finalDmg *= stats.critDmg;
    }

    const dmg = Math.max(1, Math.round(finalDmg));
    enemy.hp -= dmg;
    enemy.flashTimer = 0.1;

    // Thunder crit perk extra lightning
    if (isCrit && !isSkill && (this.perks['thunder_crit'] || 0) > 0 && Math.random() < 0.25) {
      this.strikeLightning(enemy, stats.atk * 1.15, 0);
    }

    const label = isSuperCrit ? `超暴 ${dmg}!` : isCrit ? `${dmg}!` : `${dmg}`;
    const txtColor = isSuperCrit ? '#FF2E63' : isCrit ? '#FFD700' : '#E2E8F0';
    const txtSize = isSuperCrit ? 19 : isCrit ? 15 : 12;
    this.addFloatingText(
      enemy.x + (Math.random() - 0.5) * 18,
      enemy.y - enemy.radius,
      label,
      txtColor,
      txtSize
    );
    sfx.playHit(isCrit);

    if (enemy.hp <= 0) {
      this.onEnemyKilled(enemy);
    }
  }

  private onEnemyKilled(enemy: EnemyEntity) {
    const idx = this.enemies.indexOf(enemy);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.totalKills += 1;
    this.comboKills += 1;
    this.comboTimer = 4.2;
    this.dropPityCounter += 1;
    if (enemy.isBoss) {
      this.hitstopTimer = 0.045;
      this.screenShake = 12;
    }

    this.spawnParticles(enemy.x, enemy.y, enemy.isBoss ? '#FFD700' : '#00F0FF', enemy.isBoss ? 22 : 7);

    // Blood leech perk
    const leech = this.perks['blood_leech'] || 0;
    if (leech > 0) {
      const stats = this.computeStats();
      const heal = stats.maxHp * (0.015 + leech * 0.012);
      if (this.hp + heal > stats.maxHp && stats.resonances.includes('blood')) {
        this.shield = Math.min(stats.maxHp * 0.6, this.shield + (this.hp + heal - stats.maxHp));
      }
      this.hp = Math.min(stats.maxHp, this.hp + heal);
    }

    // Sword nova perk on kill
    const nova = this.perks['sword_nova'] || 0;
    if (nova > 0 && Math.random() < 0.28) {
      const atk = this.computeStats().atk * (0.55 + nova * 0.2);
      for (let i = 0; i < 4; i++) {
        this.fireSwordProjectile((Math.PI / 2) * i + Math.random() * 0.3, atk, 2, '#FFD700');
      }
    }

    // System-specific on-kill effects
    if (this.systemId === 'stat') {
      const mult = enemy.isBoss ? 25 : enemy.isElite ? 6 : 1;
      const comboBurst = this.systemLevel >= 5 && this.comboKills % 50 === 0 ? 5 : 1;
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
          if (Math.hypot(other.x - enemy.x, other.y - enemy.y) < 190) {
            this.damageEnemy(other, atk, '#2AF598', true);
          }
        }
        this.rings.push({
          x: enemy.x,
          y: enemy.y,
          radius: 10,
          maxRadius: 190,
          color: '#2AF598',
          life: 0.45,
          maxLife: 0.45,
        });
      }
    }

    // Combo milestone ticker
    if (this.comboKills > 0 && this.comboKills % 40 === 0) {
      this.pushLog('叮！系統', generateComboTicker(this.displayName, this.comboKills), '#00F0FF');
    }

    // Active face-slap challenge progress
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

    // Tribulation Breakthrough Boss victory!
    if (enemy.isTribulation && this.realmIndex < REALMS.length - 1) {
      this.realmIndex += 1;
      const newRealm = REALMS[this.realmIndex];
      const bonusCp = 90 + this.realmIndex * 45;
      this.counterPoints += bonusCp;
      this.hp = this.computeStats().maxHp;
      sfx.playBreakthrough();
      this.rings.push({
        x: this.px,
        y: this.py,
        radius: 10,
        maxRadius: 360,
        color: '#FFD700',
        life: 0.9,
        maxLife: 0.9,
      });
      this.pushLog(
        '渡劫',
        `逆天突破成功！正式晉升【${newRealm.name}・${newRealm.title}】！${newRealm.unlockNote}（逆襲點 +${bonusCp}）`,
        '#FFD700'
      );
      // Guaranteed epic+ breakthrough gift
      const gift = generateEquipment(this.level + 2, this.realmIndex, this.getLuckBonus() + 1.5, {
        minRarity: this.realmIndex >= 5 ? 'legendary' : 'epic',
      });
      this.receiveItem(gift);
    }

    // Spawn Loot Drops
    this.drops.push({
      id: this.nextEntityId++,
      x: enemy.x - 8,
      y: enemy.y,
      kind: 'exp',
      value: enemy.expValue,
      age: 0,
    });
    this.drops.push({
      id: this.nextEntityId++,
      x: enemy.x + 8,
      y: enemy.y,
      kind: 'gold',
      value: enemy.goldValue,
      age: 0,
    });

    // Equipment drop logic (heavily amplified by Hundred-Fold Drop System!)
    const baseDropChance = enemy.isBoss
      ? 1.0
      : enemy.isElite || enemy.isGoldGoblin
      ? 0.55
      : this.systemId === 'drop'
      ? 0.22 + this.systemLevel * 0.02
      : 0.085;

    const pityThreshold =
      this.systemId === 'drop' ? (this.systemLevel >= 5 ? 12 : 15) : 30;
    const hitPity = this.dropPityCounter >= pityThreshold;

    if (hitPity || Math.random() < baseDropChance) {
      let minRarity: Rarity | undefined;
      if (enemy.isBoss) minRarity = this.realmIndex >= 4 ? 'legendary' : 'epic';
      else if (hitPity && this.systemId === 'drop') {
        minRarity = this.systemLevel >= 10 ? 'legendary' : this.systemLevel >= 5 ? 'epic' : 'rare';
      }
      if (hitPity) this.dropPityCounter = 0;

      const item = generateEquipment(this.level, this.realmIndex, this.getLuckBonus(), { minRarity });
      this.drops.push({
        id: this.nextEntityId++,
        x: enemy.x,
        y: enemy.y - 6,
        kind: 'equip',
        value: 0,
        item,
        age: 0,
      });

      // Drop system Lv.5+: high-rarity pillar causes AOE shockwave!
      if (this.systemId === 'drop' && this.systemLevel >= 5 && rarityRank(item.rarity) >= 3) {
        this.rings.push({
          x: enemy.x,
          y: enemy.y,
          radius: 8,
          maxRadius: 150,
          color: RARITY_META[item.rarity].color,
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
      if (Math.random() < 0.35) this.counterPoints += Math.max(1, Math.round(critMult));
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

    // Keep inventory tidy (auto-salvage oldest overflow)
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
      this.counterPoints += 12 + this.realmIndex * 5;
      leveled = true;
      needed = this.getExpToNext();
    }
    if (leveled) {
      const stats = this.computeStats();
      this.hp = stats.maxHp;
      sfx.playLevelUp();
      this.rings.push({
        x: this.px,
        y: this.py,
        radius: 10,
        maxRadius: 170,
        color: '#2AF598',
        life: 0.5,
        maxLife: 0.5,
      });
      // Offer Roguelike 3-choice perk upgrade on level up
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
          `修為圓滿！可立即點擊【逆天渡劫】斬殺 ${next.bossName}，晉升【${next.name}】！`,
          '#FFD700'
        );
      }
    }
  }

  private spawnEnemy(isElite: boolean) {
    const map = MAPS[this.mapIndex] ?? MAPS[0];
    const abyssScale = map.isAbyss ? Math.pow(1.26, this.abyssFloor - 1) : 1;
    const kind = map.enemyKinds[Math.floor(Math.random() * map.enemyKinds.length)];

    const angle = Math.random() * Math.PI * 2;
    const dist = 360 + Math.random() * 190;
    const x = Math.max(-WORLD_HALF + 60, Math.min(WORLD_HALF - 60, this.px + Math.cos(angle) * dist));
    const y = Math.max(-WORLD_HALF + 60, Math.min(WORLD_HALF - 60, this.py + Math.sin(angle) * dist));

    const hpMult = isElite ? 4.2 : 1;
    const hp = Math.round(map.baseEnemyHp * abyssScale * hpMult * (0.9 + Math.random() * 0.25));
    const atk = Math.round(map.baseEnemyAtk * abyssScale * (isElite ? 1.55 : 1));

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      name: isElite ? `【菁英】${this.kindLabel(kind)}` : this.kindLabel(kind),
      x,
      y,
      vx: 0,
      vy: 0,
      radius: isElite ? 24 : 17,
      hp,
      maxHp: hp,
      atk,
      speed: (isElite ? 82 : 68 + Math.random() * 24) + this.mapIndex * 5,
      expValue: Math.round(map.baseExp * abyssScale * (isElite ? 3.5 : 1)),
      goldValue: Math.round(map.baseGold * abyssScale * (isElite ? 4 : 1)),
      isElite,
      isBoss: false,
      isTribulation: false,
      isGoldGoblin: false,
      realmIndex: map.reqRealm,
      flashTimer: 0,
      attackTimer: 1.5,
      specialTimer: 2.2 + Math.random() * 1.5,
    });
  }

  private spawnGoldGoblin() {
    const map = MAPS[this.mapIndex] ?? MAPS[0];
    const angle = Math.random() * Math.PI * 2;
    const x = Math.max(-WORLD_HALF + 80, Math.min(WORLD_HALF - 80, this.px + Math.cos(angle) * 200));
    const y = Math.max(-WORLD_HALF + 80, Math.min(WORLD_HALF - 80, this.py + Math.sin(angle) * 200));
    const hp = Math.round(map.baseEnemyHp * 2.2);
    this.enemies.push({
      id: this.nextEntityId++,
      kind: 'gold_goblin',
      name: '黃金寶庫哥布林',
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 20,
      hp,
      maxHp: hp,
      atk: 1,
      speed: 95,
      expValue: map.baseExp * 4,
      goldValue: map.baseGold * 15,
      isElite: true,
      isBoss: false,
      isTribulation: false,
      isGoldGoblin: true,
      realmIndex: map.reqRealm,
      flashTimer: 0,
      attackTimer: 99,
      specialTimer: 99,
    });
  }

  private kindLabel(kind: SpriteKind): string {
    const labels: Partial<Record<SpriteKind, string>> = {
      slime: '靈氣史萊姆',
      boar: '狂暴妖豬',
      puppet: '腐朽石傀儡',
      goblin: '妖市哥布林弓手',
      bomber: '爆破妖兵',
      skeleton: '古墓骸骨劍士',
      necromancer: '死靈術士',
      disciple: '傲慢外門弟子',
      enforcer: '宗門執法衛隊',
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
    if (this.texts.length > 55) this.texts.shift();
    this.texts.push({ x, y, vy: -46, text, color, size, life: 0.72, maxLife: 0.72 });
  }

  private spawnParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 160) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.floor(Math.random() * 4),
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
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

    // Screen shake offset
    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const camX = this.px - vw / 2 + shakeX;
    const camY = this.py - vh / 2 + shakeY;

    // 1. Custom Seamless Pixel Tilemap Floor + Deterministic Environmental Props
    ctx.fillStyle = map.floorPrimary;
    ctx.fillRect(0, 0, vw, vh);

    const floorPattern = artAssets.getMapPattern(map.tileKey, ctx);
    if (floorPattern) {
      ctx.save();
      ctx.translate(-camX, -camY);
      ctx.fillStyle = floorPattern;
      ctx.fillRect(camX - 256, camY - 256, vw + 512, vh + 512);
      ctx.restore();
    } else {
      const tile = 48;
      const startCol = Math.floor(camX / tile) - 1;
      const endCol = Math.ceil((camX + vw) / tile) + 1;
      const startRow = Math.floor(camY / tile) - 1;
      const endRow = Math.ceil((camY + vh) / tile) + 1;

      for (let row = startRow; row <= endRow; row++) {
        for (let col = startCol; col <= endCol; col++) {
          const sx = Math.floor(col * tile - camX);
          const sy = Math.floor(row * tile - camY);
          if ((row + col) % 2 === 0) {
            ctx.fillStyle = map.floorSecondary;
            ctx.fillRect(sx, sy, tile, tile);
          }
          ctx.strokeStyle = map.gridColor;
          ctx.lineWidth = 1;
          ctx.strokeRect(sx + 0.5, sy + 0.5, tile, tile);
        }
      }
    }

    // Arena Boundary Neon Wall
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(-WORLD_HALF - camX, -WORLD_HALF - camY, WORLD_HALF * 2, WORLD_HALF * 2);

    ctx.translate(-camX, -camY);

    // 1b. Scattered Custom Environmental Props (walls, steles, shrines, pillars)
    const mapProps = artAssets.getMapProps(map.tileKey);
    if (mapProps.length > 0) {
      const cell = 320;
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
          if (Math.hypot(wx, wy) < 140) continue;
          ctx.drawImage(propImg, Math.round(wx - 44), Math.round(wy - 44), 88, 88);
        }
      }
      ctx.restore();
    }

    // 2. Boss red warning telegraph zones
    for (const h of this.hazards) {
      const progress = 1 - h.timer / h.maxTimer;
      ctx.fillStyle = 'rgba(255, 46, 99, 0.18)';
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = h.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 46, 99, 0.38)';
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius * progress, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Expanding shockwave rings + Starburst Sword Array FX on gold bursts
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
        const sz = Math.max(64, r.radius * 1.45);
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

    // 4. Loot Drops & Custom Icons + Rarity Light Pillars
    const expIcon = artAssets.getDrop('drop_exp');
    const goldIcon = artAssets.getDrop('drop_gold');
    const chestIcon = artAssets.getDrop('drop_chest');
    const pillarIcon = artAssets.getDrop('drop_pillar');

    for (const d of this.drops) {
      const bobY = Math.sin(nowMs * 0.006 + d.id) * 2.5;
      if (d.kind === 'exp') {
        if (expIcon) {
          ctx.drawImage(expIcon, Math.round(d.x - 10), Math.round(d.y - 10 + bobY), 20, 20);
        } else {
          ctx.fillStyle = '#2AF598';
          ctx.fillRect(Math.round(d.x - 4), Math.round(d.y - 4), 8, 8);
        }
      } else if (d.kind === 'gold') {
        if (goldIcon) {
          ctx.drawImage(goldIcon, Math.round(d.x - 11), Math.round(d.y - 11 + bobY), 22, 22);
        } else {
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
        } else {
          ctx.fillStyle = meta.color;
          ctx.fillRect(Math.round(d.x - 6), Math.round(d.y - 6), 12, 12);
        }
      }
    }

    // 5. Animated 8-Frame Enemies & 9 Unique Bosses
    for (const e of this.enemies) {
      const strip = artAssets.getSprite(e.kind);
      const drawSize = e.isBoss ? 118 : e.isElite ? 68 : 52;

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.46)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + drawSize * 0.36, e.radius * 0.95, e.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Elite / Boss aura ring
      if (e.isBoss || e.isElite) {
        ctx.strokeStyle = e.isBoss ? '#FF2E63' : '#FFD700';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + drawSize * 0.36, e.radius * 1.2, e.radius * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (strip) {
        const frame = Math.floor((nowMs * (e.isBoss ? 0.008 : 0.01) + e.id) % strip.frames);
        const src = e.flashTimer > 0 && strip.flashCanvas ? strip.flashCanvas : strip.image;
        const flipLeft = e.vx < -4;
        ctx.save();
        ctx.translate(Math.round(e.x), Math.round(e.y));
        if (flipLeft) ctx.scale(-1, 1);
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
        const img = e.flashTimer > 0 ? sprite.flash : sprite.normal;
        ctx.drawImage(img, Math.round(e.x - sprite.width / 2), Math.round(e.y - sprite.height / 2));
      }

      // Mini HP bar
      if (e.hp < e.maxHp || e.isElite || e.isBoss) {
        const bw = e.isBoss ? 76 : e.isElite ? 48 : 32;
        const bh = e.isBoss ? 6 : 4;
        const bx = Math.round(e.x - bw / 2);
        const by = Math.round(e.y - drawSize * 0.52);
        ctx.fillStyle = '#060911';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = e.isBoss ? '#FF2E63' : e.isElite ? '#FFD700' : '#FB7185';
        ctx.fillRect(bx, by, Math.max(1, Math.round((bw * Math.max(0, e.hp)) / e.maxHp)), bh);
      }
    }

    // 6. Player Hero (8-Frame Animated Walk + Flip) + Cyber Bagua Halo + Orbiting Custom Pets
    const realm = REALMS[this.realmIndex] ?? REALMS[0];
    const heroStrip = artAssets.getSprite(realm.heroSprite);
    const sysColor = SYSTEM_MAP[this.systemId].accent;

    // Ground shadow + Cyber Daoist Aura beneath hero
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(this.px, this.py + 22, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.buffBerserkTimer > 0 ? '#FF2E63' : sysColor;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(this.px, this.py + 22, 28, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const blinkSkip = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 20) % 2 === 0;
    if (!blinkSkip) {
      if (heroStrip) {
        const heroDraw = realm.heroSprite === 'hero_god' ? 76 : 68;
        const frame = Math.floor(this.walkAnim * 1.1) % heroStrip.frames;
        const flipLeft = this.pFacingX < -0.05;
        ctx.save();
        ctx.translate(Math.round(this.px), Math.round(this.py));
        if (flipLeft) ctx.scale(-1, 1);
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
      } else {
        const heroSprite = getBakedSprite(realm.heroSprite);
        ctx.drawImage(
          heroSprite.normal,
          Math.round(this.px - heroSprite.width / 2),
          Math.round(this.py - heroSprite.height / 2)
        );
      }
    }

    // Orbiting Spirit Swords & Soul Orb (animated 8-frame strips)
    const swordPetStrip = artAssets.getFx('pet_flying_sword');
    const orbPetStrip = artAssets.getFx('pet_soul_orb');
    const orbitCount = (this.perks['sword_orbit'] || 0) + (this.equipped.pet ? 1 : 0);
    for (let i = 0; i < orbitCount; i++) {
      const a = this.orbitAngle + (Math.PI * 2 * i) / orbitCount;
      const sx = this.px + Math.cos(a) * 72;
      const sy = this.py + Math.sin(a) * 72;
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
      } else {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = '#FFD700';
        ctx.fillRect(-3, -10, 6, 18);
        ctx.restore();
      }
    }

    // 7. Projectiles (Custom Crescent Sword Qi FX & Enemy Orbs)
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      if (p.fromEnemy) {
        ctx.fillStyle = '#060911';
        ctx.fillRect(-7, -7, 14, 14);
        ctx.fillStyle = p.color;
        ctx.fillRect(-5, -5, 10, 10);
      } else if (fxStrip) {
        const slashFrame = p.isSuperCrit ? 2 : p.isCrit ? 1 : 0;
        const sz = p.isSuperCrit ? 46 : p.isCrit ? 38 : 32;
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
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-10, -4, 20, 8);
      }
      ctx.restore();
    }

    // 8. Lightning Bolts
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

    // 9. Pixel Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      ctx.restore();
    }

    // 10. Floating Crit / Super-Crit Damage Numbers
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
  }

  private emitHud() {
    const stats = this.computeStats();
    const boss = this.enemies.find((e) => e.isBoss);
    const activeBoss: BossHudInfo | null = boss
      ? {
          name: boss.name,
          hp: Math.max(0, Math.round(boss.hp)),
          maxHp: boss.maxHp,
          isTribulation: boss.isTribulation,
          portraitKey: boss.portraitKey || 'boss_01_slime_king',
          realmName: REALMS[boss.realmIndex]?.name || '秘境領主',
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
        dashMax: 2.4,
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

import type { EquipSlot, EquipmentItem, Rarity } from '../game/types';

export const RARITY_META: Record<
  Rarity,
  { label: string; color: string; bg: string; mult: number; salvage: number }
> = {
  common: { label: '凡品', color: '#CBD5E1', bg: 'rgba(148,163,184,0.16)', mult: 1.0, salvage: 5 },
  uncommon: { label: '靈品', color: '#2AF598', bg: 'rgba(42,245,152,0.16)', mult: 1.45, salvage: 12 },
  rare: { label: '玄品', color: '#38BDF8', bg: 'rgba(56,189,248,0.18)', mult: 2.1, salvage: 26 },
  epic: { label: '史詩', color: '#C084FC', bg: 'rgba(192,132,252,0.2)', mult: 3.2, salvage: 58 },
  legendary: { label: '傳說', color: '#FFD700', bg: 'rgba(255,215,0,0.22)', mult: 5.0, salvage: 130 },
  mythic: { label: '諸天神話', color: '#FF2E63', bg: 'rgba(255,46,99,0.26)', mult: 8.5, salvage: 320 },
};

export const SLOT_LABEL: Record<EquipSlot, string> = {
  weapon: '本命神兵',
  armor: '護體道甲',
  helm: '靈識仙冠',
  ring: '逆天法戒',
  pet: '系統靈寵',
  title: '諸天稱號',
};

const SLOT_NAMES: Record<EquipSlot, string[]> = {
  weapon: ['生鏽鐵劍', '青鋒靈劍', '雷劫星辰劍', '太虛斬道刃', '賽博天罰光劍', '鴻蒙破界神劍'],
  armor: ['破舊雜役袍', '青雲布甲', '玄雷鎖子甲', '太虛量子道甲', '星河龍鱗仙袍', '混沌不滅神鎧'],
  helm: ['粗布頭巾', '聚氣玉簪', '紫霄仙冠', '全息神識目鏡', '雷帝金冕', '諸天主宰神環'],
  ring: ['銅質儲物戒', '靈泉指環', '赤龍暴擊戒', '超頻算力法戒', '星辰吞天戒', '創世逆命神戒'],
  pet: ['小靈狐殘影', '雷電劍靈', '量子八卦無人機', '九尾天雷妖狐', '暗影幼骨龍', '混沌饕餮分身'],
  title: ['外門雜役', '打臉新秀', '秘境收割者', '宗門夢魘', '逆天改命者', '諸天唯一真神'],
};

const PREFIXES: Record<Rarity, string[]> = {
  common: ['普通的', '陳舊的'],
  uncommon: ['聚靈', '鋒銳'],
  rare: ['破甲', '疾風', '星輝'],
  epic: ['天雷', '超頻', '修羅'],
  legendary: ['滅世', '神罰', '無雙'],
  mythic: ['【諸天】', '【唯一】', '【逆命】'],
};

const MYTHIC_SPECIALS = [
  '劍氣附帶量子雷弧',
  '逆襲暴傷額外拉滿',
  '系統爆率共鳴加成',
  '諸天威壓震懾妖魔',
];

const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

export function rarityRank(r: Rarity): number {
  return RARITY_ORDER.indexOf(r);
}

export function rollRarity(luckBonus: number, minRarity?: Rarity): Rarity {
  const roll = Math.random() * 100;
  const shift = Math.min(38, luckBonus * 14);
  let result: Rarity = 'common';
  if (roll < 1.2 + shift * 0.14) result = 'mythic';
  else if (roll < 5.5 + shift * 0.42) result = 'legendary';
  else if (roll < 16 + shift * 0.85) result = 'epic';
  else if (roll < 36 + shift) result = 'rare';
  else if (roll < 66 + shift * 0.6) result = 'uncommon';
  else result = 'common';

  if (minRarity && rarityRank(result) < rarityRank(minRarity)) {
    return minRarity;
  }
  return result;
}

export function computeItemPower(item: Omit<EquipmentItem, 'powerScore'>): number {
  const enhanceMult = 1 + item.enhance * 0.18;
  return Math.round(
    (item.atk * 5.2 +
      item.def * 4.0 +
      item.hp * 0.42 +
      item.critRate * 24 +
      item.critDmg * 10 +
      item.speedBonus * 8) *
      enhanceMult
  );
}

let itemSeq = 1;

export function generateEquipment(
  level: number,
  realmIndex: number,
  luckBonus: number,
  options?: { minRarity?: Rarity; slot?: EquipSlot }
): EquipmentItem {
  const slots: EquipSlot[] = ['weapon', 'armor', 'helm', 'ring', 'pet', 'title'];
  const slot = options?.slot ?? slots[Math.floor(Math.random() * slots.length)];
  const rarity = rollRarity(luckBonus, options?.minRarity);
  const rIdx = rarityRank(rarity);
  const meta = RARITY_META[rarity];

  const tierScale = (1 + level * 0.16) * Math.pow(1.42, realmIndex) * meta.mult;
  const variance = 0.88 + Math.random() * 0.28;
  const base = tierScale * variance;

  let atk = 0;
  let def = 0;
  let hp = 0;
  let critRate = 0;
  let critDmg = 0;
  let speedBonus = 0;

  if (slot === 'weapon') {
    atk = Math.max(4, Math.round(base * 11));
    critRate = Math.round((2 + rIdx * 2.5) * (0.8 + Math.random() * 0.4));
    critDmg = Math.round(rIdx * 8);
  } else if (slot === 'armor') {
    def = Math.max(2, Math.round(base * 5.5));
    hp = Math.max(20, Math.round(base * 65));
  } else if (slot === 'helm') {
    hp = Math.max(15, Math.round(base * 45));
    def = Math.max(1, Math.round(base * 3.5));
    atk = Math.round(base * 3);
  } else if (slot === 'ring') {
    atk = Math.max(3, Math.round(base * 6));
    critRate = Math.round(4 + rIdx * 4.5);
    critDmg = Math.round(10 + rIdx * 14);
  } else if (slot === 'pet') {
    atk = Math.max(3, Math.round(base * 8));
    speedBonus = Math.round(4 + rIdx * 3);
    critRate = Math.round(rIdx * 2);
  } else {
    atk = Math.max(2, Math.round(base * 5));
    hp = Math.max(18, Math.round(base * 36));
    critDmg = Math.round(8 + rIdx * 10);
  }

  const baseName = SLOT_NAMES[slot][Math.min(SLOT_NAMES[slot].length - 1, rIdx)];
  const prefList = PREFIXES[rarity];
  const prefix = prefList[Math.floor(Math.random() * prefList.length)];
  const name = rarity === 'mythic' ? `${prefix}${baseName}` : `${prefix}・${baseName}`;

  const raw: Omit<EquipmentItem, 'powerScore'> = {
    id: `eq_${Date.now().toString(36)}_${itemSeq++}`,
    name,
    slot,
    rarity,
    level,
    enhance: 0,
    atk,
    def,
    hp,
    critRate,
    critDmg,
    speedBonus,
    specialText:
      rarity === 'mythic' || rarity === 'legendary'
        ? MYTHIC_SPECIALS[Math.floor(Math.random() * MYTHIC_SPECIALS.length)]
        : undefined,
  };

  return {
    ...raw,
    powerScore: computeItemPower(raw),
  };
}

export function createStarterWeapon(): EquipmentItem {
  const raw: Omit<EquipmentItem, 'powerScore'> = {
    id: 'eq_starter_sword',
    name: '系統贈送・新手光紋鐵劍',
    slot: 'weapon',
    rarity: 'uncommon',
    level: 1,
    enhance: 0,
    atk: 14,
    def: 0,
    hp: 0,
    critRate: 8,
    critDmg: 15,
    speedBonus: 0,
    specialText: '開局新手大禮包贈品',
  };
  return { ...raw, powerScore: computeItemPower(raw) };
}

export function getEnhanceCost(enhance: number): { gold: number; stones: number } {
  return {
    gold: Math.round(60 * Math.pow(1.55, enhance)),
    stones: Math.round(10 * Math.pow(1.45, enhance)),
  };
}

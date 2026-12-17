import type { PerkDef, PerkPath } from '../game/types';

export const PERK_PATH_META: Record<
  PerkPath,
  { name: string; color: string; resonanceName: string; resonanceDesc: string }
> = {
  thunder: {
    name: '天雷清屏流',
    color: '#00F0FF',
    resonanceName: '【流派共鳴・雷帝降世】',
    resonanceDesc: '集齊 3 層天雷詞條：天雷落雷頻率翻倍，且每次落雷額外追加 50% 真傷！',
  },
  sword: {
    name: '劍氣無雙流',
    color: '#FFD700',
    resonanceName: '【流派共鳴・人劍合一】',
    resonanceDesc: '集齊 3 層劍氣詞條：每 5 次攻擊釋放 360° 十字星爆萬劍陣！',
  },
  blood: {
    name: '血怒不死流',
    color: '#FF2E63',
    resonanceName: '【流派共鳴・修羅戰體】',
    resonanceDesc: '集齊 3 層血怒詞條：過量吸血轉為血氣護盾，攻擊附帶 25% 震盪增傷！',
  },
  greed: {
    name: '貪婪逆襲流',
    color: '#2AF598',
    resonanceName: '【流派共鳴・氣運之子】',
    resonanceDesc: '集齊 3 層貪婪詞條：每 25 秒天降一個必出紫裝以上的氣運神箱！',
  },
};

export const PERKS: PerkDef[] = [
  // Thunder
  {
    id: 'thunder_strike',
    name: '九霄引雷',
    path: 'thunder',
    maxStacks: 5,
    rarity: 'rare',
    desc: '普攻命中時 26% 機率召喚九霄天雷轟擊周圍敵群（每層 +25% 雷傷）',
  },
  {
    id: 'thunder_chain',
    name: '連鎖雷弧',
    path: 'thunder',
    maxStacks: 4,
    rarity: 'epic',
    desc: '天雷命中後額外彈射 +2 名附近敵人，清怪如割草',
  },
  {
    id: 'thunder_aura',
    name: '雷域降臨',
    path: 'thunder',
    maxStacks: 4,
    rarity: 'epic',
    desc: '每 3.5 秒在自身周圍釋放天雷法陣，自動劈殺近身妖魔',
  },
  {
    id: 'thunder_crit',
    name: '雷劫化身',
    path: 'thunder',
    maxStacks: 3,
    rarity: 'legendary',
    desc: '暴擊率 +12%，且暴擊時有機率追加一道天劫落雷',
  },
  {
    id: 'thunder_haste',
    name: '電光火石',
    path: 'thunder',
    maxStacks: 4,
    rarity: 'uncommon',
    desc: '移動速度 +10%、攻擊速度 +14%',
  },

  // Sword
  {
    id: 'sword_multi',
    name: '萬劍歸宗',
    path: 'sword',
    maxStacks: 4,
    rarity: 'epic',
    desc: '每次普攻額外發射 +1 道穿透像素劍氣，火力成倍暴漲',
  },
  {
    id: 'sword_orbit',
    name: '太虛飛劍',
    path: 'sword',
    maxStacks: 4,
    rarity: 'legendary',
    desc: '召喚 +1 把自動環繞斬殺近身敵人的金色浮游飛劍',
  },
  {
    id: 'sword_speed',
    name: '極速拔刀',
    path: 'sword',
    maxStacks: 5,
    rarity: 'rare',
    desc: '出劍冷卻縮短 14%，暴擊傷害 +18%',
  },
  {
    id: 'sword_pierce',
    name: '破甲星芒',
    path: 'sword',
    maxStacks: 4,
    rarity: 'rare',
    desc: '劍氣穿透數 +2，並造成更強擊退與 +18% 基礎攻擊',
  },
  {
    id: 'sword_nova',
    name: '劍意爆裂',
    path: 'sword',
    maxStacks: 3,
    rarity: 'epic',
    desc: '敵人陣亡時 30% 機率爆出 4 道小型飛劍四散斬殺',
  },

  // Blood
  {
    id: 'blood_leech',
    name: '嗜血魔刃',
    path: 'blood',
    maxStacks: 4,
    rarity: 'rare',
    desc: '每次擊殺回復 2.5% 最大生命，站擼割草永動機',
  },
  {
    id: 'blood_thorns',
    name: '三倍奉還',
    path: 'blood',
    maxStacks: 4,
    rarity: 'epic',
    desc: '受擊時對周圍敵人反彈 240% 攻擊力的真實傷害並震退',
  },
  {
    id: 'blood_berserk',
    name: '殘血鎖血',
    path: 'blood',
    maxStacks: 3,
    rarity: 'legendary',
    desc: '血量越低戰力越狂暴，最多獲得 +90% 攻擊與 +25% 暴擊率',
  },
  {
    id: 'blood_vitality',
    name: '金剛不壞',
    path: 'blood',
    maxStacks: 5,
    rarity: 'uncommon',
    desc: '最大生命 +22%、防禦力 +20%',
  },
  {
    id: 'blood_execute',
    name: '修羅斬殺',
    path: 'blood',
    maxStacks: 3,
    rarity: 'epic',
    desc: '對生命低於 35% 的敵人造成 +65% 處決暴傷',
  },

  // Greed
  {
    id: 'greed_gold',
    name: '點石成金',
    path: 'greed',
    maxStacks: 4,
    rarity: 'uncommon',
    desc: '金幣與逆襲點獲取 +45%，拾取金幣同時微幅回血',
  },
  {
    id: 'greed_power',
    name: '財大氣粗',
    path: 'greed',
    maxStacks: 3,
    rarity: 'legendary',
    desc: '財富轉戰力：每持有 500 金幣提升 +4% 攻擊力（上限隨層數擴張）',
  },
  {
    id: 'greed_magnet',
    name: '磁力黑洞',
    path: 'greed',
    maxStacks: 4,
    rarity: 'uncommon',
    desc: '全場經驗球、金幣與裝備吸取範圍 +55%',
  },
  {
    id: 'greed_luck',
    name: '氣運光環',
    path: 'greed',
    maxStacks: 4,
    rarity: 'epic',
    desc: '高品質神裝掉率 +35%，系統暴擊觸發率顯著提升',
  },
  {
    id: 'greed_xp',
    name: '悟道神速',
    path: 'greed',
    maxStacks: 4,
    rarity: 'rare',
    desc: '經驗值獲取 +35%，加速升級狂抽逆天詞條',
  },
];

export const PERK_MAP: Record<string, PerkDef> = Object.fromEntries(
  PERKS.map((p) => [p.id, p])
);

export function rollPerkChoices(
  ownedPerks: Record<string, number>,
  boostHighRarity: boolean
): PerkDef[] {
  const pool = PERKS.filter((p) => (ownedPerks[p.id] || 0) < p.maxStacks);
  if (pool.length <= 3) return pool;

  const picked: PerkDef[] = [];
  const candidates = [...pool];

  while (picked.length < 3 && candidates.length > 0) {
    const weights = candidates.map((p) => {
      if (p.rarity === 'legendary') return boostHighRarity ? 2.4 : 1.0;
      if (p.rarity === 'epic') return boostHighRarity ? 2.8 : 1.8;
      if (p.rarity === 'rare') return 2.4;
      return boostHighRarity ? 1.4 : 2.6;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    let idx = 0;
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    picked.push(candidates[idx]);
    candidates.splice(idx, 1);
  }
  return picked;
}

import type { SpriteKind } from '../game/types';

export interface BossCatalogEntry {
  id: string;
  name: string;
  title: string;
  sprite: SpriteKind;
  portrait: string;
  realmIndex: number;
  accent: string;
  signatures: string[];
  phase2Skill: string;
}

export const BOSS_CATALOG: BossCatalogEntry[] = [
  {
    id: 'boss_slime',
    name: '狂暴靈氣史萊姆王',
    title: '荒野破廟霸主',
    sprite: 'boss_slime',
    portrait: 'boss_01_slime_king',
    realmIndex: 0,
    accent: '#2AF598',
    signatures: ['巨王裂地彈跳', '五連靈泥毒雨', '分裂王潮'],
    phase2Skill: '萬泥吞天・太極安全陣',
  },
  {
    id: 'boss_goblin',
    name: '貪婪妖市金甲妖王',
    title: '哥布林妖市霸主',
    sprite: 'boss_goblin',
    portrait: 'boss_02_goblin_emperor',
    realmIndex: 1,
    accent: '#FFD700',
    signatures: ['六連金幣爆破雨', '召喚炸彈小隊', '貪婪金柱掃射'],
    phase2Skill: '黃金天劫・安全陣審判',
  },
  {
    id: 'boss_orc',
    name: '血斧獸人酋長',
    title: 'C 級渡劫戰神',
    sprite: 'boss_orc',
    portrait: 'boss_03_orc_chieftain',
    realmIndex: 2,
    accent: '#FB923C',
    signatures: ['狂暴實戰衝鋒', '175° 血斧巨劈', '三環裂地震波'],
    phase2Skill: '戰神血怒・安全陣審判',
  },
  {
    id: 'boss_dragon',
    name: '暗影鎮墓骨龍',
    title: '幽暗古墓魔龍',
    sprite: 'boss_dragon',
    portrait: 'boss_04_shadow_bone_dragon',
    realmIndex: 3,
    accent: '#C084FC',
    signatures: ['雙道冥焰死光', '亡靈骸骨軍團', '16 連魂火螺旋'],
    phase2Skill: '幽冥龍嘯・太極安全陣',
  },
  {
    id: 'boss_elder',
    name: '勢利執法大長老',
    title: '宗門執法長老',
    sprite: 'boss_elder',
    portrait: 'boss_05_law_elder',
    realmIndex: 4,
    accent: '#F472B6',
    signatures: ['八卦雷柱禁錮陣', '四連追蹤天雷', '威壓扇形巨掌'],
    phase2Skill: '宗法極刑・安全陣審判',
  },
  {
    id: 'boss_aotian',
    name: '天驕大師兄・傲天',
    title: '宗門打臉宿敵',
    sprite: 'boss_aotian',
    portrait: 'boss_06_aotian',
    realmIndex: 5,
    accent: '#FF2E63',
    signatures: ['瞬步背刺極影斬', '萬劍歸宗對轟', '破天十字劍氣'],
    phase2Skill: '天驕領域・安全陣絕殺',
  },
  {
    id: 'boss_golem',
    name: '虛空滅世魔像',
    title: 'SS 級渡劫古魔',
    sprite: 'boss_golem',
    portrait: 'boss_07_void_golem',
    realmIndex: 6,
    accent: '#A855F7',
    signatures: ['虛空黑洞引力吸人', '七連虛空隕石雨', '20 連重力彈幕'],
    phase2Skill: '虛空坍縮・安全陣審判',
  },
  {
    id: 'boss_thunder',
    name: '天道裁決化身',
    title: 'SSS 級渡劫天道',
    sprite: 'boss_thunder',
    portrait: 'boss_08_heaven_arbiter',
    realmIndex: 7,
    accent: '#00F0FF',
    signatures: ['九宮格天雷棋盤', '三叉雷罰射線', '18 連電球風暴'],
    phase2Skill: '天道滅世・太極安全陣',
  },
  {
    id: 'boss_chaos',
    name: '混沌原初古神',
    title: '諸天終極原初神',
    sprite: 'boss_chaos',
    portrait: 'boss_09_chaos_ancient_god',
    realmIndex: 8,
    accent: '#FF2E63',
    signatures: ['四向十字滅世雷射', '雙向旋轉混沌彈幕', '原初黑洞隕滅'],
    phase2Skill: '混沌終焉・高速安全陣',
  },
];

import type { SystemDef, SystemId } from '../game/types';

export const RANDOM_SYSTEMS: SystemDef[] = [
  {
    id: 'drop',
    name: '【百倍爆率系統】',
    shortName: '百倍爆率',
    tagline: '小怪爆神器，滿地紅金光柱！',
    iconKey: 'sys_drop',
    accent: '#FFD700',
    lv1Desc: '裝備掉率 +150%，每 15 殺保底藍裝以上',
    lv5Desc: '每 12 殺保底紫裝，神裝光柱落地觸發清屏衝擊波',
    lv10Desc: '每 18 殺必出金/紅神話裝，爆率與極品詞條拉滿',
  },
  {
    id: 'stat',
    name: '【殺怪無限加點系統】',
    shortName: '無限加點',
    tagline: '斬一怪加一點，數值無上限滾雪球！',
    iconKey: 'sys_stat',
    accent: '#00F0FF',
    lv1Desc: '每擊殺 1 隻怪永久隨機 +1 攻/防/血（BOSS ×25）',
    lv5Desc: '連殺每滿 50 觸發「加點暴擊 ×5」並回復生命',
    lv10Desc: '永久加點額外附帶暴擊傷害與攻速成長，越打越離譜',
  },
  {
    id: 'perk',
    name: '【隨機詞條進化系統】',
    shortName: '詞條進化',
    tagline: '定時空投逆天詞條，肉鴿構築拉爆！',
    iconKey: 'sys_perk',
    accent: '#C084FC',
    lv1Desc: '高品質詞條出現率大增，每 45 秒自動空投一次三選一',
    lv5Desc: '選擇詞條有 35% 機率觸發「雙倍複製（多拿 1 層）」',
    lv10Desc: '空投冷卻縮短至 28 秒，流派共鳴傷害額外 +60%',
  },
  {
    id: 'crit',
    name: '【暴擊返還系統】',
    shortName: '暴擊返還',
    tagline: '萬物皆可暴擊返還，一發入魂直接起飛！',
    iconKey: 'sys_crit',
    accent: '#FF2E63',
    lv1Desc: '金幣、經驗與逆襲點有機率觸發 2x～10x 暴擊返還',
    lv5Desc: '暴擊倍率上限提升至 30x，裝備強化有機率直跳 +2 級',
    lv10Desc: '最高觸發 100x 超級返還，持有金幣額外轉化為攻擊力',
  },
  {
    id: 'devour',
    name: '【萬物吞噬系統】',
    shortName: '萬物吞噬',
    tagline: '斬殺 BOSS 吞噬獸魂，諸天魔神皆我養分！',
    iconKey: 'sys_devour',
    accent: '#2AF598',
    lv1Desc: '擊殺菁英與 BOSS 吞噬獸魂，永久提升全屬性 +8%',
    lv5Desc: '分解裝備額外轉化為永久攻擊與生命，吞噬回復生命',
    lv10Desc: '每吞噬 1 位 BOSS 額外釋放「饕餮黑洞衝擊」毀滅敵群',
  },
];

export const SYSTEM_MAP: Record<SystemId, SystemDef> = Object.fromEntries(
  RANDOM_SYSTEMS.map((s) => [s.id, s])
) as Record<SystemId, SystemDef>;

export function getSystemUpgradeCost(currentLevel: number): number {
  return Math.floor(80 * Math.pow(1.65, currentLevel - 1));
}

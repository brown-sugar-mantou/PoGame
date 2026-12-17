import type { StoryEventDef } from '../game/types';

export const STORY_EVENTS: StoryEventDef[] = [
  {
    id: 'evt_aotian_mock',
    title: '【反派打臉事件】外門天驕的羞辱',
    speaker: '天驕大師兄・傲天',
    portraitKey: 'portrait_aotian',
    dialogue:
      '「哈哈哈！這不是被逐出宗門的 F 級廢柴嗎？拿把破鐵劍也敢在秘境裡丟人現眼，跪下磕三個響頭，本少主賞你兩塊碎靈石！」',
    systemComment:
      '叮！檢測到高濃度裝逼波動！宿主，這不當場打爛他的臉，本系統都要主動解綁了！',
    choices: [
      {
        id: 'slap',
        label: '當場打臉！',
        hint: '18 秒內斬殺 12 隻妖魔＋傲天護衛 → 爆史詩以上神裝 + 逆襲點大獎',
        style: 'red',
        action: 'faceslap',
      },
      {
        id: 'laylow',
        label: '扮豬吃虎（隱忍發育）',
        hint: '30 秒內經驗與金幣獲取翻倍，默默偷發育！',
        style: 'cyan',
        action: 'laylow',
      },
    ],
  },
  {
    id: 'evt_elder_tax',
    title: '【勢利長老刁難】秘境抽成令',
    speaker: '勢利執法大長老',
    portraitKey: 'portrait_elder_shock',
    dialogue:
      '「站住！此地靈脈歸宗門所有，你這沒背景的散修想在此刷怪，先交出八成戰利品，否則別怪老夫叫執法隊清場！」',
    systemComment:
      '叮！系統掃描：這老頭戰力虛浮，純靠輩分壓人。建議直接開大教他什麼叫時代變了！',
    choices: [
      {
        id: 'slap',
        label: '「老東西，你也配？」強勢鎮壓',
        hint: '18 秒內斬殺 14 隻敵人 → 奪取長老私房錢 + 傳說機率大增',
        style: 'red',
        action: 'faceslap',
      },
      {
        id: 'laylow',
        label: '虛與委蛇，暗渡陳倉',
        hint: '回復 100% 生命並獲得 30 秒雙倍發育祝福',
        style: 'cyan',
        action: 'laylow',
      },
    ],
  },
  {
    id: 'evt_mob_bet',
    title: '【震驚全場賭約】看扁你的宗門長老與弟子',
    speaker: '震驚的執法長老',
    portraitKey: 'portrait_elder_shock',
    dialogue:
      '「荒謬！那個萬年吊車尾居然說要十秒清場？要是他真能辦到，老夫當場把這塊演武場地磚吞下去！」',
    systemComment:
      '叮！全場路人震驚值蓄力中，請宿主立刻表演什麼叫「掛壁的含金量」！',
    choices: [
      {
        id: 'slap',
        label: '讓他們親眼見識神跡！',
        hint: '15 秒內狂斬 10 怪 → 領取賭約金幣與大量逆襲點',
        style: 'gold',
        action: 'faceslap',
      },
      {
        id: 'laylow',
        label: '不理螻蟻，專心悟道',
        hint: '直接獲得雙倍發育狀態 30 秒',
        style: 'cyan',
        action: 'laylow',
      },
    ],
  },
  {
    id: 'evt_merchant_box',
    title: '【神秘奇遇】黑袍盲盒商人現身',
    speaker: '神秘黑袍商人',
    portraitKey: 'portrait_merchant',
    dialogue:
      '「桀桀桀……年輕人，我看你周身閃爍著禁忌的系統藍光。這口『諸天盲盒』裡要嘛是傳說神兵，要嘛是成群黃金妖怪，敢不敢賭一把？」',
    systemComment:
      '叮！本系統嗅到了極品裝備的味道——富貴險中求，開他！',
    choices: [
      {
        id: 'gamble',
        label: '花 25% 金幣開啟諸天盲盒！',
        hint: '高機率直接爆出傳說/神話裝備，或召出黃金哥布林寶庫群',
        style: 'gold',
        action: 'gamble',
      },
      {
        id: 'treasure',
        label: '白嫖系統掃描獎勵',
        hint: '穩拿一批強化石與逆襲點，不花半毛錢',
        style: 'cyan',
        action: 'treasure',
      },
    ],
  },
];

const TICKER_KILL_TEMPLATES = [
  (n: string, k: number) => `路人弟子下巴掉地：「${n} 才剛出破廟就連斬 ${k} 隻妖魔？這還是廢柴嗎？！」`,
  (n: string, k: number) => `叮！${n} 觸發割草節奏（${k} 連殺），系統算力正在瘋狂超頻！`,
  (n: string, k: number) => `外門情報網震動：那個被退婚的 ${n} 戰力飆升，已收割 ${k} 頭妖獸！`,
  (n: string, k: number) => `叮！宿主連斬 ${k} 怪，系統貼心提醒：記得留點怪給其他天才活路。`,
];

export function randomStoryEvent(): StoryEventDef {
  return STORY_EVENTS[Math.floor(Math.random() * STORY_EVENTS.length)];
}

export function generateComboTicker(displayName: string, combo: number): string {
  const fn = TICKER_KILL_TEMPLATES[Math.floor(Math.random() * TICKER_KILL_TEMPLATES.length)];
  return fn(displayName || '宿主', combo);
}

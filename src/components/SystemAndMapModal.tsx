import React, { useState } from 'react';
import { ArrowUpCircle, Compass, Crown, Flame, Skull, X, Zap } from 'lucide-react';
import { BOSS_CATALOG } from '../data/bosses';
import { MAPS } from '../data/maps';
import { REALMS } from '../data/realms';
import { getSystemUpgradeCost, SYSTEM_MAP } from '../data/systems';
import type { HudSnapshot } from '../game/types';
import { PixelPortrait, PixelSystemIcon } from './PixelAsset';

export type SystemModalTab = 'system' | 'realm' | 'map' | 'boss';

interface SystemAndMapModalProps {
  hud: HudSnapshot;
  initialTab?: SystemModalTab;
  onClose: () => void;
  onUpgradeSystem: () => void;
  onSummonTribulation: () => void;
  onSelectMap: (idx: number) => void;
  onSummonChallengeBoss: (bossId: string) => void;
}

export const SystemAndMapModal: React.FC<SystemAndMapModalProps> = ({
  hud,
  initialTab = 'system',
  onClose,
  onUpgradeSystem,
  onSummonTribulation,
  onSelectMap,
  onSummonChallengeBoss,
}) => {
  const [tab, setTab] = useState<SystemModalTab>(initialTab);
  const sys = SYSTEM_MAP[hud.systemId];
  const upgradeCost = getSystemUpgradeCost(hud.systemLevel);
  const nextRealm = REALMS[hud.realmIndex + 1];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 bg-black/75">
      <div className="w-full max-w-4xl max-h-[88vh] pixel-panel flex flex-col overflow-hidden">
        {/* Header & 4 Tabs */}
        <div className="p-4 border-b border-cyan-400/30 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('system')}
              className={`pixel-btn px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${
                tab === 'system' ? 'border-amber-400 text-amber-200' : 'text-slate-300'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>系統升級</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('realm')}
              className={`pixel-btn px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${
                tab === 'realm' ? 'border-amber-400 text-amber-200' : 'text-slate-300'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>境界渡劫</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('map')}
              className={`pixel-btn px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${
                tab === 'map' ? 'border-amber-400 text-amber-200' : 'text-slate-300'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>秘境傳送</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('boss')}
              className={`pixel-btn px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${
                tab === 'boss' ? 'border-rose-400 text-rose-200' : 'text-rose-300'
              }`}
            >
              <Skull className="w-3.5 h-3.5" />
              <span>9 大 BOSS 挑戰廳</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn p-1.5 text-slate-200 cursor-pointer"
            aria-label="關閉"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto">
          {tab === 'system' && (
            <div className="space-y-4">
              <div className="pixel-panel-gold p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <PixelSystemIcon iconKey={sys.iconKey} alt={sys.name} size={62} />
                  <div>
                    <div className="text-lg font-bold" style={{ color: sys.accent }}>
                      {sys.name} Lv.{hud.systemLevel}/10
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">{sys.tagline}</div>
                    <div className="text-xs text-cyan-300 mt-1">
                      逆襲點數：<span className="font-bold text-amber-300">{hud.counterPoints}</span>
                      {' · '}
                      已打臉反派：<span className="font-bold text-rose-300">{hud.faceSlaps} 次</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.systemLevel >= 10 || hud.counterPoints < upgradeCost}
                  onClick={onUpgradeSystem}
                  className="pixel-btn pixel-btn-gold px-4 py-2.5 text-xs font-bold text-amber-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <ArrowUpCircle className="w-4 h-4" />
                  <span>
                    {hud.systemLevel >= 10 ? '系統已達滿級' : `升級系統 (${upgradeCost} 逆襲點)`}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 bg-[#0c1324] border border-cyan-500/50">
                  <div className="font-bold text-cyan-300">Lv.1 已解鎖</div>
                  <div className="text-slate-200 mt-1">{sys.lv1Desc}</div>
                </div>
                <div
                  className={`p-3 bg-[#0c1324] border ${
                    hud.systemLevel >= 5 ? 'border-purple-400' : 'border-slate-700 opacity-65'
                  }`}
                >
                  <div className="font-bold text-purple-300">
                    Lv.5 {hud.systemLevel >= 5 ? '已覺醒' : '未解鎖'}
                  </div>
                  <div className="text-slate-200 mt-1">{sys.lv5Desc}</div>
                </div>
                <div
                  className={`p-3 bg-[#0c1324] border ${
                    hud.systemLevel >= 10 ? 'border-amber-400' : 'border-slate-700 opacity-65'
                  }`}
                >
                  <div className="font-bold text-amber-300">
                    Lv.10 {hud.systemLevel >= 10 ? '已解放' : '未解鎖'}
                  </div>
                  <div className="text-slate-200 mt-1">{sys.lv10Desc}</div>
                </div>
              </div>

              <div className="p-3 bg-[#0b1120] border border-slate-700/80 text-xs grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <div className="text-slate-400">最終攻擊</div>
                  <div className="text-amber-300 font-bold text-sm">{hud.stats.atk.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-slate-400">最終防禦 / 血量</div>
                  <div className="text-emerald-300 font-bold text-sm">
                    {hud.stats.def} / {hud.stats.maxHp.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">暴擊率 / 爆傷</div>
                  <div className="text-rose-300 font-bold text-sm">
                    {Math.round(hud.stats.critRate)}% / {Math.round(hud.stats.critDmg * 100)}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">系統永久加點</div>
                  <div className="text-cyan-300 font-bold text-sm">
                    +{hud.bonusAtk}攻 / +{hud.bonusHp}血
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'realm' && (
            <div className="space-y-3">
              {nextRealm ? (
                <div className="relative overflow-hidden pixel-panel-red">
                  <img
                    src="/assets/scenes/scene_tribulation.webp"
                    alt="渡劫天雷"
                    className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
                  />
                  <div className="relative z-10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#180710]/90 via-[#180710]/70 to-transparent">
                    <div className="flex items-center gap-3">
                      <PixelPortrait
                        assetKey={nextRealm.bossPortrait}
                        alt={nextRealm.bossName}
                        size={68}
                        className="border-rose-400"
                      />
                      <div>
                        <div className="text-xs text-rose-300 font-bold">下一境界渡劫試煉</div>
                        <div className="text-lg font-bold text-amber-200">
                          {REALMS[hud.realmIndex].name} → {nextRealm.name}（{nextRealm.title}）
                        </div>
                        <div className="text-xs text-slate-200 mt-1">
                          突破條件：等級 Lv.{nextRealm.reqLevel}（目前 Lv.{hud.level}）
                          {nextRealm.reqAbyssFloor > 0 &&
                            ` + 無盡深淵第 ${nextRealm.reqAbyssFloor} 層（目前 ${hud.abyssFloor} 層）`}
                        </div>
                        <div className="text-xs text-cyan-300 mt-0.5">
                          守門 BOSS：{nextRealm.bossName} ｜ 獎勵：{nextRealm.unlockNote}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!hud.canBreakthrough}
                      onClick={() => {
                        onSummonTribulation();
                        onClose();
                      }}
                      className="pixel-btn pixel-btn-red px-4 py-2.5 text-sm font-bold text-rose-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      <Flame className="w-4 h-4" />
                      <span>{hud.canBreakthrough ? '召喚渡劫 BOSS！' : '修為尚未圓滿'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pixel-panel-gold p-4 text-center text-amber-200 font-bold">
                  你已登頂【諸天主宰】，傲視萬界！快前往無盡深淵刷新全服紀錄吧！
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                {REALMS.map((r) => {
                  const passed = r.index <= hud.realmIndex;
                  const current = r.index === hud.realmIndex;
                  return (
                    <div
                      key={r.index}
                      className={`p-2 border ${
                        current
                          ? 'border-amber-400 bg-amber-500/15'
                          : passed
                          ? 'border-cyan-500/40 bg-cyan-950/30'
                          : 'border-slate-800 bg-[#0b101d] opacity-60'
                      }`}
                    >
                      <div className="font-bold" style={{ color: r.color }}>
                        {r.name}
                      </div>
                      <div className="text-[11px] text-slate-300">{r.title}</div>
                      <div className="text-[10px] text-slate-400 mt-1">倍率 ×{r.statMult}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'map' && (
            <div className="space-y-2.5">
              {MAPS.map((m) => {
                const unlocked = hud.realmIndex >= m.reqRealm;
                const active = hud.mapIndex === m.index;
                return (
                  <div
                    key={m.index}
                    className={`p-3 border flex items-center justify-between gap-3 ${
                      active
                        ? 'border-amber-400 bg-amber-500/15'
                        : unlocked
                        ? 'border-cyan-500/40 bg-[#0d1528]'
                        : 'border-slate-800 bg-[#0a0f1c] opacity-55'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={`/assets/tiles/${m.tileKey}_tile.webp`}
                        alt={m.name}
                        className="w-12 h-12 pixel-render border border-cyan-500/50 object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white flex items-center gap-2">
                          <span>{m.name}</span>
                          {m.isAbyss && (
                            <span className="text-[10px] px-1.5 py-0.5 bg-rose-500/30 border border-rose-400 text-rose-200">
                              目前第 {hud.abyssFloor} 層
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5">{m.subtitle}</div>
                        {!unlocked && (
                          <div className="text-[11px] text-rose-400 mt-0.5">
                            需要境界：{REALMS[m.reqRealm].name} 解鎖
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!unlocked || active}
                      onClick={() => {
                        onSelectMap(m.index);
                        onClose();
                      }}
                      className="pixel-btn px-3 py-1.5 text-xs text-cyan-200 cursor-pointer disabled:opacity-45 shrink-0"
                    >
                      {active ? '目前所在' : unlocked ? '傳送開刷' : '未解鎖'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'boss' && (
            <div className="space-y-3">
              <div className="p-2.5 bg-rose-950/40 border border-rose-500/50 text-xs text-rose-200">
                ⚡ <b>諸天半屏 BOSS 挑戰廳</b>：9 大巨獸各自擁有專屬 4 招連段、金色護盾破防（破盾傷害 ×2.2）與半血二階段狂暴！點擊任一巨獸即可立即召喚單挑並爆出高階神裝！
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {BOSS_CATALOG.map((b, i) => (
                  <div
                    key={b.id}
                    className="p-3 bg-[#0c1324] border border-slate-700/90 hover:border-rose-400/70 flex items-center justify-between gap-3 transition"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <PixelPortrait
                        assetKey={b.portrait}
                        alt={b.name}
                        size={58}
                        className="border-rose-400/80"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold flex items-center gap-1.5">
                          <span className="text-slate-400">#{i + 1}</span>
                          <span style={{ color: b.accent }} className="truncate">
                            {b.name}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{b.title}</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {b.signatures.map((sig) => (
                            <span
                              key={sig}
                              className="text-[10px] px-1.5 py-0.5 bg-slate-900 border border-slate-700 text-slate-200"
                            >
                              {sig}
                            </span>
                          ))}
                        </div>
                        <div className="text-[10px] text-rose-300 mt-1">
                          🔥 二階段：{b.phase2Skill}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSummonChallengeBoss(b.id);
                        onClose();
                      }}
                      className="pixel-btn pixel-btn-red shrink-0 px-3 py-2 text-xs font-bold text-rose-100 cursor-pointer"
                    >
                      單挑！
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Hammer, Trash2, X, ShieldCheck } from 'lucide-react';
import { getEnhanceCost, RARITY_META, SLOT_LABEL } from '../data/equipment';
import type { EquipSlot, EquipmentItem, HudSnapshot } from '../game/types';
import { EquipSlotIcon } from './PixelAsset';

interface InventoryModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onEquip: (itemId: string) => void;
  onEnhance: (slot: EquipSlot) => void;
  onSalvageLow: () => void;
  onToggleAutoEquip: () => void;
}

const SLOTS: EquipSlot[] = ['weapon', 'armor', 'helm', 'ring', 'pet', 'title'];

export const InventoryModal: React.FC<InventoryModalProps> = ({
  hud,
  onClose,
  onEquip,
  onEnhance,
  onSalvageLow,
  onToggleAutoEquip,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 bg-black/75">
      <div className="w-full max-w-4xl max-h-[88vh] pixel-panel flex flex-col overflow-hidden">
        <div className="p-4 border-b border-cyan-400/30 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-amber-200">神裝乾坤袋・裝備強化</h2>
            <div className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <img src="/assets/icons/drop_gold.webp" alt="金幣" className="w-4 h-4 pixel-render" />
                靈石金幣：<span className="text-amber-300 font-bold">{hud.gold.toLocaleString()}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <img src="/assets/icons/drop_stone.webp" alt="強化石" className="w-4 h-4 pixel-render" />
                強化石：<span className="text-emerald-300 font-bold">{hud.enhanceStones.toLocaleString()}</span>
              </span>
              <span>
                總戰力：<span className="text-cyan-300 font-bold">{hud.stats.combatPower.toLocaleString()}</span>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleAutoEquip}
              className={`pixel-btn px-2.5 py-1.5 text-xs cursor-pointer flex items-center gap-1 ${
                hud.autoEquip ? 'text-emerald-300 border-emerald-400' : 'text-slate-400'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>自動換強裝：{hud.autoEquip ? '開' : '關'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="pixel-btn p-1.5 text-slate-200 cursor-pointer"
              aria-label="關閉背包"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Equipped 6 Slots */}
          <div>
            <div className="text-xs font-bold text-cyan-300 mb-2">已裝備神兵（6 格）</div>
            <div className="space-y-2">
              {SLOTS.map((slot) => {
                const item = hud.equipped[slot];
                const cost = item ? getEnhanceCost(item.enhance) : null;
                const canAfford =
                  !!item &&
                  !!cost &&
                  item.enhance < 20 &&
                  hud.gold >= cost.gold &&
                  hud.enhanceStones >= cost.stones;
                return (
                  <div
                    key={slot}
                    className="p-2.5 bg-[#0c1324] border border-slate-700/90 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="p-1 border bg-black/50 shrink-0"
                        style={{
                          borderColor: item ? RARITY_META[item.rarity].color : '#334155',
                        }}
                      >
                        <EquipSlotIcon slot={slot} size={36} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-400">{SLOT_LABEL[slot]}</div>
                        {item ? (
                          <>
                            <div
                              className="text-sm font-bold truncate"
                              style={{ color: RARITY_META[item.rarity].color }}
                            >
                              {item.name} {item.enhance > 0 ? `+${item.enhance}` : ''}
                            </div>
                            <div className="text-[11px] text-slate-300 flex flex-wrap gap-x-2 mt-0.5">
                              {item.atk > 0 && <span>攻 +{Math.round(item.atk * (1 + item.enhance * 0.18))}</span>}
                              {item.def > 0 && <span>防 +{Math.round(item.def * (1 + item.enhance * 0.18))}</span>}
                              {item.hp > 0 && <span>血 +{Math.round(item.hp * (1 + item.enhance * 0.18))}</span>}
                              {item.critRate > 0 && <span>暴擊 +{item.critRate}%</span>}
                              {item.critDmg > 0 && <span>爆傷 +{item.critDmg}%</span>}
                              <span className="text-amber-300">戰力 {item.powerScore}</span>
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-slate-500">尚未裝備</div>
                        )}
                      </div>
                    </div>

                    {item && cost && (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onEnhance(slot)}
                        className="pixel-btn pixel-btn-gold shrink-0 px-2.5 py-1.5 text-[11px] text-amber-200 cursor-pointer disabled:opacity-40 flex items-center gap-1"
                      >
                        <Hammer className="w-3.5 h-3.5" />
                        <span>
                          {item.enhance >= 20 ? '已滿級' : `強化 (${cost.gold}金/${cost.stones}石)`}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Backpack List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs font-bold text-cyan-300">
                背包戰利品（{hud.inventory.length}/32）
              </div>
              <button
                type="button"
                onClick={onSalvageLow}
                className="pixel-btn px-2.5 py-1 text-[11px] text-emerald-300 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>一鍵分解藍裝以下</span>
              </button>
            </div>

            {hud.inventory.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-700">
                背包空空如也，快在競技場刷爆神裝光柱吧！
              </div>
            ) : (
              <div className="space-y-2 max-h-[54vh] overflow-y-auto pr-1">
                {hud.inventory.map((item: EquipmentItem) => {
                  const cur = hud.equipped[item.slot];
                  const delta = item.powerScore - (cur?.powerScore || 0);
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 bg-[#0c1324] border border-slate-700/80 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="p-0.5 border bg-black/50 shrink-0"
                          style={{ borderColor: RARITY_META[item.rarity].color }}
                        >
                          <EquipSlotIcon slot={item.slot} size={32} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="text-[10px] px-1.5 py-0.5 font-bold"
                              style={{
                                backgroundColor: RARITY_META[item.rarity].bg,
                                color: RARITY_META[item.rarity].color,
                              }}
                            >
                              {RARITY_META[item.rarity].label}
                            </span>
                            <span
                              className="text-xs font-bold truncate"
                              style={{ color: RARITY_META[item.rarity].color }}
                            >
                              {item.name}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300 mt-1 flex flex-wrap gap-x-2">
                            <span>{SLOT_LABEL[item.slot]}</span>
                            <span>戰力 {item.powerScore}</span>
                            <span className={delta >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400'}>
                              {delta >= 0 ? `▲ +${delta}` : `▼ ${delta}`}
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEquip(item.id)}
                        className="pixel-btn shrink-0 px-2.5 py-1 text-xs text-cyan-200 cursor-pointer"
                      >
                        裝備
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

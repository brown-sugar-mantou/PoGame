import React from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { RARITY_META } from '../data/equipment';
import { PERK_PATH_META } from '../data/perks';
import type { PerkDef, PerkPath } from '../game/types';
import { ResonanceIcon } from './PixelAsset';

interface PerkSelectModalProps {
  choices: PerkDef[];
  ownedPerks: Record<string, number>;
  counterPoints: number;
  onSelect: (perkId: string) => void;
  onReroll: () => void;
}

export const PerkSelectModal: React.FC<PerkSelectModalProps> = ({
  choices,
  ownedPerks,
  counterPoints,
  onSelect,
  onReroll,
}) => {
  const pathCount = (path: PerkPath) =>
    Object.entries(ownedPerks)
      .filter(([id]) => id.startsWith(`${path}_`))
      .reduce((sum, [, s]) => sum + s, 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 bg-black/75 backdrop-blur-[2px]">
      <div className="w-full max-w-3xl pixel-panel p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-400/30 pb-3">
          <div>
            <div className="text-xs text-cyan-300 flex items-center gap-1">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>叮！逆天詞條進化・三選一</span>
            </div>
            <h2 className="text-xl font-bold text-amber-200 mt-0.5">選擇你的外掛強化詞條</h2>
          </div>

          <button
            type="button"
            disabled={counterPoints < 25}
            onClick={onReroll}
            className="pixel-btn px-3 py-1.5 text-xs text-cyan-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>消耗 25 逆襲點刷新（目前 {counterPoints}）</span>
          </button>
        </div>

        {/* Resonance progress badges with custom path emblems */}
        <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
          {(['thunder', 'sword', 'blood', 'greed'] as PerkPath[]).map((p) => {
            const meta = PERK_PATH_META[p];
            const cnt = pathCount(p);
            const active = cnt >= 3;
            return (
              <div
                key={p}
                className={`px-2 py-1 border flex items-center gap-1.5 ${
                  active
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-900/70 text-slate-300'
                }`}
              >
                <ResonanceIcon path={p} size={20} />
                <span style={{ color: meta.color }}>{meta.name}</span>
                <span>{cnt}/3</span>
                {active && <span className="text-amber-300 font-bold">★共鳴</span>}
              </div>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {choices.map((perk) => {
            const pathMeta = PERK_PATH_META[perk.path];
            const rarityMeta = RARITY_META[perk.rarity];
            const currentStack = ownedPerks[perk.id] || 0;
            return (
              <button
                key={perk.id}
                type="button"
                onClick={() => onSelect(perk.id)}
                className="text-left p-4 bg-[#0d1528] hover:bg-[#13203d] border-2 transition cursor-pointer flex flex-col justify-between gap-3 group"
                style={{ borderColor: rarityMeta.color }}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: pathMeta.color }}>
                      <ResonanceIcon path={perk.path} size={22} />
                      <span>{pathMeta.name}</span>
                    </span>
                    <span
                      className="px-1.5 py-0.5 font-bold"
                      style={{ backgroundColor: rarityMeta.bg, color: rarityMeta.color }}
                    >
                      {rarityMeta.label}
                    </span>
                  </div>
                  <div className="text-lg font-bold text-white mt-2 group-hover:text-cyan-200">
                    {perk.name}
                  </div>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">{perk.desc}</p>
                </div>

                <div className="pt-2 border-t border-slate-700/70 flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    層數：{currentStack} →{' '}
                    <span className="text-amber-300 font-bold">
                      {currentStack + 1}/{perk.maxStacks}
                    </span>
                  </span>
                  <span className="text-cyan-300 font-bold">點擊習得 →</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

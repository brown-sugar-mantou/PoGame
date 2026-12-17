import React, { useMemo, useState } from 'react';
import { getSpriteDataUrl } from '../game/pixelSprites';
import type { SpriteKind } from '../game/types';

const PORTRAIT_TO_SPRITE: Record<string, SpriteKind> = {
  hero_f: 'hero_f',
  hero_a: 'hero_a',
  hero_god: 'hero_god',
  npc_system_ai: 'boss_thunder',
  npc_rival_aotian: 'boss_aotian',
  npc_elder: 'boss_aotian',
  npc_merchant: 'gold_goblin',
  npc_disciple_mob: 'disciple',
  boss_slime_king: 'boss_slime',
  boss_goblin_emperor: 'boss_goblin',
  boss_bone_dragon: 'boss_dragon',
  boss_thunder_avatar: 'boss_thunder',
  boss_chaos_god: 'boss_chaos',
};

const ICON_EMOJI: Record<string, { glyph: string; bg: string; border: string }> = {
  sys_drop: { glyph: '✦', bg: 'from-amber-500/30 to-rose-600/30', border: 'border-amber-400' },
  sys_stat: { glyph: '▲', bg: 'from-cyan-500/30 to-blue-700/30', border: 'border-cyan-400' },
  sys_perk: { glyph: '❖', bg: 'from-purple-500/30 to-indigo-700/30', border: 'border-purple-400' },
  sys_crit: { glyph: '⚡', bg: 'from-rose-500/30 to-amber-500/30', border: 'border-rose-400' },
  sys_devour: { glyph: '◉', bg: 'from-emerald-500/30 to-purple-800/30', border: 'border-emerald-400' },
};

interface PixelPortraitProps {
  assetKey: string;
  alt: string;
  size?: number;
  className?: string;
}

/**
 * Automatically loads custom generated PNG from /assets/portraits/<assetKey>.png
 * and falls back seamlessly to our built-in pre-baked pixel sprite!
 */
export const PixelPortrait: React.FC<PixelPortraitProps> = ({
  assetKey,
  alt,
  size = 56,
  className = '',
}) => {
  const [customFailed, setCustomFailed] = useState(false);

  const fallbackUrl = useMemo(() => {
    const sprite = PORTRAIT_TO_SPRITE[assetKey] || 'hero_f';
    return getSpriteDataUrl(sprite);
  }, [assetKey]);

  const src = customFailed ? fallbackUrl : `/assets/portraits/${assetKey}.png`;

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 overflow-hidden bg-[#0B0F1A] border-2 border-cyan-400/70 flex items-center justify-center ${className}`}
    >
      <img
        src={src}
        alt={alt}
        onError={() => {
          if (!customFailed) setCustomFailed(true);
        }}
        className={`pixel-render ${customFailed ? 'w-[84%] h-[84%] object-contain' : 'w-full h-full object-cover'}`}
      />
    </div>
  );
};

interface PixelSystemIconProps {
  iconKey: string;
  alt: string;
  size?: number;
}

/**
 * Loads custom generated icon from /assets/icons/<iconKey>.png with stylized pixel badge fallback.
 */
export const PixelSystemIcon: React.FC<PixelSystemIconProps> = ({
  iconKey,
  alt,
  size = 44,
}) => {
  const [customFailed, setCustomFailed] = useState(false);
  const style = ICON_EMOJI[iconKey] || ICON_EMOJI.sys_drop;

  if (!customFailed) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`relative shrink-0 overflow-hidden bg-[#0B0F1A] border-2 ${style.border} flex items-center justify-center`}
      >
        <img
          src={`/assets/icons/${iconKey}.png`}
          alt={alt}
          onError={() => setCustomFailed(true)}
          className="pixel-render w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`shrink-0 bg-gradient-to-br ${style.bg} border-2 ${style.border} flex items-center justify-center text-xl font-bold text-white shadow-inner`}
    >
      {style.glyph}
    </div>
  );
};

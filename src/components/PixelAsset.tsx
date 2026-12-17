import React, { useMemo, useState } from 'react';
import { getSpriteDataUrl } from '../game/pixelSprites';
import type { EquipSlot, PerkPath, SpriteKind } from '../game/types';

const PORTRAIT_TO_SPRITE: Record<string, SpriteKind> = {
  portrait_hero_humble: 'hero_f',
  portrait_hero_awaken: 'hero_a',
  portrait_system_ai: 'boss_thunder',
  portrait_aotian: 'boss_aotian',
  portrait_elder_shock: 'boss_elder',
  portrait_merchant: 'gold_goblin',
  boss_01_slime_king: 'boss_slime',
  boss_02_goblin_emperor: 'boss_goblin',
  boss_03_orc_chieftain: 'boss_orc',
  boss_04_shadow_bone_dragon: 'boss_dragon',
  boss_05_law_elder: 'boss_elder',
  boss_06_aotian: 'boss_aotian',
  boss_07_void_golem: 'boss_golem',
  boss_08_heaven_arbiter: 'boss_thunder',
  boss_09_chaos_ancient_god: 'boss_chaos',
};

interface PixelPortraitProps {
  assetKey: string;
  alt: string;
  size?: number;
  className?: string;
}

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

  const src = customFailed ? fallbackUrl : `/assets/portraits/${assetKey}.webp`;

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 overflow-hidden bg-gradient-to-b from-[#131d36] to-[#080c17] border-2 border-cyan-400/75 flex items-center justify-center ${className}`}
    >
      <img
        src={src}
        alt={alt}
        onError={() => {
          if (!customFailed) setCustomFailed(true);
        }}
        className={`pixel-render ${
          customFailed
            ? 'w-[84%] h-[84%] object-contain'
            : 'w-full h-full object-contain object-top scale-105'
        }`}
      />
    </div>
  );
};

export const PixelSystemIcon: React.FC<{
  iconKey: string;
  alt: string;
  size?: number;
}> = ({ iconKey, alt, size = 44 }) => (
  <div
    style={{ width: size, height: size }}
    className="relative shrink-0 flex items-center justify-center"
  >
    <img
      src={`/assets/icons/${iconKey}.webp`}
      alt={alt}
      className="pixel-render w-full h-full object-contain drop-shadow-[0_0_8px_rgba(0,240,255,0.35)]"
    />
  </div>
);

export const EquipSlotIcon: React.FC<{ slot: EquipSlot; size?: number }> = ({
  slot,
  size = 36,
}) => (
  <img
    src={`/assets/icons/slot_${slot}.webp`}
    alt={slot}
    style={{ width: size, height: size }}
    className="pixel-render shrink-0 object-contain"
  />
);

export const ResonanceIcon: React.FC<{ path: PerkPath; size?: number }> = ({
  path,
  size = 24,
}) => (
  <img
    src={`/assets/icons/res_${path}.webp`}
    alt={path}
    style={{ width: size, height: size }}
    className="pixel-render shrink-0 object-contain"
  />
);

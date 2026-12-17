import type { SpriteKind } from './types';

export interface LoadedSpriteStrip {
  image: HTMLImageElement;
  flashCanvas: HTMLCanvasElement | null;
  frames: number;
  frameWidth: number;
  frameHeight: number;
  ready: boolean;
}

export interface LoadedMapArt {
  tile: HTMLImageElement | null;
  pattern: CanvasPattern | null;
  props: HTMLImageElement[];
}

const SPRITE_URLS: Record<SpriteKind, string> = {
  hero_f: '/assets/sprites/hero_f.webp',
  hero_a: '/assets/sprites/hero_a.webp',
  hero_god: '/assets/sprites/hero_god.webp',
  slime: '/assets/sprites/slime.webp',
  boar: '/assets/sprites/boar.webp',
  puppet: '/assets/sprites/puppet.webp',
  goblin: '/assets/sprites/goblin.webp',
  bomber: '/assets/sprites/bomber.webp',
  skeleton: '/assets/sprites/skeleton.webp',
  necromancer: '/assets/sprites/necromancer.webp',
  disciple: '/assets/sprites/disciple.webp',
  enforcer: '/assets/sprites/enforcer.webp',
  gold_goblin: '/assets/sprites/gold_goblin.webp',
  boss_slime: '/assets/sprites/boss_slime.webp',
  boss_goblin: '/assets/sprites/boss_goblin.webp',
  boss_orc: '/assets/sprites/boss_orc.webp',
  boss_dragon: '/assets/sprites/boss_dragon.webp',
  boss_elder: '/assets/sprites/boss_elder.webp',
  boss_aotian: '/assets/sprites/boss_aotian.webp',
  boss_golem: '/assets/sprites/boss_golem.webp',
  boss_thunder: '/assets/sprites/boss_thunder.webp',
  boss_chaos: '/assets/sprites/boss_chaos.webp',
};

export type FxStripKey = 'hero_attack_fx' | 'pet_flying_sword' | 'pet_soul_orb';
export type DropIconKey = 'drop_exp' | 'drop_gold' | 'drop_chest' | 'drop_pillar';

const FX_URLS: Record<FxStripKey, string> = {
  hero_attack_fx: '/assets/sprites/hero_attack_fx.webp',
  pet_flying_sword: '/assets/sprites/pet_flying_sword.webp',
  pet_soul_orb: '/assets/sprites/pet_soul_orb.webp',
};

const DROP_URLS: Record<DropIconKey, string> = {
  drop_exp: '/assets/icons/drop_exp.webp',
  drop_gold: '/assets/icons/drop_gold.webp',
  drop_chest: '/assets/icons/drop_chest.webp',
  drop_pillar: '/assets/icons/drop_pillar.webp',
};

const MAP_KEYS = ['map1_temple', 'map2_market', 'map3_tomb', 'map4_sect', 'map5_abyss'] as const;

class ArtAssetManager {
  private sprites = new Map<SpriteKind, LoadedSpriteStrip>();
  private fx = new Map<FxStripKey, LoadedSpriteStrip>();
  private drops = new Map<DropIconKey, HTMLImageElement>();
  private maps = new Map<string, LoadedMapArt>();
  private initialized = false;

  public preloadAll() {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    (Object.entries(SPRITE_URLS) as [SpriteKind, string][]).forEach(([kind, url]) => {
      this.sprites.set(kind, this.loadStrip(url, 8, true));
    });

    (Object.entries(FX_URLS) as [FxStripKey, string][]).forEach(([key, url]) => {
      this.fx.set(key, this.loadStrip(url, 8, false));
    });

    (Object.entries(DROP_URLS) as [DropIconKey, string][]).forEach(([key, url]) => {
      const img = new Image();
      img.src = url;
      this.drops.set(key, img);
    });

    for (const mapKey of MAP_KEYS) {
      const tile = new Image();
      tile.src = `/assets/tiles/${mapKey}_tile.webp`;
      const props: HTMLImageElement[] = [];
      for (let i = 0; i < 6; i++) {
        const p = new Image();
        p.src = `/assets/tiles/${mapKey}_prop_${i}.webp`;
        props.push(p);
      }
      this.maps.set(mapKey, { tile, pattern: null, props });
    }
  }

  private loadStrip(url: string, frames: number, makeFlash: boolean): LoadedSpriteStrip {
    const img = new Image();
    const entry: LoadedSpriteStrip = {
      image: img,
      flashCanvas: null,
      frames,
      frameWidth: 96,
      frameHeight: 96,
      ready: false,
    };
    img.onload = () => {
      entry.frameWidth = Math.floor(img.naturalWidth / frames);
      entry.frameHeight = img.naturalHeight;
      if (makeFlash && typeof document !== 'undefined') {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const fctx = c.getContext('2d');
        if (fctx) {
          fctx.drawImage(img, 0, 0);
          fctx.globalCompositeOperation = 'source-in';
          fctx.fillStyle = '#ffffff';
          fctx.fillRect(0, 0, c.width, c.height);
          entry.flashCanvas = c;
        }
      }
      entry.ready = true;
    };
    img.src = url;
    return entry;
  }

  public getSprite(kind: SpriteKind): LoadedSpriteStrip | undefined {
    const s = this.sprites.get(kind);
    return s && s.ready ? s : undefined;
  }

  public getFx(key: FxStripKey): LoadedSpriteStrip | undefined {
    const s = this.fx.get(key);
    return s && s.ready ? s : undefined;
  }

  public getDrop(key: DropIconKey): HTMLImageElement | undefined {
    const img = this.drops.get(key);
    return img && img.complete && img.naturalWidth > 0 ? img : undefined;
  }

  public getMapPattern(mapKey: string, ctx: CanvasRenderingContext2D): CanvasPattern | null {
    const entry = this.maps.get(mapKey);
    if (!entry || !entry.tile || !entry.tile.complete || entry.tile.naturalWidth === 0) return null;
    if (!entry.pattern) {
      entry.pattern = ctx.createPattern(entry.tile, 'repeat');
    }
    return entry.pattern;
  }

  public getMapProps(mapKey: string): HTMLImageElement[] {
    const entry = this.maps.get(mapKey);
    if (!entry) return [];
    return entry.props.filter((p) => p.complete && p.naturalWidth > 0);
  }
}

export const artAssets = new ArtAssetManager();
